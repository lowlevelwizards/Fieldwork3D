/** Architectural circulation topology, not a substitute for live navigation.
 * Door links represent potentially operable openings; physical journey audits
 * separately check the actual furnished routes. */
import type {Site,Room} from '../breach-site.ts';
import type {Pt,Segment} from '../breach-core.ts';
import {describeBoundaries,boundaryLength,boundaryMid} from './architectural-boundaries.ts';
import {roomContainsPoint} from './room-footprint.ts';
export type CirculationClass='primary'|'public'|'shared'|'service'|'private';
const sensitive=new Set(['bedroom','bathroom','restroom','half-bath','guest','exam','treatment','studio','closet','supply','laundry']);
const publicRoles=new Set(['foyer','vestibule','lobby','reception','waiting','sales','checkout','dining']);
const services=new Set(['kitchen','pantry','service','storage','stockroom','equipment','control','maintenance','parts','workshop','bay','loading','packing','staff']);
export const sensitiveTransit=(role:string)=>sensitive.has(role);
export function circulationClass(r:Pick<Room,'kind'|'purpose'>):CirculationClass{
 const role=r.purpose??'';
 return r.kind==='hall'&&role!=='closet'||role==='aisle'||role==='hallway'?'primary':
 sensitive.has(role)?'private':publicRoles.has(role)?'public':services.has(role)?'service':'shared';
}
export type WalkingLink={id:string;a:string;b:string;kind:'door'|'arch'|'wide'|'open';span:Segment;width:number;ownershipShared:boolean};
export type WalkingNetwork={nodes:{id:string;role:string;classification:CirculationClass;owner:string;center:Pt}[];links:WalkingLink[];entryRooms:string[]};
export const circulationOwner=(r:Room)=>JSON.stringify([r.structureId??'PRIMARY',r.unitId??'SHARED']);
const center=(r:Room)=>({x:r.x+r.w/2,y:r.y+r.h/2});
export function walkingNetwork(site:Pick<Site,'rooms'|'walls'|'doors'|'openings'|'archetype'|'cover'|'windows'>):WalkingNetwork{
 const nodes=site.rooms.map(r=>({id:r.id,role:r.purpose??'',classification:circulationClass(r),owner:circulationOwner(r),center:center(r)}));
 const links:WalkingLink[]=[];
 for(const b of describeBoundaries(site)){
  const length=boundaryLength(b.span),dx=(b.span.b.x-b.span.a.x)/length,dy=(b.span.b.y-b.span.a.y)/length;
  const at=(n:number)=>({x:b.span.a.x+dx*n,y:b.span.a.y+dy*n});
  for(const p of b.pieces){
   if(!p.walkable||p.to-p.from<20)continue;
   links.push({id:p.id??[b.roomA,b.roomB,p.kind,p.from.toFixed(2)].join(':'),a:b.roomA,b:b.roomB,
    kind:p.kind as WalkingLink['kind'],span:{a:at(p.from),b:at(p.to)},width:p.to-p.from,ownershipShared:b.ownershipShared});
  }
 }
 const entryRooms:string[]=[];
 for(const d of [...site.doors,...(site.openings??[]).filter(o=>o.kind!=='serving')]){
  if(!/^(FRONT|SERVICE|SHUTTER|ANNEX|DETACHED)/.test(d.id))continue;
  const m=boundaryMid(d),length=boundaryLength(d);
  if(length<1)continue;
  const nx=-(d.b.y-d.a.y)/length,ny=(d.b.x-d.a.x)/length;
  const adjacent=[-1,1].map(sign=>site.rooms.find(r=>roomContainsPoint(r,{x:m.x+nx*12*sign,y:m.y+ny*12*sign})));
  const inside=adjacent.filter(Boolean);
  if(inside.length===1&&!entryRooms.includes(inside[0]!.id))entryRooms.push(inside[0]!.id);
 }
 return {nodes,links,entryRooms};
}
export type NetworkRoute={rooms:string[];length:number;cost:number;privateTransit:string[]};
export function networkRoute(network:WalkingNetwork,from:string,to:string,avoidPrivate=true):NetworkRoute|null{
 const nodes=new Map(network.nodes.map(n=>[n.id,n]));
 if(!nodes.has(from)||!nodes.has(to))return null;
 const costs=new Map<string,number>([[from,0]]),prev=new Map<string,{node:string;length:number}>(),done=new Set<string>();
 for(let step=0;step<nodes.size;step++){
  const next=[...costs].filter(([id])=>!done.has(id)).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]))[0];
  if(!next)break;
  const [id,cost]=next;done.add(id);if(id===to)break;
  const a=nodes.get(id)!;
  for(const edge of network.links){
   const neighbor=edge.a===id?edge.b:edge.b===id?edge.a:null;
   if(!neighbor||done.has(neighbor))continue;
   const b=nodes.get(neighbor)!;
   // Don't route through somebody else's private unit. The destination
   // unit and origin unit may legitimately be accessed via common areas.
   const shared=JSON.parse(b.owner)[1]==='SHARED';
   if(!shared&&b.owner!==nodes.get(from)!.owner&&b.owner!==nodes.get(to)!.owner)continue;
   const portal=boundaryMid(edge.span);
   const length=Math.hypot(a.center.x-portal.x,a.center.y-portal.y)+Math.hypot(b.center.x-portal.x,b.center.y-portal.y);
   const penalty=avoidPrivate&&neighbor!==to&&b.classification==='private'?240:0;
   const candidate=cost+length+penalty+(edge.kind==='door'?12:0);
   if(candidate<(costs.get(neighbor)??Infinity)){costs.set(neighbor,candidate);prev.set(neighbor,{node:id,length});}
  }
 }
 if(!costs.has(to))return null;
 let at=to,length=0;const rooms=[at];
 while(at!==from){const p=prev.get(at);if(!p)return null;length+=p.length;at=p.node;rooms.unshift(at);}
 return {rooms,length,cost:costs.get(to)!,privateTransit:rooms.slice(1,-1).filter(id=>nodes.get(id)?.classification==='private')};
}
