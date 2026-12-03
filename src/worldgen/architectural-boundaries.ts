/** SD3: semantic boundary descriptions derived from existing geometry.
 * No additional collider or renderer authority. */
import type {Site,Room,BuildingArchetype} from '../breach-site.ts';
import type {Pt,Segment,Obstacle} from '../breach-core.ts';
import {roomBoundarySegments,roomContainsPoint} from './room-footprint.ts';
import {windowApertureSegment} from './window-geometry-contract.ts';
export type BoundaryKind='wall'|'door'|'arch'|'wide'|'open'|'partial'|'serving'|'glazing'|'counter';
type Geometry=Pick<Site,'rooms'|'walls'|'doors'|'openings'|'archetype'>&Partial<Pick<Site,'windows'|'cover'>>;
export const boundaryLength=(s:Segment)=>Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y);
export const boundaryMid=(s:Segment):Pt=>({x:(s.a.x+s.b.x)/2,y:(s.a.y+s.b.y)/2});
export const sameBoundaryOwner=(a:Room,b:Room)=>a.unitId===b.unitId&&a.structureId===b.structureId;
export const boundaryPair=(a:Room,b:Room)=>[a.purpose??'',b.purpose??''].sort().join('|');
const privateRoles=new Set(['bedroom','bathroom','half-bath','restroom','guest','exam','treatment','studio','closet','utility-closet','supply','laundry']);
const pairs=(values:string[])=>new Set(values.map(x=>x.split('|').sort().join('|')));
const home=pairs(['living|dining','living|kitchen','dining|kitchen','foyer|living']);
const publicPairs=pairs(['lobby|reception','reception|waiting','lobby|waiting','dining|reception','dining|checkout']);
const broadPairs=pairs(['sales|checkout','aisle|storage','loading|storage','loading|packing','bay|workshop','bay|aisle','packing|storage','cubicles|lobby']);
const servicePairs=pairs(['dining|kitchen','dining|service','kitchen|service','sales|checkout','reception|waiting','reception|lobby','parts|workshop']);
const glassPairs=pairs(['hallway|office','hallway|meeting','hallway|reception','hallway|waiting','hallway|cubicles','lobby|meeting','lobby|office','meeting|office','cubicles|office','cubicles|meeting','reception|waiting','lobby|reception','office|sales','control|hallway','control|equipment','bay|workshop','kitchen|service']);
export function boundaryPolicy(kind:BuildingArchetype|undefined,a:Room,b:Room):{passage:'arch'|'wide'|null;partial:boolean;serving:boolean;glazing:boolean;fullGlazing:boolean}{
 const none={passage:null,partial:false,serving:false,glazing:false,fullGlazing:false} as const;
 if(!sameBoundaryOwner(a,b)||privateRoles.has(a.purpose??'')||privateRoles.has(b.purpose??''))return none;
 const pair=boundaryPair(a,b),residential=['house','townhouse','apartment'].includes(kind??'');
 const publicRoom=['office','retail','clinic','motel','restaurant','garage'].includes(kind??'');
 const passage=residential&&home.has(pair)?'arch':publicRoom&&publicPairs.has(pair)||broadPairs.has(pair)?'wide':null;
 const partial= residential&&home.has(pair)||publicRoom&&publicPairs.has(pair);
 const serving=servicePairs.has(pair)&&
  (kind==='restaurant'&&['dining|kitchen','dining|service','kitchen|service'].includes(pair)||
   kind==='retail'&&pair==='checkout|sales'||
   ['office','clinic','garage','motel'].includes(kind??'')&&['reception|waiting','lobby|reception','parts|workshop'].includes(pair));
 const glazing=!residential&&glassPairs.has(pair);
 const fullGlazing=glazing&&['office','retail','clinic'].includes(kind??'')&&!['kitchen','service','control','equipment','bay','workshop'].some(r=>pair.split('|').includes(r));
 return {passage,partial,serving,glazing,fullGlazing};
}
const EPS=.05;
export function overlappingBoundary(s:Segment,t:Segment):Segment|null{
 const len=boundaryLength(s);if(len<EPS)return null;
 const dx=(s.b.x-s.a.x)/len,dy=(s.b.y-s.a.y)/len;
 const dist=(p:Pt)=>Math.abs(dx*(p.y-s.a.y)-dy*(p.x-s.a.x));
 if(dist(t.a)>EPS||dist(t.b)>EPS)return null;
 const project=(p:Pt)=>(p.x-s.a.x)*dx+(p.y-s.a.y)*dy;
 const a=project(t.a),b=project(t.b),lo=Math.max(0,Math.min(a,b)),hi=Math.min(len,Math.max(a,b));
 if(hi-lo<=EPS)return null;
 const at=(n:number):Pt=>({x:s.a.x+dx*n,y:s.a.y+dy*n});
 return {a:at(lo),b:at(hi)};
}
export type SharedBoundary={a:Room;b:Room;span:Segment};
export function sharedRoomBoundaries(site:Pick<Site,'rooms'>):SharedBoundary[]{
 const result:SharedBoundary[]=[];
 for(let i=0;i<site.rooms.length;i++)for(let j=i+1;j<site.rooms.length;j++){
  const a=site.rooms[i],b=site.rooms[j];
  if(a.x+a.w<b.x-EPS||b.x+b.w<a.x-EPS||a.y+a.h<b.y-EPS||b.y+b.h<a.y-EPS)continue;
  for(const x of roomBoundarySegments(a))for(const y of roomBoundarySegments(b)){
   const span=overlappingBoundary(x,y);if(span)result.push({a,b,span});
  }
 }
 return result;
}
/** Sample inside actual polygon floors on each side of an axis-aligned
 * aperture. Excludes the exterior, courtyard voids and corner contacts. */
export function boundaryRooms(site:Pick<Site,'rooms'>,span:Segment):[Room,Room]|null{
 const length=boundaryLength(span);if(length<1)return null;
 const m=boundaryMid(span),nx=-(span.b.y-span.a.y)/length,ny=(span.b.x-span.a.x)/length;
 const at=(sign:number)=>site.rooms.find(r=>roomContainsPoint(r,{x:m.x+nx*13*sign,y:m.y+ny*13*sign}));
 const a=at(1),b=at(-1);return a&&b&&a.id!==b.id?[a,b]:null;
}
export type BoundaryPiece={kind:BoundaryKind;from:number;to:number;id?:string;walkable:boolean;transparent:boolean};
export type ArchitecturalBoundary={roomA:string;roomB:string;roles:string;ownershipShared:boolean;span:Segment;pieces:BoundaryPiece[];maxOpenWidth:number};
const fixtureKind=(o:Obstacle):BoundaryKind|null=>o.fixture==='half-wall'?'partial':
 ['reception-desk','transaction-counter','parts-counter','counter','kitchen-island','bar-counter'].includes(o.fixture??'')?'counter':null;
export function describeBoundaries(site:Geometry):ArchitecturalBoundary[]{
 return sharedRoomBoundaries(site).map(({a,b,span})=>{
  const length=boundaryLength(span),dx=(span.b.x-span.a.x)/length,dy=(span.b.y-span.a.y)/length;
  const point=(t:number)=>({x:span.a.x+dx*t,y:span.a.y+dy*t});
  const project=(p:Pt)=>(p.x-span.a.x)*dx+(p.y-span.a.y)*dy;
  const items:BoundaryPiece[]=[];
  const add=(seg:Segment,kind:BoundaryKind,id?:string)=>{
   const overlap=overlappingBoundary(span,seg);if(!overlap)return;
   const p=project(overlap.a),q=project(overlap.b);
   items.push({kind,id,from:Math.min(p,q),to:Math.max(p,q),
    walkable:kind==='door'||kind==='arch'||kind==='wide'||kind==='open',
    transparent:kind!=='wall'&&kind!=='door'});
  };
  for(const w of site.walls)add(w,'wall');
  for(const d of site.doors)add(d,'door',d.id);
  for(const o of site.openings??[])add(o,o.kind,o.id);
  for(const w of site.windows??[])add(windowApertureSegment(w),'glazing',w.id);
  // A partial-height solid fixture may cross an otherwise open seam.
  // Only actual axis-aligned footprint intersection is evidence.
  for(const o of site.cover??[]){
   const kind=fixtureKind(o);if(!kind)continue;
   if(Math.abs(dx)<EPS){
    if(Math.abs(o.x-span.a.x)>o.w/2+EPS)continue;
    add({a:{x:span.a.x,y:o.y-o.h/2},b:{x:span.a.x,y:o.y+o.h/2}},kind,o.id);
   }else if(Math.abs(dy)<EPS){
    if(Math.abs(o.y-span.a.y)>o.h/2+EPS)continue;
    add({a:{x:o.x-o.w/2,y:span.a.y},b:{x:o.x+o.w/2,y:span.a.y}},kind,o.id);
   }
  }
  const cuts=[...new Set([0,length,...items.flatMap(p=>[p.from,p.to])])].sort((x,y)=>x-y);
  const pieces:BoundaryPiece[]=[];
  // Physical structure has precedence; transparent is not walkable.
  const priority:Record<BoundaryKind,number>={wall:8,glazing:7,serving:6,partial:5,counter:4,door:3,arch:2,wide:2,open:1};
  for(let i=1;i<cuts.length;i++){
   const from=cuts[i-1],to=cuts[i];if(to-from<EPS)continue;
   const mid=(from+to)/2;
   const item=items.filter(p=>p.from<=mid&&p.to>=mid).sort((x,y)=>priority[y.kind]-priority[x.kind])[0];
   const piece=item?{...item,from,to}:{kind:'open' as const,from,to,walkable:true,transparent:true};
   const prev=pieces.at(-1);
   if(prev&&prev.kind===piece.kind&&prev.id===piece.id&&Math.abs(prev.to-from)<EPS)prev.to=to;
   else pieces.push(piece);
  }
  let run=0,maxOpenWidth=0;
  for(const p of pieces){if(p.walkable&&p.kind!=='door'){run+=p.to-p.from;maxOpenWidth=Math.max(maxOpenWidth,run);}else run=0;}
  void point;
  return {roomA:a.id,roomB:b.id,roles:boundaryPair(a,b),ownershipShared:sameBoundaryOwner(a,b),span,pieces,maxOpenWidth};
 });
}
