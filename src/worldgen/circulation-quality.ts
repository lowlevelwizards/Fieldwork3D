/** Bounded architectural quality checks. The doorless probes are offline
 * geometry witnesses, never inserted into live doors or collision. */
import type {Site} from '../breach-site.ts';
import type {Door} from '../breach-core.ts';
import {walkingNetwork,type WalkingNetwork} from './circulation-network.ts';
import {auditTacticalMobility,type MobilityIssue} from './tactical-mobility-audit.ts';
export type CirculationTopology={nodes:number;links:number;primaryLinks:number;privateThroughRooms:string[];nonPrivateIslands:string[]};
export function inspectCirculationTopology(network:WalkingNetwork):CirculationTopology{
 const nodes=new Map(network.nodes.map(n=>[n.id,n]));
 const primaryLinks=network.links.filter(l=>nodes.get(l.a)?.classification==='primary'||nodes.get(l.b)?.classification==='primary').length;
 const visited=(start:string,skipPrivate:boolean,removed?:string)=>{
  const seen=new Set<string>(),queue=[start];
  if(start===removed)return seen;
  for(let i=0;i<queue.length;i++){
   const id=queue[i];if(seen.has(id)||id===removed)continue;
   if(skipPrivate&&nodes.get(id)?.classification==='private'&&id!==start)continue;
   seen.add(id);
   for(const l of network.links){const next=l.a===id?l.b:l.b===id?l.a:null;if(next&&!seen.has(next))queue.push(next);}
  }
  return seen;
 };
 const privateThroughRooms=new Set<string>(),islands=new Set<string>();
 // Separate properties/units are not required to be joined by an internal
 // route. Evaluate ordinary destinations within their own scope.
 for(const owner of new Set(network.nodes.map(n=>n.owner))){
  const ordinary=network.nodes.filter(n=>n.owner===owner&&n.classification!=='private');
  if(ordinary.length<2)continue;
  const anchor=ordinary.find(n=>network.entryRooms.includes(n.id))??ordinary.find(n=>n.classification==='primary')??ordinary[0];
  const all=visited(anchor.id,false),clear=visited(anchor.id,true);
  for(const n of ordinary)if(all.has(n.id)&&!clear.has(n.id))islands.add(n.id);
  if(ordinary.every(n=>clear.has(n.id)))continue;
  for(const n of network.nodes.filter(n=>n.classification==='private'&&n.owner===owner&&all.has(n.id))){
   const remaining=visited(anchor.id,false,n.id);
   if(ordinary.some(o=>all.has(o.id)&&!remaining.has(o.id)))privateThroughRooms.add(n.id);
  }
 }
 return {nodes:network.nodes.length,links:network.links.length,primaryLinks,privateThroughRooms:[...privateThroughRooms].sort(),nonPrivateIslands:[...islands].sort()};
}
export function walkingPassageProbes(site:Site,max=24):Door[]{
 return walkingNetwork(site).links.filter(l=>l.kind!=='door'&&l.width>=24)
  .sort((a,b)=>Number(b.kind!=='open')-Number(a.kind!=='open')||a.width-b.width||a.id.localeCompare(b.id))
  .slice(0,max).map(l=>({id:'WALK:'+l.id,a:l.span.a,b:l.span.b,kind:'sliding',open:true,openedAt:-1}));
}
export function inspectWalkingPassages(site:Site,max=24):{checked:number;issues:MobilityIssue[]}{
 const doors=walkingPassageProbes(site,max);
 const audit=auditTacticalMobility({...site,doors},max);
 return {checked:doors.length,issues:audit.issues};
}
