/** AD9e: bounded corrective pass for real blocked doorway flows.
 * Never delete furniture or change structure; preserve essential equipment,
 * service access, mission anchors, and all previously clear door approaches.
 */
import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,type Obstacle,type Pt} from '../breach-core.ts';
import {auditTacticalMobility} from './tactical-mobility-audit.ts';
import {roomContainsPoint,roomContainsRectangle} from './room-footprint.ts';
import {walkingPassageProbes} from './circulation-quality.ts';
import {boundaryRooms} from './architectural-boundaries.ts';
import {ROOM_CONTRACTS,roomContractFor} from './room-contracts.ts';
import {industrialFixtureLegal} from './industrial-clearance.ts';
import {auditFixtureService} from './fixture-service-clearance.ts';
import {circulationReservations,overlapsCirculationReservation} from './circulation-reservations.ts';
const movable=new Set(['chair','office-chair','armchair','side-table','coffee-table','box','crate','storage-tote',
 'display-rack','gondola-shelf','wall-shelf','shelf','rack','filing-cabinet','bookcase','cabinet','tool-chest']);
const blocked=(s:Site)=>auditTacticalMobility(s).issues.filter(i=>
 i.kind==='blocked-approach'||i.kind==='blocked-flow'||i.kind==='pinched-threshold');
const key=(i:{doorId:string;kind:string;side?:number})=>i.doorId+':'+i.kind+':'+i.side;
const overlap=(a:Obstacle,b:Obstacle)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+6&&Math.abs(a.y-b.y)<(a.h+b.h)/2+6;
const owner=(site:Site,o:Obstacle)=>site.rooms.find(r=>r.kind==='room'&&roomContainsPoint(r,o));
const essential=(site:Site,o:Obstacle,r:Room)=>{
 const group=site.rooms.filter(cell=>(cell.zoneId??cell.id)===(r.zoneId??r.id));
 return ((site.circulationDesign===1?roomContractFor(site,r.purpose??''):ROOM_CONTRACTS[r.purpose??''])?.required??[]).some(g=>g.includes(o.fixture??'')&&
  !site.cover.some(p=>p!==o&&g.includes(p.fixture??'')&&group.some(cell=>roomContainsPoint(cell,p))));
};
export function reconcileFurnishingFlow(site:Site):{site:Site;moved:number;remaining:number}{
 const probes=site.circulationDesign===1?walkingPassageProbes(site,12):[];
 const allBlocked=(s:Site)=>[...blocked(s),...blocked({...s,doors:probes})];
 const targetPriority=(id:string)=>{
  const d=[...site.doors,...probes].find(d=>d.id===id);
  return d&&boundaryRooms(site,d)?.some(r=>['bathroom','restroom','half-bath'].includes(r.purpose??''))?0:id.startsWith('WALK:')?1:2;
 };
 let current=site,issues=allBlocked(site),moved=0,attempts=0;
 if(!issues.length)return {site,moved,remaining:0};
 const reservations=circulationReservations(site);
 const landmarks:Pt[]=[...site.spawn,...site.enemies,site.objective,site.extract,site.entrance];
 for(const issue of (site.circulationDesign===1?[...issues].sort((a,b)=>targetPriority(a.doorId)-targetPriority(b.doorId)).slice(0,3):issues.slice(0,2))){
  if(!issues.some(i=>key(i)===key(issue)))continue;
  const door=[...current.doors,...probes].find(d=>d.id===issue.doorId);if(!door)continue;
  const m={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
  const options=current.cover.map((o,i)=>({o,i,r:owner(current,o)}))
   .filter(({o,r})=>r&&movable.has(o.fixture??'')&&
    o.integrity===undefined&&o.material===undefined&&
    Math.hypot(o.x-m.x,o.y-m.y)<80+Math.hypot(o.w,o.h)/2&&!essential(current,o,r))
   .sort((a,b)=>Math.hypot(a.o.x-m.x,a.o.y-m.y)-Math.hypot(b.o.x-m.x,b.o.y-m.y)).slice(0,4);
  let accepted=false;
  for(const {o,i,r} of options){
   if(!r)continue;
   const x0=r.x+o.w/2+12,x1=r.x+r.w-o.w/2-12,y0=r.y+o.h/2+12,y1=r.y+r.h-o.h/2-12;
   if(x0>x1||y0>y1)continue;
   const points=[0,.25,.5,.75,1].flatMap(v=>[0,.5,1].map(u=>({x:x0+(x1-x0)*u,y:y0+(y1-y0)*v})))
    .sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y));
   const oldService=new Set(auditFixtureService(current).map(s=>s.index+':'+s.reason));
   const oldMobility=new Set(issues.map(key));
   for(const p of points){
    const candidate={...o,...p};
    if(Math.hypot(p.x-o.x,p.y-o.y)<12||
      !roomContainsRectangle(r,{x:p.x-o.w/2,y:p.y-o.h/2,w:o.w,h:o.h},9)||
      current.cover.some((q,j)=>j!==i&&overlap(q,candidate))||
      current.walls.some(w=>pointToSegment(p,w)<Math.hypot(o.w,o.h)/2+2)||
      current.doors.some(d=>pointToSegment(p,d)<Math.hypot(o.w,o.h)/2+22)||
      landmarks.some(q=>Math.abs(q.x-p.x)<o.w/2+24&&Math.abs(q.y-p.y)<o.h/2+24)||
      overlapsCirculationReservation(candidate,reservations,r.id))continue;
    if(++attempts>(site.circulationDesign===1?16:12))return {site:current,moved,remaining:issues.length};
    const next={...current,cover:current.cover.map((q,j)=>j===i?candidate:q)};
    // Reject cheap single-door failures before rescanning the whole property.
    const local=blocked({...next,doors:[door]});
    if(local.some(q=>key(q)===key(issue)))continue;
    const newMobility=allBlocked(next);
    if(newMobility.length>=oldMobility.size||newMobility.some(q=>!oldMobility.has(key(q))))continue;
    if(auditFixtureService(next).some(q=>!oldService.has(q.index+':'+q.reason)))continue;
    if(site.industrialDesign===1&&current.cover.some((p,j)=>{const r=owner(current,p);return r&&industrialFixtureLegal(current,r,p,current.cover)&&!industrialFixtureLegal(next,r,next.cover[j],next.cover);}))continue;
    current=next;issues=newMobility;moved++;accepted=true;break;
   }
   if(accepted)break;
  }
 }
 return {site:current,moved,remaining:issues.length};
}
