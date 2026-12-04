import type {Site,Room} from '../breach-site.ts';
import type {Obstacle,Pt,Segment} from '../breach-core.ts';
import {propDefinition} from './asset-catalog.ts';
import {roomBoundarySegments,roomFloorArea,roomContainsPoint,roomContainsRectangle} from './room-footprint.ts';
import {overlappingBoundary,boundaryLength} from './architectural-boundaries.ts';
import {installationItem,installationValidator,directions,inside,ownedInstallationFootprint,overlaps,installationAccessClear,itemRect} from './installation-geometry.ts';
import type {PrimaryComposition} from './residential-furnishing.ts';
type Turn=0|1|2|3;
type Valid=ReturnType<typeof installationValidator>;
type Zone={rooms:Room[];role:string;primary:PrimaryComposition[];companions:readonly (readonly string[])[]};
const turns=[0,1,2,3] as const;
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const turnToward=(a:Pt,b:Pt):Turn=>Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?b.x>a.x?1:3:b.y>a.y?0:2;
const wallGap=9,joinGap=5;
type Wall={span:Segment;turn:Turn;length:number};
function supportedWalls(site:Site,r:Room):Wall[]{
 const result:Wall[]=[];
 for(const edge of roomBoundarySegments(r))for(const wall of site.walls){
  const span=overlappingBoundary(edge,wall);if(!span)continue;
  const length=boundaryLength(span);if(length<35)continue;
  const horizontal=Math.abs(span.a.y-span.b.y)<.01,vertical=Math.abs(span.a.x-span.b.x)<.01;
  if(!horizontal&&!vertical)continue;
  const mid={x:(span.a.x+span.b.x)/2,y:(span.a.y+span.b.y)/2};
  const turn:Turn=horizontal?(roomContainsPoint(r,{x:mid.x,y:mid.y+12})?0:2):(roomContainsPoint(r,{x:mid.x+12,y:mid.y})?1:3);
  result.push({span,turn,length});
 }
 return result.sort((a,b)=>b.length-a.length||a.turn-b.turn||a.span.a.x-b.span.a.x||a.span.a.y-b.span.a.y).slice(0,8);
}
function wallRuns(wall:Wall,ids:readonly string[]):Obstacle[][]{
 const defs=ids.map(propDefinition);if(defs.some(a=>!a?.solid))return [];
 const width=defs.reduce((s,a)=>s+a!.width,0)+joinGap*(ids.length-1);
 if(width+2*wallGap>wall.length)return [];
 const f=directions[wall.turn],horizontal=wall.turn%2===0;
 const start=horizontal?Math.min(wall.span.a.x,wall.span.b.x):Math.min(wall.span.a.y,wall.span.b.y);
 const fixed=horizontal?wall.span.a.y:wall.span.a.x;
 return [0,.5,1].flatMap(frac=>[false,true].map(reverse=>{
  const list=reverse?[...ids].reverse():[...ids];let along=start+wallGap+(wall.length-width-2*wallGap)*frac;
  return list.map(id=>{
   const a=propDefinition(id)!,mid=along+a.width/2;along+=a.width+joinGap;
   const p=horizontal?{x:mid,y:fixed+f.y*(a.depth/2+wallGap)}:{x:fixed+f.x*(a.depth/2+wallGap),y:mid};
   return installationItem(id,p,wall.turn)!;
  });
 }));
}
function connectedGroup(items:readonly Obstacle[],gap=32):boolean{
 if(!items.length)return false;
 const seen=new Set<Obstacle>([items[0]]),queue=[items[0]];
 for(let i=0;i<queue.length;i++)for(const o of items){
  if(seen.has(o))continue;
  const a=queue[i],dx=Math.max(0,Math.abs(a.x-o.x)-(a.w+o.w)/2),dy=Math.max(0,Math.abs(a.y-o.y)-(a.h+o.h)/2);
  if(Math.hypot(dx,dy)>gap)continue;
  seen.add(o);queue.push(o);
 }
 return seen.size===items.length;
}
function complete(group:PrimaryComposition,items:readonly Obstacle[]):boolean{
 const consumed=new Set<Obstacle>();
 return group.recipe.slice(0,group.required).every(req=>{
  const item=items.find(o=>!consumed.has(o)&&req.includes(o.fixture??'')&&group.rooms.some(r=>inside(r,o)));
  if(!item)return false;consumed.add(item);return true;
 });
}
/** Complete groups are transactional: try a straight run, then a connected
 * return along a second real wall. Never commit a partial template ahead of
 * the ordinary required-first solver. */
export function planSpecializedEssentials(site:Site,zones:readonly Zone[],existing:readonly Obstacle[],valid:Valid):Obstacle[]{
 const out:Obstacle[]=[];
 for(const z of zones){
  if(!['kitchen','bathroom','restroom','half-bath'].includes(z.role))continue;
  for(const g of z.primary){
   const occupied=[...existing,...out];
   if(occupied.some(o=>g.rooms.some(r=>inside(r,o))&&g.recipe.slice(0,g.required).some(a=>a.includes(o.fixture??''))))continue;
   const sequences:string[][]=z.role==='kitchen'?(site.archetype==='restaurant'?
    [['fridge','prep-table','commercial-range','dish-station'],['fridge','dish-station','prep-table','commercial-range']]:
    [['fridge','counter','stove','sink'],['fridge','sink','counter','stove']]):
    z.role==='bathroom'?[['shower','toilet','sink'],['bathtub','toilet','sink']]:[['toilet','sink']];
   let chosen:Obstacle[]|undefined;
   for(const r of [...g.rooms].sort((a,b)=>roomFloorArea(b)-roomFloorArea(a))){
    const walls=supportedWalls(site,r);
    for(const ids of sequences){
     for(const w of walls){
      chosen=wallRuns(w,ids).find(items=>complete(g,items)&&connectedGroup(items)&&valid(g.rooms,occupied,items));if(chosen)break;
     }
     if(chosen)break;
     // Return runs must be perpendicular, with a shared endpoint at a real
     // corner; only the final footprints and faces decide suitability.
     for(const a of walls){
      if(chosen)break;
      for(const b of walls){
       if(a.turn%2===b.turn%2||![a.span.a,a.span.b].some(p=>[b.span.a,b.span.b].some(q=>distance(p,q)<1)))continue;
       for(let split=1;split<ids.length&&!chosen;split++){
        const left=wallRuns(a,ids.slice(0,split)).slice(0,6),right=wallRuns(b,ids.slice(split)).slice(0,6);
        for(const x of left){
         chosen=right.map(y=>[...x,...y]).find(items=>complete(g,items)&&connectedGroup(items)&&valid(g.rooms,occupied,items));if(chosen)break;
        }
       }
       if(chosen)break;
      }
     }
     if(chosen)break;
    }
    if(chosen)break;
   }
   if(chosen)out.push(...chosen);
  }
 }
 return out;
}
const sideOf=(o:Obstacle,t:Turn)=>t%2?o.w/2:o.h/2;
function adjacent(anchor:Obstacle,id:string,t:Turn,gap:number,shift=0,faceAnchor=false):Obstacle|null{
 const d=directions[t],side={x:-d.y,y:d.x},turn=faceAnchor?((t+2)%4) as Turn:anchor.orientation??0;
 const item=installationItem(id,anchor,turn);if(!item)return null;
 const offset=sideOf(anchor,t)+sideOf(item,t)+gap;
 return {...item,x:anchor.x+d.x*offset+side.x*shift,y:anchor.y+d.y*offset+side.y*shift};
}
const anchorsByRole:Record<string,readonly string[]>={dining:['dining-table'],meeting:['meeting-table'],break:['dining-table'],office:['desk'],cubicles:['desk'],study:['desk'],staff:['desk'],bedroom:['bed'],guest:['bed'],studio:['bed'],living:['sofa','armchair'],exam:['exam-bed'],treatment:['exam-bed'],bay:['vehicle-lift','workbench'],workshop:['workbench'],maintenance:['workbench'],packing:['packing-station','workbench'],equipment:['generator','tank'],control:['control-panel'],parts:['parts-counter'],storage:['rack','shelf'],stockroom:['rack','shelf'],sales:['gondola-shelf','display-rack','wall-shelf']};
const companionByRole:Record<string,readonly string[]>={dining:['chair'],meeting:['chair','office-chair'],break:['chair'],office:['office-chair'],cubicles:['office-chair'],study:['chair','office-chair'],staff:['office-chair','chair'],bedroom:['nightstand'],guest:['nightstand'],studio:['nightstand'],living:['coffee-table','tv-stand'],exam:['instrument-cart'],treatment:['instrument-cart'],bay:['tool-chest','tool-rack'],workshop:['tool-chest','tool-rack'],maintenance:['tool-rack','shelf'],packing:['box','storage-tote','cart'],equipment:['control-panel','cable-reel'],control:['desk'],parts:['parts-bin'],storage:['rack','shelf'],stockroom:['rack','shelf'],sales:['gondola-shelf','display-rack']};
const seatRoles=new Set(['dining','meeting','break','office','cubicles','study','staff']);
const bankRoles=new Set(['storage','stockroom','sales']);
export function installationRelated(role:string,anchor:Obstacle,o:Obstacle):boolean{
 if(!(companionByRole[role]??[]).includes(o.fixture??'')||anchor===o)return false;
 const d=distance(anchor,o),t=turnToward(o,anchor);
 if(seatRoles.has(role))return d<=Math.hypot(anchor.w,anchor.h)/2+Math.hypot(o.w,o.h)/2+24&&o.orientation===t;
 if(bankRoles.has(role)){
  const dx=Math.abs(anchor.x-o.x),dy=Math.abs(anchor.y-o.y);
  return (anchor.orientation??0)%2===(o.orientation??0)%2&&
   ((dx<2&&dy<= (anchor.h+o.h)/2+48)||(dy<2&&dx<=(anchor.w+o.w)/2+48));
 }
 if(role==='living'){
  const f=directions[anchor.orientation??0],dx=o.x-anchor.x,dy=o.y-anchor.y;
  return d<=110&&f.x*dx+f.y*dy>d*.6;
 }
 return d<=Math.hypot(anchor.w,anchor.h)/2+Math.hypot(o.w,o.h)/2+25;
}
export function planSpecializedCompanions(_site:Site,zones:readonly Zone[],existing:readonly Obstacle[],valid:Valid):Obstacle[]{
 const out:Obstacle[]=[];
 for(const z of zones){
  const role=z.role,anchors=(anchorsByRole[role]??[]),companions=companionByRole[role]??[];
  if(!anchors.length||!companions.length)continue;
  const local=()=>[...existing,...out].filter(o=>z.rooms.some(r=>inside(r,o)));
  const primary=local().filter(o=>anchors.includes(o.fixture??''));
  const used=new Set<Obstacle>();
  // Match the authored optional slots; no extra unbudgeted equipment.
  const slots=z.companions.filter(a=>a.some(id=>companions.includes(id))).map(a=>[...a.filter(id=>companions.includes(id))]);
  for(const req of slots){
   const match=local().find(o=>!used.has(o)&&req.includes(o.fixture??'')&&primary.some(a=>installationRelated(role,a,o)));
   if(match){used.add(match);continue;}
   const sorted=[...primary].sort((a,b)=>local().filter(o=>installationRelated(role,a,o)).length-local().filter(o=>installationRelated(role,b,o)).length);
   let chosen:Obstacle|undefined;
   for(const anchor of sorted){
    // An existing signature must not be duplicated just because it is
    // poorly positioned. Repeatable seating/banks are the exception.
    if(!seatRoles.has(role)&&!bankRoles.has(role)&&local().some(o=>req.includes(o.fixture??'')))continue;
    const front=anchor.orientation??0;
    const order:Turn[]=role==='living'?[front]:role==='bedroom'||role==='guest'||role==='studio'? [((front+1)%4) as Turn,((front+3)%4) as Turn]:seatRoles.has(role)&&!['dining','meeting','break'].includes(role)?[front,((front+2)%4) as Turn]:[...turns];
    for(const id of req){
     const gaps=bankRoles.has(role)?[40,46,5]:role==='living'?[22,32,42]:[5,10,18,26];
     for(const t of order)for(const gap of gaps){
      if(chosen)break;
      const o=adjacent(anchor,id,t,gap,0,seatRoles.has(role));
      if(!o||!installationRelated(role,anchor,o))continue;
      if(bankRoles.has(role)&&gap>=40){
       // A parallel bank must have an operator-sized unobstructed strip
       // between the two footprints, not just a visually parallel row.
       const p={x:(anchor.x+o.x)/2,y:(anchor.y+o.y)/2};
       const a={...p,w:t%2?18:Math.min(anchor.w,o.w),h:t%2?Math.min(anchor.h,o.h):18};
       if(!z.rooms.some(r=>inside(r,p))||[...existing,...out].some(q=>q!==anchor&&overlaps(q,a)))continue;
      }
      if(valid(z.rooms,[...existing,...out],[o],true))chosen=o;
     }
     if(chosen)break;
    }
    if(chosen)break;
   }
   if(chosen){out.push(chosen);used.add(chosen);}
  }
 }
 return out;
}
/** A selected seam-spanning table is still one canonical collision object.
 * Offer it only when an entire same-zone rectangle fits and primary solver
 * cannot already place a table locally; never reserve a door or seam lane. */
export function planSeamTables(site:Site,zones:readonly Zone[],existing:readonly Obstacle[],valid:Valid):Obstacle[]{
 const out:Obstacle[]=[];
 for(const z of zones){
  if(!['dining','meeting'].includes(z.role)||z.rooms.length<2)continue;
  const id=z.role==='dining'?'dining-table':'meeting-table';
  const occupied=[...existing,...out];
  if(occupied.some(o=>o.fixture===id&&z.rooms.some(r=>inside(r,o))))continue;
  for(const a of z.rooms){
   let found=false;
   for(const b of z.rooms){
    if(a===b)continue;
    for(const edge of roomBoundarySegments(a))for(const other of roomBoundarySegments(b)){
     const seam=overlappingBoundary(edge,other);if(!seam)continue;
     const dx=seam.b.x-seam.a.x,dy=seam.b.y-seam.a.y,n=Math.hypot(dx,dy);
     for(const frac of [.25,.75,.5]){
      if(found)break;
      const p={x:seam.a.x+dx*frac-dy/n*3,y:seam.a.y+dy*frac+dx/n*3};
      for(const turn of [0,1] as const){
       const o=installationItem(id,p,turn);if(!o||!ownedInstallationFootprint(site,z.rooms,o)||!valid(z.rooms,occupied,[o]))continue;
       out.push(o);found=true;break;
      }
     }
    }
    if(found)break;
   }
   if(found)break;
  }
 }
 return out;
}
export function inspectSpecializedInstallations(site:Site,zones:readonly Zone[]){
 return zones.filter(z=>z.role==='kitchen'||['bathroom','restroom','half-bath'].includes(z.role)||anchorsByRole[z.role]).map(z=>{
  const local=site.cover.filter(o=>z.rooms.some(r=>inside(r,o))),primary=local.filter(o=>(anchorsByRole[z.role]??[]).includes(o.fixture??''));
  const related=primary.filter(a=>local.some(o=>installationRelated(z.role,a,o))).length;
  const relevant=z.role==='kitchen'?['fridge','counter','stove','sink','prep-table','commercial-range','dish-station']:['toilet','sink','shower','bathtub'];
  const fixtures=local.filter(o=>relevant.includes(o.fixture??''));
  const supported=fixtures.filter(o=>z.rooms.some(r=>inside(r,o)&&supportedWalls(site,r).some(w=>{
   if(w.turn!==(o.orientation??0))return false;
   const f=directions[w.turn],rear={x:o.x-f.x*sideOf(o,w.turn),y:o.y-f.y*sideOf(o,w.turn)};
   const span=w.span,horizontal=w.turn%2===0,along=horizontal?'x':'y',cross=horizontal?'y':'x';
   return Math.abs(rear[cross]-span.a[cross])<=14&&rear[along]>=Math.min(span.a[along],span.b[along])&&rear[along]<=Math.max(span.a[along],span.b[along]);
  }))).length;
  const completePrimary=z.primary.every(g=>complete(g,local));
  const blockedAccess=local.filter(o=>{const r=z.rooms.find(r=>inside(r,o))!;return !installationAccessClear({...site,specializedInstallations:1},r,o,site.cover);}).length;
  const seamSpanning=local.filter(o=>!z.rooms.some(r=>roomContainsRectangle(r,itemRect(o)))&&ownedInstallationFootprint(site,z.rooms,o,0)).length;
  return {role:z.role,roomIds:z.rooms.map(r=>r.id),completePrimary,blockedAccess,seamSpanning,anchors:primary.length,related,fixtures:fixtures.length,wallSupported:supported,coordinatedWetOrKitchen:['kitchen','bathroom','restroom','half-bath'].includes(z.role)&&fixtures.length>=2&&completePrimary&&supported===fixtures.length&&connectedGroup(fixtures)};
 });
}
