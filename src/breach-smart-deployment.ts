/** Mission-start layout, not combat AI. No actor or order state enters scoring. */
import type {Session} from './breach-game.ts';
import {doorLeafSegment,OPERATOR_RADIUS,pointToSegment,segmentsCross,type Pt,type Segment} from './breach-core.ts';
import {doorWouldStrikeActors,PUSHED_OPEN_LIMIT} from './breach-door.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {accessibleExteriorWall,exteriorBriefedAt,insideSiteFootprint} from './breach-site-footprint.ts';
import {bodyClear,sweptBodyClear} from './breach-navigation.ts';
import {EXTRACTION_HALF_EXTENT,pointInExtraction} from './breach-extraction-zone.ts';
import {primaryEntranceSpan} from './worldgen/primary-entrance.ts';
import {windowPaneSegment} from './breach-windows.ts';
import {unobstructed} from './breach-visual-acquisition.ts';

const d=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export const SMART_NEAR_DIST=82;
const SPACING=23;
const openStop=(door:Session['doors'][number])=>
 door.kind==='shutter'||door.kind==='sliding'?1:PUSHED_OPEN_LIMIT;
const midpoint=({a,b}:Segment)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const starts=new WeakSet<Session>();
export const smartDeploymentEnabled=(s:Session)=>starts.has(s);
export function enableSmartDeployment(s:Session){starts.add(s);}

function portal(s:Session,id:string){
 const door=s.doors.find(d=>d.id===id);
 const window=door?undefined:s.windows.find(w=>w.id===id&&!w.interior);
 const span=id==='FRONT'?primaryEntranceSpan(s.doors):
  door??(window&&windowPaneSegment(window));
 return {span,door};
}

function entryLeaves(s:Session,id:string){
 const {door}=portal(s,id);
 return door?s.doors.filter(d=>d.id===door.id||d.id===door.pairedWith):[];
}
export function smartSlotClear(s:Session,id:string,p:Pt,leaves=entryLeaves(s,id)){
 return !!s.site&&!pointInExtraction(p,s.site.extract,EXTRACTION_HALF_EXTENT+OPERATOR_RADIUS)&&
  leaves.every(leaf=>pointToSegment(p,doorLeafSegment(leaf))>=OPERATOR_RADIUS+1&&
   !doorWouldStrikeActors(leaf,openStop(leaf),[p],OPERATOR_RADIUS+1));
}
const memo=new WeakMap<Session,{key:string;plans:Map<string,Pt[]>}>();
export function smartDeploymentPlan(s:Session,id:string,anchors:readonly Pt[],count:number):Pt[]{
 const world=sessionWorldGeometry(s);
 const key=JSON.stringify([world.revision,s.site?.extract,s.doors.map(d=>
   [d.id,d.a,d.b,d.open,d.openFraction,d.hinge,d.swing,d.slideDirection]),
   s.windows.map(w=>[w.id,w.x,w.y,w.width,w.open,w.shattered,w.covering])]);
 let cache=memo.get(s);
 if(cache?.key!==key){cache={key,plans:new Map()};memo.set(s,cache);}
 const request=JSON.stringify([id,count,anchors]);
 let points=cache.plans.get(request);
 if(!points){points=solve(s,id,anchors,count);cache.plans.set(request,points);}
 return points.map(p=>({...p}));
}

function solve(s:Session,id:string,anchors:readonly Pt[],count:number):Pt[]{
 const site=s.site,{span}=portal(s,id);
 if(!site||!span||count<1||!anchors.length)return [];
 const center=midpoint(span),width=d(span.a,span.b);
 if(width<1)return [];
 const tx=(span.b.x-span.a.x)/width,ty=(span.b.y-span.a.y)/width;
 const sign=Math.sign((anchors[0].x-center.x)*(-ty)+(anchors[0].y-center.y)*tx)||1;
 const nx=-ty*sign,ny=tx*sign;
 const fromLocal=(l:number,depth:number):Pt=>({x:center.x+tx*l+nx*depth,y:center.y+ty*l+ny*depth});
 const world=sessionWorldGeometry(s);
 const outside=(p:Pt)=>exteriorBriefedAt(site,p)&&bodyClear(p,s.doors,OPERATOR_RADIUS,world);
 const travel=(a:Pt,b:Pt)=>{
  // A clear chord can still cross a room via an open portal. Keep the
  // entire staging link in the known exterior, not just its endpoints.
  const steps=Math.max(1,Math.ceil(d(a,b)/6));
  for(let i=1;i<steps;i++){
   const t=i/steps;
   if(!exteriorBriefedAt(site,{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}))return false;
  }
  return sweptBodyClear(a,b,s.doors,OPERATOR_RADIUS,world);
 };
 const leaves=entryLeaves(s,id);

 // Exterior apertures only. Cast from synthetic samples just inside each
 // opening through that opening, using the normal map optics (no enemy lookup).
 const apertures:Segment[]=[span];
 for(const w of s.windows){
  if(w.interior||d(w,center)>260)continue;
  const edge=windowPaneSegment(w);
  if(accessibleExteriorWall(site,edge))apertures.push(edge);
 }
 for(const other of s.doors){
  if(leaves.includes(other)||d(midpoint(other),center)>260||
    !(other.open||(other.openFraction??0)>.1||other.style==='mesh-gate'||other.style==='screen'))continue;
  if(accessibleExteriorWall(site,other))apertures.push(other);
 }
 const samples=apertures.flatMap(edge=>{
  const length=d(edge.a,edge.b);if(length<1)return [];
  const ex=(edge.b.x-edge.a.x)/length,ey=(edge.b.y-edge.a.y)/length;
  return [.22,.5,.78].flatMap(t=>{
   const at={x:edge.a.x+(edge.b.x-edge.a.x)*t,y:edge.a.y+(edge.b.y-edge.a.y)*t};
   for(const side of [-1,1]){
    const p={x:at.x-ey*side*20,y:at.y+ex*side*20};
    if(insideSiteFootprint(site,p))return [{edge,p}];
   }
   return [];
  });
 });
 const previewDoors=s.doors.map(d=>leaves.includes(d)?{...d,open:true,openFraction:openStop(d)}:d);
 // The optical selector is read-only; share the authoritative geometry and
 // optical functions, substituting only the selected door's preview pose.
 const visible=(p:Pt)=>samples.reduce((sum,{edge,p:inside})=>sum+
  (segmentsCross({a:p,b:inside},edge)&&
   (unobstructed(p,inside,s,false)||unobstructed(p,inside,s,false,previewDoors))?1:0),0);

 // Traverse a bounded portal-local grid from the verified staging anchors.
 // Cells may connect the search without being eligible final body slots.
 const step=14,columns=29,rows=16;
 const grid=Array.from({length:columns*rows},(_,i)=>fromLocal(
  (i%columns-(columns-1)/2)*step,14+Math.floor(i/columns)*step));
 const legal=grid.map(outside);
 const reached=new Uint8Array(grid.length),queue:number[]=[];
 const add=(i:number)=>{if(legal[i]&&!reached[i]){reached[i]=1;queue.push(i);}};
 const origins=anchors.filter(outside);
 for(let i=0;i<grid.length;i++)if(legal[i]&&origins.some(a=>d(a,grid[i])<=step*2&&travel(a,grid[i])))add(i);
 for(let h=0;h<queue.length;h++){
  const i=queue[h],x=i%columns;
  for(const j of [x>0?i-1:-1,x+1<columns?i+1:-1,i-columns,i+columns])
   if(legal[j]&&!reached[j]&&travel(grid[i],grid[j]))add(j);
 }
 const candidates=[...origins,...queue.map(i=>grid[i])].filter(p=>smartSlotClear(s,id,p,leaves))
  .map(p=>({p,distance:d(p,center),seen:visible(p)}))
  .sort((a,b)=>a.seen-b.seen||a.distance-b.distance);
 const result:Pt[]=[];
 for(const {p} of candidates){
  if(result.some(q=>d(p,q)<SPACING))continue;
  result.push({...p});
  if(result.length===count)return result;
 }
 return []; // caller preserves the authored fallback rather than dropping actors
}
