/** EIC1: deterministic architectural hardware; no collision or simulation mutation.
 * Build after final furnishing and facade orientation, with no shared RNG use. */
import {siteLightingTopology} from '../equipment-site-lighting.ts';
import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,doorLeafSegment,OPERATOR_RADIUS,withTemporarySiteGeometry,passable,route,type Pt} from '../breach-core.ts';
import {accessibleExteriorWall,exteriorBriefedAt} from '../breach-site-footprint.ts';
import {electricalScope,scopedLightingCircuit} from './electrical-scope.ts';
import {roomContainsPoint} from './room-footprint.ts';
import type {WallDetail} from './wall-dresser.ts';
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const at=(p:Pt,n:Pt,d:number):Pt=>({x:p.x+n.x*d,y:p.y+n.y*d});
const center=(s:{a:Pt;b:Pt})=>({x:(s.a.x+s.b.x)/2,y:(s.a.y+s.b.y)/2});
const powerKinds=new Set(['light-switch','breaker-panel','electrical-box']);
const service=/utility|maintenance|laundry|storage|stockroom|workshop|control|equipment|service|parts|supply|garage|loading/;
const privateRoom=/bedroom|guest|bath|restroom|toilet|shower|exam|treatment|kitchen|dining/;
const circulation=/hall|corridor|entry|vestibule|lobby/;
const SWITCH_JAMB_DISTANCE=32;
type Mount={p:Pt;n:Pt;score:number;stand:Pt};
const sweepCache=new WeakMap<Site,ReturnType<typeof doorLeafSegment>[]>();
function doorSweep(site:Site){
 const saved=sweepCache.get(site);if(saved)return saved;
 const leaves=site.doors.flatMap(d=>[0,.125,.25,.375,.5,.625,.75,.875,1].map(openFraction=>doorLeafSegment({...d,openFraction})));
 sweepCache.set(site,leaves);return leaves;
}
function mounts(site:Site,room:Room,details:readonly WallDetail[],width:number,near?:Pt):Mount[]{
 const out:Mount[]=[];
 for(const wall of site.walls){
  if(Math.max(wall.a.x,wall.b.x)<room.x-6||Math.min(wall.a.x,wall.b.x)>room.x+room.w+6||Math.max(wall.a.y,wall.b.y)<room.y-6||Math.min(wall.a.y,wall.b.y)>room.y+room.h+6)continue;
  const dx=wall.b.x-wall.a.x,dy=wall.b.y-wall.a.y,len=Math.hypot(dx,dy);
  if(len<width+12)continue;
  const normal={x:-dy/len,y:dx/len};
  const margin=width/2+4;
  const steps=Math.max(1,Math.ceil((len-2*margin)/6));
  for(let i=0;i<=steps;i++){
   const t=(margin+(len-2*margin)*i/steps)/len;
   const base={x:wall.a.x+dx*t,y:wall.a.y+dy*t};
   for(const sign of [-1,1]){
    const n={x:normal.x*sign,y:normal.y*sign};
    const p=at(base,n,5.3),stand=at(p,n,20);
    if(!roomContainsPoint(room,stand)||!roomContainsPoint(room,p)||roomContainsPoint(room,at(base,n,-4)))continue;
    if(site.doors.some(d=>pointToSegment(p,d)<width/2+7||pointToSegment(stand,d)<OPERATOR_RADIUS+7))continue;
    if(doorSweep(site).some(leaf=>pointToSegment(stand,leaf)<OPERATOR_RADIUS+3||pointToSegment(p,leaf)<width/2+3))continue;
    if((site.openings??[]).some(d=>pointToSegment(p,d)<width/2+5||pointToSegment(stand,d)<OPERATOR_RADIUS+3))continue;
    if((site.windows??[]).some(w=>dist(p,w)<w.width/2+width/2+3))continue;
    if(site.walls.some(w=>pointToSegment(stand,w)<OPERATOR_RADIUS+2))continue;
    if(site.cover.some(o=>!o.destroyed&&Math.abs(stand.x-o.x)<o.w/2+OPERATOR_RADIUS+2&&Math.abs(stand.y-o.y)<o.h/2+OPERATOR_RADIUS+2))continue;
    if(site.cover.some(o=>!o.destroyed&&Math.abs(p.x-o.x)<o.w/2+6&&Math.abs(p.y-o.y)<o.h/2+6))continue;
    if(details.some(d=>dist(p,d)<(width+d.width)/2+5&&Math.abs(d.height-(width>8?21:17))<12))continue;
    // Check the entire contact lane, not only the device and stance endpoints.
    if([.25,.5,.75].some(t=>{const q=at(p,n,20*t);return site.cover.some(o=>!o.destroyed&&Math.abs(q.x-o.x)<o.w/2+2&&Math.abs(q.y-o.y)<o.h/2+2)||site.walls.some(w=>pointToSegment(q,w)<3);}))continue;
    const score=near?dist(p,near):dist(p,{x:room.x+room.w/2,y:room.y+room.h/2});
    out.push({p,n,score,stand});
   }
  }
 }
 return out.sort((a,b)=>a.score-b.score||a.p.x-b.p.x||a.p.y-b.p.y||a.n.x-b.n.x);
}
function detail(room:Room,m:Mount,kind:'light-switch'|'breaker-panel'|'electrical-box'|'backup-module',id:string):WallDetail{
 return {id,roomId:room.id,kind,x:m.p.x,y:m.p.y,angle:Math.atan2(m.n.x,m.n.y),
 height:kind==='light-switch'?17:21,width:kind==='light-switch'?5:kind==='backup-module'?20:16,depth:kind==='light-switch'?3:kind==='backup-module'?14:kind==='electrical-box'?16:19};
}
export function attachElectricalHardware(site:Site):Site{
 if(site.training||!site.archetype||site.electricalLayout===1)return site;
 const details=(site.wallDetails??[]).filter(d=>!powerKinds.has(d.kind));
 // Small service rooms and accessible circulation are preferred; no bedroom panels.
 const rooms=site.rooms.slice().sort((a,b)=>a.id.localeCompare(b.id));
 const rank=(r:Room)=>privateRoom.test(r.purpose??'')?4:service.test(r.purpose??'')?0:r.kind==='hall'||circulation.test(r.purpose??'')?1:2;
 // Use the existing static route authority; bound retries for each candidate.
 const reachable=(candidates:Mount[])=>withTemporarySiteGeometry(site,()=>candidates.slice(0,6).find(m=>passable(m.stand)&&(!site.spawn[0]||!!route(site.spawn[0],m.stand).length)));
 const panelRooms=rooms.slice().sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
 // Switches reserve door-adjacent wall space before the larger service devices.
 for(const room of rooms){
  const portals=[...site.doors,...(site.openings??[])].filter(d=>{
   const p=center(d),dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,l=Math.hypot(dx,dy)||1;
   const n={x:-dy/l,y:dx/l};
   return roomContainsPoint(room,at(p,n,7))!==roomContainsPoint(room,at(p,n,-7));
  }).sort((a,b)=>a.id.localeCompare(b.id));
  const limit=room.kind==='hall'||Math.max(room.w,room.h)>230?2:1;
  let index=0;
  for(const portal of portals){
   const door=site.doors.find(d=>d.id===portal.id);
   const jambs=door&&door.kind!=='sliding'&&door.kind!=='shutter'?
    (door.hinge==='b'?[portal.a,portal.b]:[portal.b,portal.a]):[portal.a,portal.b];
   let mount:Mount|undefined;
   for(const jamb of jambs){
    mount=reachable(mounts(site,room,details,5,jamb).filter(m=>m.score<=SWITCH_JAMB_DISTANCE));
    if(mount)break;
   }
   if(mount){details.push(detail(room,mount,'light-switch','eic:switch:'+room.id+':'+index++));if(index>=limit)break;}
  }
  // Only genuinely open rooms without a recognized threshold may use a free wall.
  if(!portals.length){const m=reachable(mounts(site,room,details,5));if(m)details.push(detail(room,m,'light-switch','eic:switch:'+room.id+':0'));}
 }
 const placedScopes=new Set<string>();
 const requiredScopes=new Set(rooms.filter(r=>r.w>=16&&r.h>=16).map(electricalScope));
 for(const room of panelRooms){
  const scope=electricalScope(room);if(!requiredScopes.has(scope)||placedScopes.has(scope)||rank(room)===4)continue;
  const m=reachable(mounts(site,room,details,16));
  if(m){details.push(detail(room,m,scope==='main'?'breaker-panel':'electrical-box','eic:panel:'+room.id));placedScopes.add(scope);}
 }
 // Private-only units or rooms without a safe mount can share a common service panel.
 const missing=[...requiredScopes].filter(scope=>!placedScopes.has(scope));
 if(missing.length){
  let shared=details.find(d=>d.kind==='breaker-panel'&&electricalScope(rooms.find(r=>r.id===d.roomId)!)==='main');
  if(!shared)for(const room of panelRooms.filter(r=>rank(r)<4)){
   const m=reachable(mounts(site,room,details,16));
   if(m){shared=detail(room,m,'breaker-panel','eic:shared-panel:'+room.id);shared.powerScopes=[];details.push(shared);break;}
  }
  if(shared)shared.powerScopes=[...new Set([...(shared.powerScopes??['main']),...missing])];
 }
 // Backup modules are descriptive and distinct from the interactive breaker.
 const backupBuilding=site.archetype==='clinic'||site.archetype==='utility'||(['office','warehouse','retail','motel','restaurant'].includes(site.archetype)&&site.rooms.length>=8);
 if(backupBuilding)for(const room of panelRooms.filter(r=>rank(r)===0&&electricalScope(r)==='main')){
  const mount=reachable(mounts(site,room,details,20));
  if(mount){details.push(detail(room,mount,'backup-module','eic:backup:'+room.id));break;}
 }
 // Exterior service dressing is not an interaction target. Use actual exposed
 // wall faces; never treat public utility props as building controls.
 const external: {room:Room;m:Mount}[]=[];
 for(const wall of site.walls){
  if(!accessibleExteriorWall(site,wall))continue;
  const dx=wall.b.x-wall.a.x,dy=wall.b.y-wall.a.y,len=Math.hypot(dx,dy);
  if(len<36)continue;
  const base=center(wall);
  for(const sign of [-1,1]){
   const n={x:-dy/len*sign,y:dx/len*sign};
   const p=at(base,n,5.3),stand=at(p,n,20);
   const room=rooms.find(r=>roomContainsPoint(r,at(base,n,-6)));
   if(!room||!exteriorBriefedAt(site,stand)||site.rooms.some(r=>roomContainsPoint(r,p)))continue;
   if(site.doors.some(d=>pointToSegment(p,d)<20||pointToSegment(stand,d)<20))continue;
   if((site.windows??[]).some(w=>dist(p,w)<w.width/2+12))continue;
   if(site.cover.some(o=>!o.destroyed&&Math.abs(stand.x-o.x)<o.w/2+12&&Math.abs(stand.y-o.y)<o.h/2+12))continue;
   if(site.bounds&&(stand.x<site.bounds.minX||stand.x>site.bounds.maxX||stand.y<site.bounds.minY||stand.y>site.bounds.maxY))continue;
   external.push({room,m:{p,n,stand,score:rank(room)*100+dist(p,site.entrance)*.01}});
  }
 }
 external.sort((a,b)=>a.m.score-b.m.score||a.room.id.localeCompare(b.room.id)||a.m.p.x-b.m.p.x||a.m.p.y-b.m.p.y);
 const ext=external[0];
 if(ext){
  const residential=['house','townhouse','apartment'].includes(site.archetype);
  details.push({id:'eic:exterior:service',roomId:ext.room.id,kind:residential?'utility-meter':'service-enclosure',
   x:ext.m.p.x,y:ext.m.p.y,height:21,angle:Math.atan2(ext.m.n.x,ext.m.n.y),width:residential?11:20,depth:residential?14:23,exterior:true});
 }
 const lamp=external.filter(e=>!ext||dist(e.m.p,ext.m.p)>24).sort((a,b)=>dist(a.m.p,site.entrance)-dist(b.m.p,site.entrance))[0];
 if(lamp)details.push({id:'eic:exterior:lamp',roomId:lamp.room.id,kind:'exterior-lamp',x:lamp.m.p.x,y:lamp.m.p.y,
  height:31,angle:Math.atan2(lamp.m.n.x,lamp.m.n.y),width:10,depth:7,exterior:true});
 const doors=site.doors.map(door=>{
  if(door.operatingMode!=='automatic')return door;
  const point=center(door);
  const dx=door.b.x-door.a.x,dy=door.b.y-door.a.y,len=Math.hypot(dx,dy)||1;
  const n={x:-dy/len,y:dx/len};
  const adjacent=rooms.filter(r=>roomContainsPoint(r,at(point,n,7))||roomContainsPoint(r,at(point,n,-7)));
  const owner=adjacent.find(r=>electricalScope(r)==='main')??adjacent[0];
  return {...door,powerCircuit:owner&&electricalScope(owner)!=='main'?scopedLightingCircuit(owner):'mains:0' as const};
 });
 const result:Site={...site,electricalLayout:1,wallDetails:details,doors};
 const litRooms=new Set(siteLightingTopology(result).filter(f=>!f.emergencyOnly&&!f.switchId&&!f.propertyExterior&&f.kind!=='street').map(f=>f.roomId));
 return {...result,wallDetails:details.filter(d=>d.kind!=='light-switch'||litRooms.has(d.roomId))};
}
