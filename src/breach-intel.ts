import {copyInformation,emptyInformation,type InformationState} from './breach-information.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';
/** 140: Player intelligence is not the same as physical world truth.
 * Architecture may be prebriefed; cover and moving objects are only known
 * after observation. All modes share the same discovered state. */
import {WALLS,COVER,GRID,activeWorldBounds,pointToSegment,route,type Door,type Pt,
  type Segment,type Obstacle,someWallNearPoint,someCoverNearPoint} from './breach-core.ts';
import type {Site} from './breach-site.ts';
import {isFootstepObstacle} from './breach-traversal-surfaces.ts';
import {insideSiteFootprint,accessibleExteriorWall} from './breach-site-footprint.ts';
import {groundKnowledgeAt,groundFogLevel} from './breach-ground-knowledge.ts';
export type IntelMode='true-blind'|'exterior-known'|'floor-plan'|'full-view';
export type DoorToolObservation=Pick<Door,'open'|'openFraction'|'locked'|'jammed'|'wedged'|'latchBroken'|'lockSide'|'chargePrepared'|'glassShattered'>;
export type IntelState={
 mode:IntelMode;
 walls:Set<number>;doors:Set<string>;cover:Set<number>;
 rooms:Set<string>;doorMemory:Map<string,number>;
 /** Irreversible latch damage is remembered only when physically observed. */
 brokenDoorMemory?:Set<string>;
 /** Optional observed dynamic state; older frames remain valid. */
 doorToolMemory?:Map<string,DoorToolObservation>;
 information?:InformationState;
};
/** Each live intel snapshot reads only its owning world. Weak binding
 * stays out of serialized fog/replay schemas and permits old sessions to GC.
 */
const intelWorlds=new WeakMap<IntelState,SessionWorldGeometry>();
export function bindIntelWorld(intel:IntelState,world:SessionWorldGeometry):void{
 intelWorlds.set(intel,world);
}
export const intelWorldGeometry=(intel:IntelState)=>intelWorlds.get(intel);
const ownerWorld=(intel:IntelState,world?:SessionWorldGeometry)=>
 world??intelWorlds.get(intel);
export const INTEL_MODES:readonly IntelMode[]=[
 'true-blind','exterior-known','floor-plan','full-view'];
export function insideBuilding(site:Site|undefined,p:Pt):boolean{
 if(!site)return p.x>112&&p.x<590&&p.y>100&&p.y<532;
 return insideSiteFootprint(site,p);
}
export const exteriorAt=(site:Site|undefined,p:Pt)=>
 !insideBuilding(site,p);
export function exteriorWall(site:Site|undefined,wall:Segment){
 const m={x:(wall.a.x+wall.b.x)*.5,y:(wall.a.y+wall.b.y)*.5};
 const dx=wall.b.x-wall.a.x,dy=wall.b.y-wall.a.y;
 const length=Math.max(1,Math.hypot(dx,dy));
 const perp={x:-dy/length*10,y:dx/length*10};
 return insideBuilding(site,{x:m.x+perp.x,y:m.y+perp.y})!==
   insideBuilding(site,{x:m.x-perp.x,y:m.y-perp.y});
}
/** Initialization only needs a snapshot of walls and cover; Session world
 * registration and live-intel binding occur immediately after construction.
 */
export function initialIntel(mode:IntelMode,site:Site|undefined,
  doors:Door[],world?:Pick<SessionWorldGeometry,'walls'|'cover'>):IntelState{
 const bound=world;
 const walls=bound?.walls??WALLS,cover=bound?.cover??COVER;
 const intel:IntelState={mode,walls:new Set(),doors:new Set(),
   cover:new Set(),rooms:new Set(),doorMemory:new Map()};
 if(mode==='full-view'){
   walls.forEach((_,i)=>intel.walls.add(i));
   doors.forEach(d=>intel.doors.add(d.id));
   cover.forEach((_,i)=>intel.cover.add(i));
   site?.rooms.forEach(r=>intel.rooms.add(r.id));
 }else if(mode==='floor-plan'){
   walls.forEach((_,i)=>intel.walls.add(i));
   doors.forEach(d=>intel.doors.add(d.id));
   site?.rooms.forEach(r=>intel.rooms.add(r.id));
 }else if(mode==='exterior-known'){
   walls.forEach((w,i)=>{if(accessibleExteriorWall(site,w))intel.walls.add(i)});
   doors.forEach(d=>{
     if(accessibleExteriorWall(site,d))intel.doors.add(d.id);
   });
 }
 return intel;
}
/** Precomputed immutable sample order: no temporary numeric array per wall. */
const SEGMENT_SAMPLES=[.25,.5,.75] as const;
export function observeIntel(intel:IntelState,site:Site|undefined,
  doors:Door[],visible:(p:Pt)=>boolean,world?:SessionWorldGeometry,at?:number){
 const walls=world?.walls??WALLS,cover=world?.cover??COVER;
 const observesSegment=(seg:Segment)=>{
   const dx=seg.b.x-seg.a.x,dy=seg.b.y-seg.a.y;
   const n=Math.max(1,Math.hypot(dx,dy));
   // Fixed wall normal reused for all three identical exact sight probes.
   const nx=-dy/n*12,ny=dx/n*12;
   for(const t of SEGMENT_SAMPLES){
     const p={x:seg.a.x+dx*t,y:seg.a.y+dy*t};
     if(visible(p)||visible({x:p.x+nx,y:p.y+ny})||
       visible({x:p.x-nx,y:p.y-ny}))return true;
   }
   return false;
 };
 // Structural/fixture knowledge is monotonic. Once discovered, it cannot
 // improve by re-running 3-9 LOS rays every observation interval.
 walls.forEach((w,i)=>{
   if(!intel.walls.has(i)&&observesSegment(w))intel.walls.add(i);
 });
 doors.forEach(d=>{
   if(observesSegment(d)){
     rememberDoorObservation(intel,d,at);
   }
 });
 cover.forEach((o,i)=>{
   if(intel.cover.has(i))return;
   // Exposed sample points are outside the collidable/occluding box.
   const x=o.w/2+2.5,y=o.h/2+2.5;
   // Preserve the exact historical eight probe positions and
   // short-circuit order. Do not allocate an 8-point array and .some()
   // callback for every unknown fixture on every intel cadence.
   if(visible({x:o.x-x,y:o.y})||visible({x:o.x+x,y:o.y})||
      visible({x:o.x,y:o.y-y})||visible({x:o.x,y:o.y+y})||
      visible({x:o.x-x,y:o.y-y})||visible({x:o.x+x,y:o.y-y})||
      visible({x:o.x-x,y:o.y+y})||visible({x:o.x+x,y:o.y+y}))
     intel.cover.add(i);
 });
 site?.rooms.forEach(r=>{
   if(intel.rooms.has(r.id))return;
   if(visible({x:r.x+r.w/2,y:r.y+r.h/2})||
      visible({x:r.x+12,y:r.y+12}))intel.rooms.add(r.id);
 });
}
/** Direct physical contact reveals only the touched furniture, never remote cover. */
export function discoverContactCover(intel:IntelState,at:Pt,reach=12,
 world?:SessionWorldGeometry){
 const cover=ownerWorld(intel,world)?.cover??COVER;
 const found:number[]=[];
 cover.forEach((o,i)=>{
   const dx=Math.max(0,Math.abs(at.x-o.x)-o.w/2);
   const dy=Math.max(0,Math.abs(at.y-o.y)-o.h/2);
   if(Math.hypot(dx,dy)<=reach&&!intel.cover.has(i)){
     intel.cover.add(i);found.push(i);
   }
 });
 return found;
}
export const wallKnown=(intel:IntelState,i:number)=>intel.walls.has(i);
export const doorKnown=(intel:IntelState,id:string)=>intel.doors.has(id);
export function rememberDoorObservation(intel:IntelState,door:Door,at?:number){
 if(at!==undefined&&Number.isFinite(at)) (intel.information??=emptyInformation()).doorObservedAt[door.id]=Math.floor(at);
 intel.doors.add(door.id);
 intel.doorMemory.set(door.id,door.openFraction??(door.open?1:0));
 const memory=intel.doorToolMemory??=new Map();
 const next={glassShattered:door.glassShattered,open:door.open,openFraction:door.openFraction,locked:door.locked,jammed:door.jammed,wedged:door.wedged,latchBroken:door.latchBroken,lockSide:door.lockSide,chargePrepared:door.chargePrepared};
 memory.set(door.id,next);
 if(door.latchBroken)(intel.brokenDoorMemory??=new Set()).add(door.id);
}
/** Unknown dynamic state remains neutral, never copied from world truth. */
export function knownEntryDoor(intel:IntelState,door:Door,visible:boolean):Door{
 if(visible||intel.mode==='full-view')return door;
 const remembered=intel.doorToolMemory?.get(door.id);
 const fraction=intel.doorMemory.get(door.id)??0;
 return {...door,glassShattered:false,open:fraction>=.98,openFraction:fraction,locked:false,jammed:false,wedged:false,latchBroken:brokenDoorKnown(intel,door),lockSide:undefined,chargePrepared:false,...remembered};
}
export function rememberBrokenDoor(intel:IntelState,door:Door){
 if(door.latchBroken){intel.doors.add(door.id);(intel.brokenDoorMemory??=new Set()).add(door.id);}
}
export const brokenDoorKnown=(intel:IntelState,door:Door)=>
 intel.brokenDoorMemory?.has(door.id)===true||intel.mode==='full-view'&&door.latchBroken===true;
export const coverKnown=(intel:IntelState,i:number)=>intel.cover.has(i);
export const roomKnown=(intel:IntelState,id:string)=>intel.rooms.has(id);
export function intelPassable(p:Pt,intel:IntelState,clearance=8,
 world?:SessionWorldGeometry):boolean{
 world=ownerWorld(intel,world);
 const bounds=world?.bounds??activeWorldBounds();
 if(p.x<bounds.minX+13||p.y<bounds.minY+20||
   p.x>bounds.maxX-13||p.y>bounds.maxY-13)return false;
 // Reuse the owning world method directly. Binding two geometry methods
 // for every candidate/grid sample allocated avoidable closures in A*.
 // Source ordering, discovered-only predicates and clearance are unchanged.
 const wallTest=(w:Segment,i:number)=>intel.walls.has(i)&&
   pointToSegment(p,w)<clearance+1;
 if(world?world.someWallNearPoint(p,clearance+1,wallTest):
   someWallNearPoint(p,clearance+1,wallTest))return false;
 const coverTest=(o:Obstacle,i:number)=>isFootstepObstacle(o)&&intel.cover.has(i)&&
   Math.abs(p.x-o.x)<o.w/2+clearance&&
   Math.abs(p.y-o.y)<o.h/2+clearance;
 if(world?world.someCoverNearPoint(p,clearance,coverTest):
   someCoverNearPoint(p,clearance,coverTest))return false;
 return true;
}
/** User-authored MOVE nudge must not test world-truth hidden geometry.
 * Check ONLY discovered walls/cover along the short original-to-candidate
 * adjustment. If the thumb-tap is inside known geometry, the existing
 * reachable-candidate test chooses a small valid nearby landing. This
 * helper neither discovers objects nor edits player intel. */
export function intelNudgeSegmentClear(
 intel:IntelState,from:Pt,to:Pt):boolean{
 if(!intelPassable(from,intel,0))return true;
 const span=Math.hypot(to.x-from.x,to.y-from.y);
 const steps=Math.max(1,Math.ceil(span/.75));
 for(let i=1;i<=steps;i++){
  const t=i/steps;
  const p={x:from.x+(to.x-from.x)*t,
   y:from.y+(to.y-from.y)*t};
  if(!intelPassable(p,intel,0))return false;
 }
 return true;
}
/** A known physical prop can cover the nearest grid START even though
 * the actor is fully clear at its precise coordinates. Only this known
 * furniture condition enables the bounded, swept start-anchor rescue.
 * Do not alter ordinary wall/door routes or reveal hidden furnishings.
 */
export function knownFurnitureBlocksSnappedStart(
 intel:IntelState,from:Pt,world?:SessionWorldGeometry):boolean{
 if(!intel.cover.size)return false;
 const owner=ownerWorld(intel,world);
 if(!intelPassable(from,intel,8,owner))return false;
 const snap={x:Math.round(from.x/GRID)*GRID,
  y:Math.round(from.y/GRID)*GRID};
 const hits=(o:Obstacle,i:number)=>isFootstepObstacle(o)&&
  intel.cover.has(i)&&
  Math.abs(snap.x-o.x)<o.w/2+8&&
  Math.abs(snap.y-o.y)<o.h/2+8;
 return owner?owner.someCoverNearPoint(snap,8,hits):
  someCoverNearPoint(snap,8,hits);
}
/** A legal actor may stand beside a known doorway jamb while the nearest
 * route-grid vertex clips the wall endpoint. The existing route() start
 * rescue sweeps every connector against only KNOWN geometry; it cannot
 * ghost through a wall, expose hidden walls or move the actual actor.
 */
export function knownWallBlocksSnappedStart(
 intel:IntelState,from:Pt,world?:SessionWorldGeometry):boolean{
 if(!intel.walls.size)return false;
 const owner=ownerWorld(intel,world);
 if(!intelPassable(from,intel,8,owner))return false;
 const snap={x:Math.round(from.x/GRID)*GRID,
   y:Math.round(from.y/GRID)*GRID};
 const touchesKnownWall=(w:Segment,i:number)=>
   intel.walls.has(i)&&pointToSegment(snap,w)<9;
 return owner?owner.someWallNearPoint(snap,9,touchesKnownWall):
   someWallNearPoint(snap,9,touchesKnownWall);
}
export const routeWithIntel=(intel:IntelState,from:Pt,to:Pt,
 world?:SessionWorldGeometry)=>{
 const owner=ownerWorld(intel,world);
 // Keep the owning session world across ALL route-grid samples, instead
 // of repeatedly resolving its WeakMap on each passability check.
 const canStand=(p:Pt)=>intelPassable(p,intel,8,owner);
 return route(from,to,canStand,
  knownFurnitureBlocksSnappedStart(intel,from,owner)||
   knownWallBlocksSnappedStart(intel,from,owner));
};
export function intelFogLevel(intel:IntelState,site:Site|undefined,
  p:Pt,currentlyVisible:boolean,everSeen:boolean){
 return groundFogLevel(groundKnowledgeAt(intel.mode,site,p,currentlyVisible,everSeen));
}
export const intelSnapshot=(intel:IntelState)=>({
 mode:intel.mode,walls:[...intel.walls],doors:[...intel.doors],
 cover:[...intel.cover],rooms:[...intel.rooms],
 doorMemory:[...intel.doorMemory] as [string,number][],
 ...(intel.brokenDoorMemory?.size?{brokenDoorMemory:[...intel.brokenDoorMemory]}:{}),
 ...(intel.information?{information:copyInformation(intel.information)}:{}),
 ...(intel.doorToolMemory?.size?{doorToolMemory:[...intel.doorToolMemory].map(([id,v])=>[id,{...v}] as [string,DoorToolObservation])}:{})
});
export function intelRestore(f:ReturnType<typeof intelSnapshot>):IntelState{
 return {mode:f.mode,walls:new Set(f.walls),doors:new Set(f.doors),
 cover:new Set(f.cover),rooms:new Set(f.rooms),
 doorMemory:new Map(f.doorMemory),
 ...(f.brokenDoorMemory?{brokenDoorMemory:new Set(f.brokenDoorMemory)}:{}),
 ...(f.information?{information:copyInformation(f.information)}:{}),
 ...(f.doorToolMemory?{doorToolMemory:new Map(f.doorToolMemory.map(([id,v])=>[id,{...v}]))}:{})};
}
