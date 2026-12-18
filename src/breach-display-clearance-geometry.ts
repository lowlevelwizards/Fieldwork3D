/** Shared frame input for the display solver. Indexed walls/cover still use
 * the original exact tests. Moving leaves are projected once, not per grip,
 * candidate or actor, and invalidate any retained display choice immediately. */
import {doorLeafSegment,segmentsCross,type Door,type Pt,type Segment} from './breach-core.ts';
import {coverImpactFraction} from './breach-cover-height.ts';
import {readyDoorLintel,hitsReadyOverhead,type ReadyOverhead} from './breach-clearance-overhead.ts';
import type {FireBlock} from './breach-fire-safety.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';

type Entry={door:Door;ax:number;ay:number;bx:number;by:number;fraction:number;
 hinge:Door['hinge'];swing:Door['swing'];kind:Door['kind'];style:Door['style'];
 slide:Door['slideDirection'];leaf:Segment;lintel:ReadyOverhead|null};
export class DisplayClearanceGeometry {
 private readonly entries:Entry[]=[];
 private world:SessionWorldGeometry|null=null;
 private worldRevision=-1;
 revision=0;

 update(world:SessionWorldGeometry,doors:readonly Door[]):void{
  const revision=world.revision;
  let changed=world!==this.world||revision!==this.worldRevision||doors.length!==this.entries.length;
  this.world=world;this.worldRevision=revision;
  this.entries.length=doors.length;
  for(let i=0;i<doors.length;i++){
   const door=doors[i],e=this.entries[i],a=door.a,b=door.b;
   const fraction=door.openFraction??(door.open?1:0);
   if(e?.door===door&&e.ax===a.x&&e.ay===a.y&&e.bx===b.x&&e.by===b.y&&
     e.fraction===fraction&&e.hinge===door.hinge&&e.swing===door.swing&&
     e.kind===door.kind&&e.style===door.style&&e.slide===door.slideDirection)continue;
   this.entries[i]={door,ax:a.x,ay:a.y,bx:b.x,by:b.y,fraction,
    hinge:door.hinge,swing:door.swing,kind:door.kind,style:door.style,
    slide:door.slideDirection,leaf:doorLeafSegment(door),lintel:readyDoorLintel(door)};
   changed=true;
  }
  if(changed)this.revision++;
 }

 blocker(from:Pt,fromY:number,to:Pt,toY:number,includeCover=true):FireBlock{
  const ray={a:from,b:to};
  if(this.world!.staticWallBlocksRay(ray))return 'wall';
  for(const entry of this.entries)if(segmentsCross(ray,entry.leaf))return 'door';
  // Worn vehicle variants can have multiple height volumes. Keep their
  // original narrowphase via the same revisioned cover index.
  return includeCover&&this.world!.someCoverAlongRay(from,to,
   o=>coverImpactFraction(from,to,fromY,toY,o)!==null)?'cover':'clear';
 }

 hitsLintel(from:Pt,fromY:number,to:Pt,toY:number):boolean{
  for(const {lintel} of this.entries)
   if(lintel&&hitsReadyOverhead(from,fromY,to,toY,lintel))return true;
  return false;
 }
}
