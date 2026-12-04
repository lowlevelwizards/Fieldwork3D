/** Residential primary compositions. Bounded beam search over actual
 * footprint, real asset dimensions, service faces and circulation lanes.
 * No changes to runtime collision, no synthetic furniture sizes. */
import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,type Obstacle,type Pt} from '../breach-core.ts';
import {propDefinition} from './asset-catalog.ts';
import {roomContainsPoint,roomContainsRectangle,roomFloorArea} from './room-footprint.ts';
import {fixtureServiceClear,requiresServiceApproach} from './fixture-service-clearance.ts';
import {circulationReservations,overlapsCirculationReservation} from './circulation-reservations.ts';
import {isResidential} from './residential-program.ts';
const groups:Record<string,readonly (readonly string[])[]>={
 kitchen:[['fridge'],['stove'],['sink'],['counter']],
 bedroom:[['bed'],['nightstand'],['dresser','wardrobe']],
 bathroom:[['shower','bathtub'],['toilet'],['sink']],
 'half-bath':[['toilet'],['sink']],
 living:[['sofa','armchair'],['tv-stand','coffee-table']],
 dining:[['dining-table'],['chair']],
 studio:[['bed'],['sofa','armchair'],['nightstand']]
};
const requiredCount:Record<string,number>={kitchen:4,bedroom:1,bathroom:3,'half-bath':2,living:1,dining:1,studio:2};
const inside=(r:Room,p:Pt)=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h&&roomContainsPoint(r,p);
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const overlap=(a:Obstacle,b:Obstacle,gap=5)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.y-b.y)<(a.h+b.h)/2+gap;
export const householdZoneKey=(r:Room)=>JSON.stringify([r.structureId??'PRIMARY',r.unitId??'HOME',r.zoneId??r.id,r.purpose??'']);
export function residentialZones(site:Pick<Site,'rooms'>):Room[][]{
 const zones=new Map<string,Room[]>();
 for(const r of site.rooms){if(r.kind!=='room'||!groups[r.purpose??''])continue;
  const key=householdZoneKey(r);
  zones.set(key,[...(zones.get(key)??[]),r]);
 }
 return [...zones.values()];
}
const face=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}] as const;
export function residentialCompositionScore(role:string,o:Obstacle,r:Room,prior:readonly Obstacle[]){
 const edge=Math.min(o.x-o.w/2-r.x,r.x+r.w-o.x-o.w/2,o.y-o.h/2-r.y,r.y+r.h-o.y-o.h/2);
 const front=face[o.orientation??0];
 const relation=(target:Obstacle,ideal:number,aim=false)=>{
  const d=distance(target,o),alignment=aim?(front.x*(target.x-o.x)+front.y*(target.y-o.y))/Math.max(1,d):0;
  return Math.abs(d-ideal)*.12-alignment*16;
 };
 if(role==='dining'&&o.fixture==='dining-table')return distance(o,{x:r.x+r.w/2,y:r.y+r.h/2})*.12;
 if(role==='dining'&&o.fixture==='chair'){const table=prior.find(p=>p.fixture==='dining-table');if(table)return relation(table,36,true);}
 if(role==='bedroom'&&o.fixture==='nightstand'){const bed=prior.find(p=>p.fixture==='bed');if(bed)return relation(bed,40);}
 if(role==='living'&&(o.fixture==='tv-stand'||o.fixture==='coffee-table')){
  const seat=prior.find(p=>p.fixture==='sofa'||p.fixture==='armchair');
  if(seat){const f=face[seat.orientation??0];const d=distance(seat,o);
   return Math.abs(d-75)*.1-20*(f.x*(o.x-seat.x)+f.y*(o.y-seat.y))/Math.max(1,d);}
 }
 if(role==='kitchen'&&prior.length)return edge*.6+Math.min(...prior.map(p=>relation(p,48)));
 return edge*.55;
}
type State={items:Obstacle[];score:number;fulfilled:number};
export type PrimaryComposition={rooms:Room[];recipe:readonly (readonly string[])[];required:number};
export type CompositionPolicy={groups:PrimaryComposition[];countedSlots?:boolean;optionalSkipCost?:number;budget?:(r:Room,o:Obstacle,all:readonly Obstacle[])=>boolean;protect?:(r:Room,o:Obstacle,before:readonly Obstacle[],after:readonly Obstacle[])=>boolean;alternativePenalty?:number;score?:(role:string,o:Obstacle,r:Room,prior:readonly Obstacle[])=>number;legal?:(r:Room,o:Obstacle,all:readonly Obstacle[])=>boolean;};
export function residentialPrimaryGroups(site:Pick<Site,'rooms'>):PrimaryComposition[]{return residentialZones(site).map(rooms=>({rooms,recipe:groups[rooms[0].purpose!],required:requiredCount[rooms[0].purpose!]}));}
export function planResidentialFurnishing(site:Site,existing:readonly Obstacle[]):Obstacle[]{
 if(site.residentialDesign!==1||!isResidential(site.archetype))return [];
 return planPrimaryCompositions(site,existing,{groups:residentialPrimaryGroups(site)});
}
export function planPrimaryCompositions(site:Site,existing:readonly Obstacle[],policy:CompositionPolicy):Obstacle[]{
 const output:Obstacle[]=[],lanes=circulationReservations(site);
 const anchors=[...site.spawn,...site.enemies,site.entrance,site.objective,site.extract];
 const portals=[...site.doors,...(site.openings??[]).filter(o=>o.kind!=='serving')];
 const zones=[...policy.groups].sort((a,b)=>b.required-a.required||a.rooms[0].id.localeCompare(b.rooms[0].id));
 for(const {rooms,recipe,required} of zones){
  const role=rooms[0].purpose!,occupied=[...existing,...output];
  const present=occupied.filter(o=>rooms.some(r=>inside(r,o)));
  let states:State[]=[{items:[],score:0,fulfilled:0}];
  const consumed=new Set<Obstacle>();
  for(const [index,alternatives] of recipe.entries()){
   const match=present.find(o=>alternatives.includes(o.fixture??'')&&(!policy.countedSlots||!consumed.has(o)));
   if(match){consumed.add(match);continue;}
   const choices:{o:Obstacle;r:Room}[]=[];
   for(const id of alternatives){
    const asset=propDefinition(id);if(!asset?.solid)continue;
    for(const r of [...rooms].sort((a,b)=>roomFloorArea(b)-roomFloorArea(a))){
     for(const turn of [0,1,2,3] as const){
      const w=turn%2?asset.depth:asset.width,h=turn%2?asset.width:asset.depth;
      const x0=r.x+w/2+9,x1=r.x+r.w-w/2-9,y0=r.y+h/2+9,y1=r.y+r.h-h/2-9;
      if(x0>x1||y0>y1)continue;
      const fractions=[0,.25,.5,.75,1];
      for(const fy of fractions)for(const fx of fractions){
       const o:Obstacle={x:x0+(x1-x0)*fx,y:y0+(y1-y0)*fy,w,h,fixture:id,low:asset.cover==='low',orientation:turn};
       if(!roomContainsRectangle(r,{x:o.x-w/2,y:o.y-h/2,w,h},8))continue;
       if(occupied.some(p=>overlap(p,o)))continue;
       if(anchors.some(p=>Math.abs(p.x-o.x)<w/2+23&&Math.abs(p.y-o.y)<h/2+23))continue;
       if(portals.some(p=>pointToSegment(o,p)<Math.min(w,h)/2+17))continue;
       if(overlapsCirculationReservation(o,lanes,r.id))continue;
       if(requiresServiceApproach(id)&&!fixtureServiceClear(r,o,occupied))continue;
       // Protect the side/foot of the bed, rather than merely its footprint.
       if(id==='bed'){
        const f=face[turn],side={x:-f.y,y:f.x},depth=turn%2?w:h,width=turn%2?h:w;
        const accessible=[-1,1].some(sign=>{
         const p={x:o.x+side.x*sign*(width/2+14),y:o.y+side.y*sign*(width/2+14)};
         return roomContainsRectangle(r,{...p,w:0,h:0},8)&&!occupied.some(c=>Math.abs(p.x-c.x)<c.w/2+8&&Math.abs(p.y-c.y)<c.h/2+8);
        });
        const foot={x:o.x+f.x*(depth/2+12),y:o.y+f.y*(depth/2+12)};
        if(!accessible&&!roomContainsRectangle(r,{...foot,w:0,h:0},8))continue;
       }
       choices.push({o,r});
      }
     }
    }
   }
   const next:State[]=[];
   for(const s of states){
    next.push({...s,score:s.score+(index<required?180:policy.optionalSkipCost??20)});
    const prior=[...present,...s.items];
    const ranked=choices.filter(({o,r})=>{
     if(s.items.some(p=>overlap(p,o)))return false;
     const before=[...occupied,...s.items],surrounding=[...before,o];
     if(index>=required&&policy.budget&&!policy.budget(r,o,before))return false;
     if(policy.protect&&!policy.protect(r,o,before,surrounding))return false;
     if(!fixtureServiceClear(r,o,surrounding)||policy.legal&&!policy.legal(r,o,surrounding))return false;
     return prior.every(p=>{
      const owner=rooms.find(q=>inside(q,p));
      return !owner||(!requiresServiceApproach(p.fixture)||!fixtureServiceClear(owner,p,[...occupied,...s.items])||fixtureServiceClear(owner,p,surrounding))&&(!policy.legal||!policy.legal(owner,p,[...occupied,...s.items])||policy.legal(owner,p,surrounding));
     });
    }).map(({o,r})=>({o,score:(policy.score??residentialCompositionScore)(role,o,r,prior)+(policy.alternativePenalty??0)*Math.max(0,alternatives.indexOf(o.fixture??''))})).sort((a,b)=>a.score-b.score).slice(0,8);
    for(const {o,score} of ranked)next.push({items:[...s.items,o],score:s.score+score,fulfilled:s.fulfilled+Number(index<required)});
   }
   states=next.sort((a,b)=>b.fulfilled-a.fulfilled||a.score-b.score||b.items.length-a.items.length).slice(0,8);
  }
  output.push(...(states[0]?.items??[]));
 }
 return output;
}
