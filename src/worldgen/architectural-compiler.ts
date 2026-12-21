/** Compiles a building-specific architectural program into one physical
 * authoritative site: contiguous floor rectangles, perimeter/partition wall
 * segments, room-appropriate single-door apertures, and purposeful connected circulation.
 * One purpose can occupy an L-shaped union of several rectangular cells.
 */
import {refineIndustrialProgram,industrialContactPreference} from './industrial-program.ts';
import {refinePublicProgram,publicContactPreference} from './public-program.ts';
import {refineResidentialProgram} from './residential-program.ts';
import {repairFunctionalProgram} from './functional-program.ts';
import {permitsMixedUseSeam} from './spatial-design.ts';
import {architecturalBlueprint,type Blueprint} from './architectural-program.ts';
import {sizedBlueprint} from './size-blueprints.ts';
import {apartmentUnitBlueprint} from './apartment-units.ts';
import {ensureFacilityProgram} from './facility-programs.ts';
import {specializeBlueprint} from './subtype-blueprints.ts';
import {fitSpatialProgram} from './spatial-program-fit.ts';
import {synthesizeFootprint} from './footprint-synthesis.ts';
import {synthesizeOuterWing} from './outer-wing-synthesis.ts';
import {roomSideContacts,staggerRoomPartition} from './independent-partitions.ts';
import {compoundRoomCells} from './compound-room-geometry.ts';
import {evolveConstruction} from './construction-history.ts';
import {circulationBlueprint,circulationHubRole} from './circulation-blueprints.ts';
import {fitFunctionalBaySizes} from './functional-bay-sizing.ts';
import {relationshipScore,allowSecondaryConnection} from './room-relationships.ts';
import {chooseCirculationTree} from './privacy-aware-circulation.ts';
import {choosePublicFrontage} from './public-frontage.ts';
import {circulationFor,circulationScore,loopChance,type CirculationStyle} from './circulation-grammar.ts';
import {type Site,type Room,type BuildingArchetype,type SiteScale} from '../breach-site.ts';
import {seeded} from './seeded-rng.ts';
import {type Pt,type Door,type Segment} from '../breach-core.ts';
import {ordinaryDoorOpeningWidth} from '../breach-door-proportions.ts';
import {primaryEntranceSpan} from './primary-entrance.ts';
import {chooseMissionObjective} from './mission-objective-placement.ts';
import {chooseTopologyAwareObjective} from './objective-entry-topology.ts';
import type {PropertyPlanV1} from './property-plan.ts';
import type {OperationKind} from '../breach-operations.ts';
type Cell={col:number;row:number;role:string;room:Room};
type Edge={a:number;b:number;wall:Segment;length:number;
  orientation:'horizontal'|'vertical';score:number;free:boolean;selected:boolean};
const openRoles=new Set(['living','kitchen','dining','sales','stockroom','loading',
 'storage','waiting','reception','lobby','hallway','aisle','cubicles','bay',
 'equipment']);
const protectedRoles=new Set(['exam','treatment','bathroom','bedroom','guest','restroom']);
const center=(r:Room):Pt=>({x:r.x+r.w/2,y:r.y+r.h/2});
const span=(w:Segment)=>Math.hypot(w.a.x-w.b.x,w.a.y-w.b.y);
const side=(x:number,y:number,xx:number,yy:number):Segment=>
 ({a:{x,y},b:{x:xx,y:yy}});
const key=(row:number,col:number)=>row+':'+col;
const straight=(a:Cell,b:Cell)=>{
 if(a.room.unitId!==b.room.unitId)return false;
 if(a.role===b.role&&openRoles.has(a.role))return true;
 return a.room.kind==='hall'&&b.room.kind==='hall';
};
const forbiddenUnitConnection=(a:Cell,b:Cell)=>{
 const u=a.room.unitId,v=b.room.unitId;
 if(u&&v&&u!==v)return true;
 if(u===v)return false;
 const privateRoom=u?a:b;
 return privateRoom.role!=='living';
};
const weight=(a:Cell,b:Cell,rng:()=>number,style:CirculationStyle,kind:BuildingArchetype)=>{
 if(straight(a,b))return -120;
 const semantic=circulationScore(style,
  {role:a.role,hall:a.room.kind==='hall'},
  {role:b.role,hall:b.room.kind==='hall'});
 const sensitive=protectedRoles.has(a.role)&&protectedRoles.has(b.role)?38:0;
 return semantic+sensitive+relationshipScore(kind,a.role,b.role)+rng()*6;
};
function cut(wall:Segment,id:string,walls:Segment[],doors:Door[],fraction=.5){
 const length=span(wall);
 const half=ordinaryDoorOpeningWidth(id)/2;
 // Leave meaningful wall stubs beyond the jambs, not barely attached trim.
 if(length<Math.max(55,2*half+16)){walls.push(wall);return;}
 const vx=(wall.b.x-wall.a.x)/length,vy=(wall.b.y-wall.a.y)/length;
 // Preserve the original doorway *center placement* even though the panel is
 // now narrower. Moving the center changed room/frontage relationships.
 const margin=24/length+.08;
 const t=Math.max(margin,Math.min(1-margin,fraction));
 const middle={x:wall.a.x+vx*length*t,y:wall.a.y+vy*length*t};
 const a={x:middle.x-vx*half,y:middle.y-vy*half};
 const b={x:middle.x+vx*half,y:middle.y+vy*half};
 if(span({a:wall.a,b:a})>.05)walls.push({a:wall.a,b:a});
 if(span({a:b,b:wall.b})>.05)walls.push({a:b,b:wall.b});
 doors.push({id,a,b,open:false,openedAt:-1});
}
/** A genuinely wide passage with two independent, operable 48-unit leaves. */
function cutPaired(wall:Segment,id:string,walls:Segment[],doors:Door[],fraction=.5):boolean{
 const length=span(wall),half=48;
 if(length<2*half+50)return false;
 const ux=(wall.b.x-wall.a.x)/length,uy=(wall.b.y-wall.a.y)/length;
 const margin=(half+25)/length;
 const t=Math.max(margin,Math.min(1-margin,fraction));
 const mid={x:wall.a.x+ux*length*t,y:wall.a.y+uy*length*t};
 const a={x:mid.x-ux*half,y:mid.y-uy*half};
 const b={x:mid.x+ux*half,y:mid.y+uy*half};
 walls.push({a:wall.a,b:a},{a:b,b:wall.b});
 const left=id==='FRONT'?id:id+'-L',right=id+'-R';
 doors.push({id:left,a,b:mid,kind:'hinged',hinge:'a',swing:-1,
   pairedWith:right,open:false,openedAt:-1});
 doors.push({id:right,a:mid,b,kind:'hinged',hinge:'b',swing:1,
   pairedWith:left,open:false,openedAt:-1});
 return true;
}
export function compileArchitecturalSite(kind:BuildingArchetype,seed:number,
 scale:SiteScale='medium',subtype='',mission?:OperationKind,
 expandedDoorFamilies=scale==='large',architecturalDiversity=true,spatialDesign=false,functionalProgram=false,architecturalTransitions=false,circulationDesign=false,residentialDesign=false,publicDesign=false,industrialDesign=false,wholeZoneFurnishing=false,specializedInstallations=false,propertyPlan?:PropertyPlanV1):Site{
 const baseline=architecturalBlueprint(kind,seed,propertyPlan);
 // Preserve a small motel courtyard when its four guest units can still
 // meet their minimum footprint; the ordinary retry owns impossible fits.
 const compactCourt=scale==='small'&&propertyPlan==='two-wing-court';
 const compactHall=scale==='small'&&propertyPlan==='domestic-hall';
 const compactPlan=(plan:Blueprint,width:number,depth:number)=>({...plan,
   family:plan.family+' / compact',
   widths:plan.widths.map(w=>Math.max(w<90?62:104,Math.round(w*width))),
   depths:plan.depths.map(d=>Math.max(d<90?64:102,Math.round(d*depth)))});
 const selected:Blueprint=compactCourt?compactPlan(baseline,.9,.87):
   compactHall?compactPlan(baseline,.79,.81):kind==='apartment'?apartmentUnitBlueprint(seed,scale,architecturalDiversity):
   scale==='small'||scale==='large'?sizedBlueprint(kind,seed,scale,baseline,architecturalDiversity):baseline;
 // AD4 uses purpose-authored physical circulation as a separate seed cohort.
 // Keep its hall/hub structure intact instead of optimizing it back into a
 // generic room arrangement. Legacy, small and large sizes remain unchanged.
 const plannedHub=propertyPlan==='living-hub'?circulationBlueprint(kind,seed,'hub'):null;
 const circulationPlan=plannedHub?(scale==='small'?compactPlan(plannedHub,.79,.81):plannedHub):
   !propertyPlan&&architecturalDiversity&&(scale==='medium'||scale==='expanded')&&(seed>>>0)%5===3?
   circulationBlueprint(kind,seed):null;
 const program=ensureFacilityProgram(specializeBlueprint(circulationPlan??selected,subtype,seed),scale);
 const functional=circulationPlan?program:fitSpatialProgram(program);
 // Only a subset of deterministic seeds exercise module relocation until
 // unit-aware topology and broad mobile benchmarks are completed.
 // AD1: bounded outer-wing trials on medium/legacy maps. Leave compact
 // small and large authored programs untouched until their separate audit.
 const setback=!propertyPlan&&!circulationPlan&&seed%3===0?synthesizeFootprint(functional,seed):functional;
 const massing=!propertyPlan&&architecturalDiversity&&scale!=='small'&&scale!=='large'&&(seed>>>0)%5===2?
   synthesizeOuterWing(setback,seed):setback;
 // AD6: a separate medium/expanded cohort evolves its existing building
 // instead of replacing the core program. Compact and large scale budgets
 // remain governed by their dedicated authored plans.
 const authored=!propertyPlan&&architecturalDiversity&&(scale==='medium'||scale==='expanded')&&(seed>>>0)%5===0?
   evolveConstruction(massing,seed):massing;
 // Compact buildings use the identical architectural grammar, with smaller
 // habitable rooms while preserving the minimum operator aperture clearance.
 const fitted=functionalProgram?repairFunctionalProgram(authored,subtype,scale):authored;
 const coherent=residentialDesign?refineResidentialProgram(fitted,scale):publicDesign?refinePublicProgram(fitted,scale):industrialDesign?refineIndustrialProgram(fitted,scale):fitted;
 const basePlan:Blueprint=scale!=='standard'?coherent:{
  ...coherent,
  family:coherent.family+' / compact',
  widths:coherent.widths.map((w,col)=>Math.round(Math.max(
   coherent.cells.some(row=>row[col]==='hallway')?62:96,w*.79))),
  depths:coherent.depths.map((h,row)=>Math.round(Math.max(
   coherent.cells[row].every(role=>role==='hallway'||role===null)?63:86,h*.81)))
 };
 // Guest units must reserve enough physical area for a real private wet room.
 // Never scale a compact motel into a bed-only cube without a bathroom.
 const twoWing=propertyPlan==='two-wing-court';
 const guestMinWidth=twoWing?(compactCourt?150:176):publicDesign?150:112;
 const guestMinDepth=twoWing?(compactCourt?185:238):publicDesign?225:145;
 const b:Blueprint=fitFunctionalBaySizes(kind==='motel'?{
  ...basePlan,
  widths:basePlan.widths.map((w,col)=>basePlan.cells.some(row=>row[col]==='guest')?
    Math.max(guestMinWidth,w):twoWing&&col!==2?78:w),
  depths:basePlan.depths.map((d,row)=>basePlan.cells[row].some(role=>role==='guest')?
    Math.max(guestMinDepth,d):d)
 }:basePlan);
 const rng=seeded(seed^0x2a33bedd);
 const frontage=choosePublicFrontage(b,seed);
 const openRetailCheckout=kind==='retail'&&
   (subtype==='convenience-store'||(seed>>>0)%4===1);
 const hubRole=circulationHubRole(b);
 const circulationStyle=propertyPlan==='two-wing-court'?'loop':propertyPlan==='guest-gallery'?'gallery':circulationPlan?(hubRole?'enfilade':'spine'):circulationFor(kind,seed);
 const xs=[80],ys=[92];
 for(const w of b.widths)xs.push(xs[xs.length-1]+w);
 for(const h of b.depths)ys.push(ys[ys.length-1]+h);
 const cells:Cell[]=[],lookup=new Map<string,number>();
 for(let row=0;row<b.cells.length;row++)for(let col=0;col<b.widths.length;col++){
  const role=b.cells[row][col];if(!role)continue;
  const id='R'+(cells.length+1);
  const room:Room={id,unitId:b.unitIds?.[row]?.[col]??undefined,
   zoneId:openRoles.has(role)?'ZONE-'+role:id,
   x:xs[col],y:ys[row],w:b.widths[col],h:b.depths[row],
   purpose:role,kind:role==='hallway'?'hall':'room',
   tone:(role.length+(role.charCodeAt(0)||0))%4};
  lookup.set(key(row,col),cells.length);
  cells.push({row,col,role,room});
 }
 // AD2 is intentionally orthogonal and bounded: no ownership changes,
 // no exterior shape edits, and no new geometry path for unaffected seeds.
 const staggered=!propertyPlan&&architecturalDiversity&&kind!=='apartment'&&kind!=='motel'&&scale!=='small'&&scale!=='large'&&
   (seed>>>0)%5===4?staggerRoomPartition(cells,frontage,seed):null;
 if(staggered)cells.forEach((c,i)=>{c.room=staggered[i];});
 // AD3 uses the same exact contact compiler. New pieces have no authored
 // grid coordinates, and are never eligible to become the main entrance.
 const compound=!propertyPlan&&architecturalDiversity&&kind!=='apartment'&&kind!=='motel'&&scale!=='small'&&scale!=='large'&&
   (seed>>>0)%5===1?compoundRoomCells(cells,frontage,seed):null;
 if(compound)cells.splice(0,cells.length,...compound);
 const physicalRooms=staggered||compound?cells.map(c=>c.room):null;
 const family=b.family+(staggered?' / staggered partitions':'')+
   (compound?' / compound alcove':'');
 const internal:Edge[]=[],walls:Segment[]=[],doors:Door[]=[];
 const point=(x:number,y:number):Pt=>({x,y});
 const addEdge=(a:number,i:number,wall:Segment,orientation:Edge['orientation'])=>{
  const c=cells[a],neighbor=cells[i];
  // Cashier counter and sales floor form one public retail space, not a
  // separate room that shoppers must open a door to enter.
  const salesCashier=openRetailCheckout&&
    [c.role,neighbor.role].sort().join('|')==='checkout|sales';
  internal.push({a,b:i,wall,length:span(wall),orientation,
   score:weight(c,neighbor,rng,circulationStyle,kind)+(publicDesign?publicContactPreference(kind,c.role,neighbor.role):industrialDesign?industrialContactPreference(kind,c.role,neighbor.role):0)-
    (hubRole&&c.role!==neighbor.role&&(c.role===hubRole||neighbor.role===hubRole)?32:0),
   free:straight(c,neighbor)||salesCashier||
    (spatialDesign&&architecturalDiversity&&permitsMixedUseSeam(kind,c.room,neighbor.room,span(wall),seed)),selected:false});
 };
 const adj=(c:Cell,row:number,col:number,wall:Segment,orientation:Edge['orientation'])=>{
  const i=lookup.get(key(row,col));if(i===undefined)return false;
  addEdge(lookup.get(key(c.row,c.col))!,i,wall,orientation);return true;
 };
 let frontFound=false;
 const emitFront=(c:Cell,south:Segment)=>{
  if(c.col===frontage.col&&c.row===frontage.row){
   const publicPair=expandedDoorFamilies&&['retail','restaurant','office','clinic','motel'].includes(kind)&&
      seed%3!==1;
   if(!(publicPair&&cutPaired(south,'FRONT',walls,doors,frontage.fraction)))
    cut(south,'FRONT',walls,doors,frontage.fraction);
   frontFound=true;
  }else walls.push(south);
 };
 if(physicalRooms){
  // Each occupied interface is emitted once (east/south); north/west
  // emit only exterior spans. Partial overlaps end at real T-junctions.
  for(let i=0;i<cells.length;i++){
   const c=cells[i],r=c.room;
   for(const direction of ['north','west','east','south'] as const){
    const horizontal=direction==='north'||direction==='south';
    const positive=direction==='east'||direction==='south';
    const coord=horizontal?r.y+(positive?r.h:0):r.x+(positive?r.w:0);
    for(const contact of roomSideContacts(physicalRooms,i,direction)){
     const wall=horizontal?side(contact.lo,coord,contact.hi,coord):
      side(coord,contact.lo,coord,contact.hi);
     if(contact.neighbor!==undefined){
      if(positive)addEdge(i,contact.neighbor,wall,horizontal?'horizontal':'vertical');
     }else if(direction==='south')emitFront(c,wall);
     else walls.push(wall);
    }
   }
  }
 }else for(const c of cells){
  const x=xs[c.col],xx=xs[c.col+1],y=ys[c.row],yy=ys[c.row+1];
  if(!lookup.has(key(c.row-1,c.col)))walls.push(side(x,y,xx,y));
  if(!lookup.has(key(c.row,c.col-1)))walls.push(side(x,y,x,yy));
  const east=side(xx,y,xx,yy);
  if(!adj(c,c.row,c.col+1,east,'vertical'))walls.push(east);
  const south=side(x,yy,xx,yy);
  if(!adj(c,c.row+1,c.col,south,'horizontal'))emitFront(c,south);
 }
 if(!frontFound)throw Error('Blueprint front does not touch perimeter');
 const parent=cells.map((_,i)=>i);
 const root=(i:number):number=>{while(parent[i]!==i)i=parent[i];return i;};
 const union=(a:number,b:number)=>{const pa=root(a),pb=root(b);if(pa===pb)return false;
  parent[pb]=pa;return true;};
 // Strongly prefer hall/service access to making a sensitive room a corridor.
 const circulation=chooseCirculationTree(cells.map(c=>c.role),
  internal.map(edge=>({a:edge.a,b:edge.b,score:edge.score,free:edge.free,
   // A continuous open room/hall edge needs no 48-unit hinged opening;
   // only actual cuts require the 68-unit wall-length allowance.
   eligible:(edge.free||edge.length>=68)&&
     !forbiddenUnitConnection(cells[edge.a],cells[edge.b])&&
     !(publicDesign&&kind==='motel'&&cells[edge.a].role==='guest'&&cells[edge.b].role==='guest')})),circulationDesign);
 internal.forEach((edge,index)=>{
  if(circulation.has(index)){edge.selected=true;union(edge.a,edge.b);}
 });
 // A functional zone is a *connected* cluster of matching room rectangles.
 // Two garage bays divided by a service aisle are not one giant shared bay.
 const zoneParent=cells.map((_,i)=>i);
 const zoneRoot=(i:number):number=>{
  while(zoneParent[i]!==i)i=zoneParent[i];
  return i;
 };
 for(const edge of internal)if(edge.free&&cells[edge.a].role===cells[edge.b].role)
  zoneParent[zoneRoot(edge.b)]=zoneRoot(edge.a);
 for(let i=0;i<cells.length;i++)cells[i].room.zoneId=
  openRoles.has(cells[i].role)?
   'ZONE-'+cells[i].role+'-'+zoneRoot(i):cells[i].room.id;
 // In rare fragmented grammars, retain the legacy fallback instead of
 // manufacturing a disconnected room with no physical traversal.
 if(new Set(cells.map((_,i)=>root(i))).size!==1)
   throw Error('Blueprint circulation disconnected');
 let id=1,pairedPassage=false;
 const pairedRoles:Partial<Record<BuildingArchetype,readonly string[]>>={
  office:['hallway|lobby','hallway|meeting','lobby|reception'],
  clinic:['hallway|reception','hallway|waiting','reception|waiting'],
  retail:['checkout|sales','sales|stockroom','sales|service'],
   restaurant:['dining|reception','dining|service'],
   house:['dining|living'],townhouse:['dining|living'],
   warehouse:['aisle|loading','loading|packing','loading|storage','packing|storage'],
   garage:['bay|workshop','bay|parts','bay|waiting'],
   utility:['control|service','equipment|service','maintenance|service'],
   motel:['hallway|lobby','lobby|reception']
 };
 for(const edge of internal){
  if(edge.free)continue;
  const a=cells[edge.a],b=cells[edge.b];
  const optionalLoop=!edge.selected&&edge.length>=86&&
    !forbiddenUnitConnection(a,b)&&
    !(publicDesign&&kind==='motel'&&a.role==='guest'&&b.role==='guest')&&
    allowSecondaryConnection(kind,a.role,b.role)&&
    rng()<loopChance(circulationStyle,a,b);
  if(edge.selected||optionalLoop){
   const pair=[a.role,b.role].sort().join('|');
   const legacyPairs=['office','clinic','restaurant'].includes(kind)||
     kind==='retail'&&pair==='checkout|sales';
   const double=(expandedDoorFamilies||seed%3!==1)&&!pairedPassage&&edge.selected&&
     edge.length>=146&&(pairedRoles[kind]??[]).includes(pair)&&
     (expandedDoorFamilies||legacyPairs);
   if(double&&cutPaired(edge.wall,'INTER-DOUBLE',walls,doors))
     pairedPassage=true;
   else cut(edge.wall,'D'+id++,walls,doors);
  }else walls.push(edge.wall);
 }
 const actualFront=primaryEntranceSpan(doors)!;
 const frontX=(actualFront.a.x+actualFront.b.x)/2;
 const frontY=(actualFront.a.y+actualFront.b.y)/2;
 const entrance=point(frontX,frontY+53);
 const spawn=[point(frontX-18,frontY+45),point(frontX+18,frontY+45),
  point(frontX-18,frontY+74),point(frontX+18,frontY+74)];
 const habitable=cells.filter(c=>c.room.kind==='room');
 // Legacy selection always chose the northernmost non-public room. Seeded,
 // mission-specific scoring creates different approaches and routes without
 // manufacturing impossible geometry or late-arriving objective markers.
 const operation=mission??
   (['clear','intel','rescue','hold','capture'] as const)[(seed>>>0)%5];
 const selectedObjective=chooseMissionObjective(
   habitable.map(c=>c.room),entrance,seed,operation);
 if(!selectedObjective)throw Error('No habitable objective room');
 const target=habitable.find(c=>c.room.id===selectedObjective.roomId)!;
 const objective=center(target.room);
 const candidates=habitable.filter(c=>c!==target&&
   Math.hypot(center(c.room).x-entrance.x,center(c.room).y-entrance.y)>100);
 const enemies:Pt[]=[];
 for(const c of candidates.slice().sort((a,b)=>a.room.id.localeCompare(b.room.id))
   .sort(()=>0)){ // stable authored order, not a random shuffle
  const p=center(c.room);
  if(Math.hypot(p.x-objective.x,p.y-objective.y)>40&&
    enemies.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>40))enemies.push(p);
  if(enemies.length>=Math.min(6,Math.max(3,Math.floor(habitable.length/2))))break;
 }
 if(enemies.length<2)for(const c of habitable){
  const p=center(c.room);
  if(enemies.length>=2)break;
  if(Math.hypot(p.x-objective.x,p.y-objective.y)>40&&
    !enemies.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<40))enemies.push(p);
 }
 // A secondary legitimate way in changes tactical circulation and reflects
 // real rear kitchens, service bays, clinic staff doors and loading operations.
 // Only split a truly exterior wall, never a partition between occupied rooms.
 const accessRoles:Partial<Record<BuildingArchetype,readonly string[]>>={
  house:['mudroom','kitchen','dining'],townhouse:['mudroom','kitchen','dining'],
  apartment:['utility'],retail:['stockroom','service'],
  office:['storage','break'],garage:['bay','workshop'],
  warehouse:['loading','service'],restaurant:['kitchen','service'],
  motel:['laundry','maintenance'],utility:['equipment','service'],
  clinic:['staff','supply']
 };
 const preferred=accessRoles[kind]??[];
 const front=primaryEntranceSpan(doors)!;
 const frontMid={x:(front.a.x+front.b.x)/2,y:(front.a.y+front.b.y)/2};
 const interior=(p:Pt)=>cells.find(c=>p.x>c.room.x+1&&
   p.x<c.room.x+c.room.w-1&&p.y>c.room.y+1&&
   p.y<c.room.y+c.room.h-1);
 const choices=walls.map((wall,index)=>{
  const length=span(wall);
  const mid={x:(wall.a.x+wall.b.x)/2,y:(wall.a.y+wall.b.y)/2};
  const dx=(wall.b.x-wall.a.x)/length,dy=(wall.b.y-wall.a.y)/length;
  const left=interior({x:mid.x-dy*16,y:mid.y+dx*16});
  const right=interior({x:mid.x+dy*16,y:mid.y-dx*16});
  const room=left&&!right?left:right&&!left?right:null;
  const weight=preferred.indexOf(room?.role??'');
  return {index,wall,length,mid,weight};
 }).filter(c=>c.weight>=0&&c.length>=105&&
  Math.hypot(c.mid.x-frontMid.x,c.mid.y-frontMid.y)>104)
  .sort((a,b)=>a.weight-b.weight||
    Math.hypot(b.mid.x-frontMid.x,b.mid.y-frontMid.y)-
    Math.hypot(a.mid.x-frontMid.x,a.mid.y-frontMid.y));
 if(choices.length){
  const candidate=choices[0];
  walls.splice(candidate.index,1);
  cut(candidate.wall,'SERVICE',walls,doors);
 }
 // Service bay, shipping frontage and shopfronts can have a truly wide
 // clear opening. Cut authoritative perimeter walls; this is a *permanently
 // open portal*, not a cosmetic or pretend-operable garage shutter.
 const openingRoles:Partial<Record<BuildingArchetype,readonly string[]>>={
  garage:['bay','workshop','waiting'],
  warehouse:['loading','storage','packing'],
  retail:['sales','checkout'],restaurant:['dining','reception'],
  utility:['service','equipment','control']
 };
 const openPreferred=openingRoles[kind]??[];
 const portalCandidates=walls.map((wall,index)=>{
  const length=span(wall);
  const industrial=['garage','warehouse','utility'].includes(kind);
  if(length<(industrial?135:142))return null;
  const p={x:(wall.a.x+wall.b.x)/2,y:(wall.a.y+wall.b.y)/2};
  const vx=(wall.b.x-wall.a.x)/length,vy=(wall.b.y-wall.a.y)/length;
  const left=interior({x:p.x-vy*17,y:p.y+vx*17});
  const right=interior({x:p.x+vy*17,y:p.y-vx*17});
  // A new industrial shipping or vehicle threshold must connect the work
  // area to exterior space; never turn an arbitrary internal wall into a dock.
  if(industrialDesign&&!!left===!!right)return null;
  const inward=left??right;
  const roleIndex=openPreferred.indexOf(inward?.role??'');
  if(roleIndex<0||Math.hypot(p.x-frontMid.x,p.y-frontMid.y)<
    (['garage','warehouse','utility'].includes(kind)?76:78))return null;
  return {wall,index,length,roleIndex,p};
 }).filter((v):v is NonNullable<typeof v>=>v!==null)
   .sort((a,b)=>a.roleIndex-b.roleIndex||b.length-a.length);
 const openings:NonNullable<Site['openings']>=[];
 if(portalCandidates.length){
  const {index,wall,length}=portalCandidates[0];
  const extent=Math.min(112,length-46);
  const ux=(wall.b.x-wall.a.x)/length,uy=(wall.b.y-wall.a.y)/length;
  const mid={x:(wall.a.x+wall.b.x)/2,y:(wall.a.y+wall.b.y)/2};
  const a={x:mid.x-ux*extent/2,y:mid.y-uy*extent/2};
  const b={x:mid.x+ux*extent/2,y:mid.y+uy*extent/2};
  walls.splice(index,1,{a:wall.a,b:a},{a:b,b:wall.b});
  if(['garage','warehouse','utility'].includes(kind))
    doors.push({id:'SHUTTER',a,b,kind:'shutter',open:false,openedAt:-1,
      resistance:2.4,latchIntegrity:5,frameIntegrity:8});
  else if(['retail','restaurant'].includes(kind)&&seed%2===0){
    // A single 96-unit threshold with two independently hinged 48-unit
    // leaves. The center is never occupied by a structural wall segment.
    const middle={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    const lhs={x:middle.x-ux*48,y:middle.y-uy*48};
    const rhs={x:middle.x+ux*48,y:middle.y+uy*48};
    walls.splice(index,2,{a:wall.a,b:lhs},{a:rhs,b:wall.b});
    doors.push({id:'DOUBLE-L',a:lhs,b:middle,kind:'hinged',
      hinge:'a',swing:-1,pairedWith:'DOUBLE-R',open:false,openedAt:-1});
    doors.push({id:'DOUBLE-R',a:middle,b:rhs,kind:'hinged',
      hinge:'b',swing:1,pairedWith:'DOUBLE-L',open:false,openedAt:-1});
  }else openings.push({id:'OPEN-SERVICE',a,b,kind:'wide'});
 }
 // Doors into enclosed or partly enclosed courts create an actual
 // circulation alternative. A courtyard is not merely a painted floor void.
 const courtAccess:string[]=['hallway','lobby','reception','aisle','guest',
   'living','dining','sales','service','maintenance','loading'];
 const courtWalls:{index:number;wall:Segment;rank:number}[]=[];
 for(let row=0;row<b.cells.length;row++)for(let col=0;col<b.widths.length;col++){
  if(b.cells[row][col]!==null)continue;
  const x=xs[col],xx=xs[col+1],y=ys[row],yy=ys[row+1];
  const sides=[
   {r:row-1,c:col,axis:'y',coord:y,lo:x,hi:xx},
   {r:row+1,c:col,axis:'y',coord:yy,lo:x,hi:xx},
   {r:row,c:col-1,axis:'x',coord:x,lo:y,hi:yy},
   {r:row,c:col+1,axis:'x',coord:xx,lo:y,hi:yy}
  ];
  for(const side of sides){
   const cell=lookup.get(key(side.r,side.c));
   if(cell===undefined)continue;
   const rank=courtAccess.indexOf(cells[cell].role);
   if(rank<0)continue;
   for(let index=0;index<walls.length;index++){
    const wall=walls[index],mid={x:(wall.a.x+wall.b.x)/2,
      y:(wall.a.y+wall.b.y)/2};
    const onEdge=side.axis==='x'?
      Math.abs(wall.a.x-side.coord)<.01&&
      Math.abs(wall.b.x-side.coord)<.01&&
      mid.y>side.lo+28&&mid.y<side.hi-28:
      Math.abs(wall.a.y-side.coord)<.01&&
      Math.abs(wall.b.y-side.coord)<.01&&
      mid.x>side.lo+28&&mid.x<side.hi-28;
    if(onEdge&&span(wall)>=94&&!courtWalls.some(c=>c.index===index))
      courtWalls.push({index,wall,rank});
   }
  }
 }
 courtWalls.sort((a,b)=>a.rank-b.rank||b.index-a.index);
 let courtDoors=0;
 for(const candidate of courtWalls){
  if(courtDoors>=2)break;
  const index=walls.indexOf(candidate.wall);
  if(index<0)continue;
  walls.splice(index,1);
  const id='COURT-'+(++courtDoors);
  const patio=expandedDoorFamilies&&['house','townhouse','restaurant','motel'].includes(kind);
  if(!(patio&&seed%3!==1&&cutPaired(candidate.wall,id,walls,doors)))
    cut(candidate.wall,id,walls,doors);
 }
 const apartmentUnits=new Map<string,string[]>();
 if(kind==='apartment')for(const c of cells){
  const unitId=c.room.unitId;if(!unitId)continue;
  apartmentUnits.set(unitId,[...(apartmentUnits.get(unitId)??[]),c.room.id]);
 }
 const units:NonNullable<Site['units']>=[...apartmentUnits].map(([id,roomIds])=>
  ({id,kind:'apartment',roomIds}));
 const west=xs[0],east=xs[xs.length-1],north=ys[0],south=ys[ys.length-1];
 return {seed,name:family.toUpperCase(),archetype:kind,scale,
   ...(spatialDesign?{spatialDesign:1 as const}:{}),
   ...(functionalProgram?{functionalProgram:1 as const}:{}),
   ...(architecturalTransitions?{architecturalTransitions:1 as const}:{}),
   ...(circulationDesign?{circulationDesign:1 as const}:{}),
   ...(residentialDesign?{residentialDesign:1 as const}:{}),
   ...(publicDesign?{publicDesign:1 as const}:{}),
   ...(industrialDesign?{industrialDesign:1 as const}:{}),
   ...(wholeZoneFurnishing?{wholeZoneFurnishing:1 as const}:{}),
   ...(specializedInstallations?{specializedInstallations:1 as const}:{}),
   ...(expandedDoorFamilies?{expandedDoorFamilies:true as const}:{}),
   planFamily:family,programLocked:true,circulationStyle,
   rooms:cells.map(c=>c.room),walls,doors,openings,cover:[],units,
   entrance,spawn,enemies,
  objective:chooseTopologyAwareObjective(cells.map(c=>c.room),doors,
    openings,entrance,seed,operation,enemies,objective),
  extract:point(frontX,frontY+117),
   roomCount:habitable.length,layout:'corridor',
   bounds:{minX:Math.min(0,west-80),minY:Math.min(0,north-80),
    maxX:Math.max(['expanded','medium','large'].includes(scale)?720:640,east+84),
    maxY:Math.max(740,south+156)}};
}
