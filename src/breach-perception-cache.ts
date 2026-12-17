/** P5.3 — Exact actor-pair LOS caching for one authoritative tick.
 * Every live door state is compared without constructing concatenated
 * strings or arrays on every ray. This never shares recognition or intel.
 */
import type {Door,Pt} from './breach-core.ts';
import type {SmokeRegion} from './breach-utility-smoke.ts';
type Actor={id:string;p:Pt;heading:number;posture:string;health:number;coverStanceDrop?:number};
type SightEntry={
  ax:number;ay:number;ah:number;ap:string;aliveA:number;dropA:number;
  bx:number;by:number;bp:string;aliveB:number;dropB:number;visible:boolean;
};
type DoorSnapshot={
  id:string;kind:Door['kind'];style:Door['style'];
  open:boolean;fraction:number;hinge:Door['hinge'];
  swing:Door['swing'];slideDirection:Door['slideDirection'];
  ax:number;ay:number;bx:number;by:number;
};
const snapDoor=(d:Door):DoorSnapshot=>({
  id:d.id,kind:d.kind,style:d.style,open:d.open,
  fraction:d.openFraction??(d.open?1:0),hinge:d.hinge,
  swing:d.swing,slideDirection:d.slideDirection,
  ax:d.a.x,ay:d.a.y,bx:d.b.x,by:d.b.y
});
export class PerceptionPairCache{
  private time=NaN;
  private geometryKey:string|number='';
  private worldRevision=0;
  private lastSmoke:{x:number;y:number;age:number}[]=[];
  private lastDoors:DoorSnapshot[]=[];
  private entries=new Map<string,SightEntry>();
  hits=0;misses=0;invalidations=0;
  private sameDoors(doors:readonly Door[]):boolean{
    if(doors.length!==this.lastDoors.length)return false;
    for(let i=0;i<doors.length;i++){
      const a=doors[i],b=this.lastDoors[i];
      if(a.id!==b.id||a.kind!==b.kind||a.style!==b.style||
         a.open!==b.open||
         (a.openFraction??(a.open?1:0))!==b.fraction||
         a.hinge!==b.hinge||a.swing!==b.swing||
         a.slideDirection!==b.slideDirection||
         a.a.x!==b.ax||a.a.y!==b.ay||
         a.b.x!==b.bx||a.b.y!==b.by)return false;
    }
    return true;
  }
  private sameSmoke(smoke:readonly SmokeRegion[]|undefined):boolean{
    if((smoke?.length??0)!==this.lastSmoke.length)return false;
    for(let i=0;smoke&&i<smoke.length;i++){
      const a=smoke[i],b=this.lastSmoke[i];
      if(a.age!==b.age||a.p.x!==b.x||a.p.y!==b.y)return false;
    }
    return true;
  }
  get(a:Actor,b:Actor,time:number,geometryKey:string|number,
      doors:readonly Door[],compute:()=>boolean,
      smoke?:readonly SmokeRegion[],worldRevision=0):boolean{
    const doorsChanged=!this.sameDoors(doors),smokeChanged=!this.sameSmoke(smoke);
    if(doorsChanged)this.lastDoors=doors.map(snapDoor);
    if(smokeChanged)this.lastSmoke=smoke?.map(r=>({x:r.p.x,y:r.p.y,age:r.age}))??[];
    if(time!==this.time||geometryKey!==this.geometryKey||
       worldRevision!==this.worldRevision||doorsChanged||smokeChanged){
      this.time=time;this.geometryKey=geometryKey;this.worldRevision=worldRevision;
      this.entries.clear();this.invalidations++;
    }
    const key=a.id+'>'+b.id;
    const old=this.entries.get(key);
    if(old&&old.ax===a.p.x&&old.ay===a.p.y&&old.ah===a.heading&&
       old.ap===a.posture&&old.aliveA===a.health&&old.dropA===(a.coverStanceDrop??0)&&
       old.bx===b.p.x&&old.by===b.p.y&&old.bp===b.posture&&
       old.aliveB===b.health&&old.dropB===(b.coverStanceDrop??0)){
      this.hits++;return old.visible;
    }
    const visible=compute();this.misses++;
    this.entries.set(key,{
      ax:a.p.x,ay:a.p.y,ah:a.heading,ap:a.posture,aliveA:a.health,dropA:a.coverStanceDrop??0,
      bx:b.p.x,by:b.p.y,bp:b.posture,aliveB:b.health,dropB:b.coverStanceDrop??0,visible
    });
    return visible;
  }
}
