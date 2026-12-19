import type {SessionWorldGeometry} from './breach-world-context.ts';
import {DOOR_HAND_ACQUIRE_REACH} from './breach-door-hand-constants.ts';
/** Physical hinges, handles, and deterministic door clearance. */
import {sweptBodyClear,bodyClear} from './breach-navigation.ts';
import {nearMotorDoorStroke} from './breach-motor-door-broadphase.ts';
import {doorCenter,route,pointToSegment,
  doorYaw,doorLeafSegment,WALLS,COVER,activeSite,initialDoors,
  activeGeometryRevision,
  pointToSegment as distanceToWall,
  OPERATOR_RADIUS,type Door,type Pt,type Segment,type Obstacle} from './breach-core.ts';
export {doorYaw,doorLeafSegment};
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export const DOOR_REACH=39;
/** A body can extend the opening leaf's sweep without manual PUSH orders. */
// Fraction * 1.54 radians: a normal OPEN is about 88 degrees,
// while sustained body pressure may extend it to about 118 degrees.
// A door should never fold back almost 180 degrees through the room.
export const PUSHED_OPEN_LIMIT=1.55;
/** The actor must approach the leaf or already be in sustained contact. */
export function approachingDoorLeaf(from:Pt,next:Pt,d:Door):boolean{
 if(!d.open||d.kind==='shutter'||d.kind==='sliding'||d.wedged||d.heldBy)return false;
 const leaf=doorLeafSegment(d);
 const prior=pointToSegment(from,leaf),approach=pointToSegment(next,leaf);
 // Footsteps are short fixed ticks: a real body contact may reduce the
 // clearance by only a few hundredths per frame. Accept sustained pressure
 // from within the shoulder envelope, before the solid capsule stalls.
 return approach<24&&(approach<prior-.015||
   (prior<21&&approach<=prior+.25));
}

export function handlePoint(d:Door):Pt{
  if(d.kind==='shutter')return doorCenter(d);
  // Handle follows the actual rotated leaf, letting the support hand track
  // the contact point instead of reaching for an empty closed-door position.
  const leaf=doorLeafSegment(d);
  return {x:leaf.a.x+(leaf.b.x-leaf.a.x)*.82,
    y:leaf.a.y+(leaf.b.y-leaf.a.y)*.82};
}
export function doorReachable(p:Pt,d:Door):boolean{
  // An opened leaf can be grabbed from anywhere along its actual panel.
  // Requiring proximity to the empty frame made closing a swung door
  // impossible even with the operator's hand against the leaf.
  if((d.openFraction??(d.open?1:0))>.15)
    return pointToSegment(p,doorLeafSegment(d))<DOOR_REACH;
  return (dist(p,handlePoint(d))<DOOR_REACH||pointToSegment(p,d)<31)&&
    dist(p,doorCenter(d))<DOOR_REACH+16;
}
/** When a moving body actually meets a reachable closed or still-opening
 * leaf, attempt the SAME lawful OPEN interaction even if an almost tangent
 * route segment misses the door-crossing detector. Never force locks,
 * skip hinge collision, or auto-open fully traversable leaves.
 */
/** Walking to an authored door is still real navigation. Any other
 * reachable ordinary closed leaf may be opened along that approach.
 * Only the explicitly targeted door preserves KICK/CLOSE/HOLD priority.
 * This never modifies the player's queued order or bypasses a lock.
 */
export function canAutoOpenEnRoute(plan:{
 kind:string;doorId?:string;method?:string}|null|undefined,
 candidateDoorId:string,ai=false):boolean{
 if(ai)return true;
 if(plan?.kind==='move'||plan?.kind==='pie')return true;
 if(plan?.kind!=='door')return false;
 return candidateDoorId!==plan.doorId||(plan.method??'open')==='open';
}
/** A route asks for an automatic OPEN only when its centerline actually
 * traverses the physical frame aperture. Brushing the swing envelope while
 * walking parallel to a wall is NOT threshold intent. This is an intent
 * predicate only; full capsule/world/leaf collision still owns passage.
 */
export function crossesDoorThreshold(from:Pt,to:Pt,door:Door):boolean{
 const width=dist(door.a,door.b)||1;
 const tx=(door.b.x-door.a.x)/width,ty=(door.b.y-door.a.y)/width;
 const nx=-ty,ny=tx;
 const fromSide=(from.x-door.a.x)*nx+(from.y-door.a.y)*ny;
 const toSide=(to.x-door.a.x)*nx+(to.y-door.a.y)*ny;
 if(fromSide*toSide>0||Math.abs(fromSide-toSide)<2)return false;
 const t=fromSide/(fromSide-toSide);
 if(t<0||t>1)return false;
 const along=(from.x+(to.x-from.x)*t-door.a.x)*tx+
   (from.y+(to.y-from.y)*t-door.a.y)*ty;
 return along>=-2&&along<=width+2;
}

export function autoDoorAtBodyContact(from:Pt,to:Pt,
 doors:readonly Door[],world?:SessionWorldGeometry,
 plan?:{kind:string;doorId?:string;method?:string}|null,
 ai?:boolean):Door|undefined{
 let nearest:Door|undefined;
 let nearestDistance=Infinity;
 for(const d of doors){
   // Optional policy for the live motor: filter in the existing contact
   // scan instead of allocating an eligible-door array EVERY motor tick.
   // Older pure detection callers intentionally retain their unfiltered API.
   if(ai!==undefined&&!canAutoOpenEnRoute(plan,d.id,ai))continue;
   if(!nearMotorDoorStroke(d,from,to,OPERATOR_RADIUS+7))continue;
   if((d.open&&doorClear(d,world))||!doorReachable(from,d))
     continue;
   const leaf=doorLeafSegment(d);
   const before=pointToSegment(from,leaf);
   const after=pointToSegment(to,leaf);
   // Body contact must approach the leaf within the normal shoulder
   // envelope; only selection order/allocations have changed.
   if(before>=OPERATOR_RADIUS+7||after>=OPERATOR_RADIUS+7||
      after>=before-.015)continue;
   if(after<nearestDistance||
      after===nearestDistance&&nearest&&d.id.localeCompare(nearest.id)<0){
     nearest=d;nearestDistance=after;
   }
 }
 return nearest;
}
/** Candidate grid waypoints are not proof that the SHOULDER swept each
 * edge (a diagonal grid corner can cross a real leaf between centers).
 * Validate the entire short staging route before adopting its destination.
 * Explicit DOOR/TOOL motor still performs exact per-tick body checks.
 */
export function sweptDoorStagingRoute(
 from:Pt,waypoints:readonly Pt[],doors:Door[],
 world?:SessionWorldGeometry
):boolean{
 if(!waypoints.length)return false;
 let prior=from;
 for(const waypoint of waypoints){
  if(!sweptBodyClear(prior,waypoint,doors,OPERATOR_RADIUS,world))
   return false;
  prior=waypoint;
 }
 return true;
}
export function doorApproach(from:Pt,d:Door,world?:SessionWorldGeometry,
 occupied:readonly Pt[]=[],minimumTravel=0,allDoors:Door[]=[d]):Pt|null{
  const m=doorCenter(d),len=dist(d.a,d.b)||1;
  const t={x:(d.b.x-d.a.x)/len,y:(d.b.y-d.a.y)/len};
  const n={x:-t.y,y:t.x};
  const side=Math.sign((from.x-m.x)*n.x+(from.y-m.y)*n.y)||1;
  // A handle-side approach may NEVER circumnavigate the door and return
  // from its opposite face. The authored DOOR order chose this side.
  const onChosenSide=(p:Pt)=>
    ((p.x-m.x)*n.x+(p.y-m.y)*n.y)*side>=-1.5;
  const candidates:Pt[]=[];
  if((d.openFraction??(d.open?1:0))>.15){
    const leaf=doorLeafSegment(d),dx=leaf.b.x-leaf.a.x,dy=leaf.b.y-leaf.a.y;
    const length=Math.hypot(dx,dy)||1;
    const leafNormal={x:-dy/length,y:dx/length};
    const leafSide=Math.sign((from.x-leaf.a.x)*leafNormal.x+
      (from.y-leaf.a.y)*leafNormal.y)||1;
    for(const fraction of [.25,.5,.78])
      for(const reach of [17,23,29]){
        candidates.push({x:leaf.a.x+dx*fraction+leafNormal.x*reach*leafSide,
          y:leaf.a.y+dy*fraction+leafNormal.y*reach*leafSide});
      }
  }
  for(const point of [handlePoint(d),m])
    for(const outward of [20,24,29,34])
      for(const along of [0,-12,12])
        candidates.push({x:point.x+n.x*outward*side+t.x*along,
          y:point.y+n.y*outward*side+t.y*along});
  // Staging remains a genuine world-truth route. Euclidean-nearest alone
  // can choose a reachable handle position on the far side of the swung
  // leaf, forcing a silly detour or wall scrape just to approach a door.
  const staged=candidates.flatMap((point,index)=>{
    if(dist(from,point)<minimumTravel||
       !bodyClear(point,allDoors,OPERATOR_RADIUS,world)||!doorReachable(point,d)||
        occupied.some(other=>dist(other,point)<27))return [];
    const waypoints=route(from,point,p=>bodyClear(p,allDoors,OPERATOR_RADIUS,world));
    if(!waypoints.length||!waypoints.every(onChosenSide)||
       !sweptDoorStagingRoute(from,waypoints,allDoors,world))return [];
    let previous=from,pathLength=0;
    for(const waypoint of waypoints){
      pathLength+=dist(previous,waypoint);previous=waypoint;
    }
    return [{point,index,pathLength,straight:dist(from,point)}];
  });
  staged.sort((a,b)=>a.pathLength-b.pathLength||
    a.straight-b.straight||a.index-b.index);
  return staged[0]?.point??null;
}
/** Picking requires proximity to the real handle, not merely the hinge
 * or the broad door interaction capsule.
 */
export const LOCKPICK_HANDLE_REACH=32;
export function lockpickReachable(p:Pt,d:Door):boolean{
  return doorReachable(p,d)&&dist(p,handlePoint(d))<=LOCKPICK_HANDLE_REACH;
}
/** Staging near the handle uses small, side-preserving corrections and the
 * same full-body world collision and route gate as normal door approach.
 * Never move an actor instantly or cross the closed panel.
 */
export function lockpickApproach(from:Pt,d:Door,world?:SessionWorldGeometry,
 allDoors:Door[]=[d],exclude?:Pt,stanceClear?:(p:Pt)=>boolean):Pt|null{
  const handle=handlePoint(d),center=doorCenter(d);
  const length=dist(d.a,d.b)||1;
  const t={x:(d.b.x-d.a.x)/length,y:(d.b.y-d.a.y)/length};
  const normal={x:-t.y,y:t.x};
  const side=Math.sign((from.x-center.x)*normal.x+
    (from.y-center.y)*normal.y)||1;
  const onChosenSide=(p:Pt)=>
    ((p.x-center.x)*normal.x+(p.y-center.y)*normal.y)*side>=-.001;
  const positions:Pt[]=[];
  for(const depth of [18,21,25,29])
    for(const along of [0,-6,6,-12,12])
      positions.push({x:handle.x+normal.x*depth*side+t.x*along,
        y:handle.y+normal.y*depth*side+t.y*along});
  const reachable=positions.flatMap((point,index)=>{
    if(exclude&&dist(point,exclude)<4||!lockpickReachable(point,d)||
       !bodyClear(point,allDoors,OPERATOR_RADIUS,world)||
       stanceClear&&!stanceClear(point))return [];
    const waypoints=route(from,point,p=>bodyClear(p,allDoors,OPERATOR_RADIUS,world));
    if(!waypoints.length||!waypoints.every(onChosenSide)||
       !sweptDoorStagingRoute(from,waypoints,allDoors,world))return [];
    let previous=from,travel=0;
    for(const waypoint of waypoints){
      travel+=dist(previous,waypoint);previous=waypoint;
    }
    return [{point,index,travel}];
  });
  reachable.sort((a,b)=>a.travel-b.travel||a.index-b.index);
  return reachable[0]?.point??null;
}
export function initDoor(d:Door,i:number):Door{
 const prepared:Door={...d,pushTarget:d.open?
   Math.max(.08,d.openFraction??1):1,hinge:d.hinge??(i%3===0?'b':'a'),
   swing:d.swing??(d.id==='FRONT'?-1:i%2===0?1:-1),
   openFraction:d.open?(d.openFraction??1):0,
   angularVelocity:0,resistance:d.resistance??1,
   latchIntegrity:d.locked?Math.max(2.2,d.latchIntegrity??0):
     d.latchIntegrity??1.05,frameIntegrity:d.frameIntegrity??2.5,
   kicks:d.kicks??0,forced:d.forced??false,heldBy:d.heldBy??null};
 if(doorSwingBlocked(prepared,.32)){
   const opposite=prepared.swing===1?-1:1;
   if(!doorSwingBlocked({...prepared,swing:opposite},.32))
     prepared.swing=opposite;
 }
 return prepared;
}
/** A small fixed-step hinge motor with damped impulses; no renderer physics. */
export function pushDoor(d:Door,force:number):boolean{
 if(d.wedged||d.heldBy||(!d.open&&(d.openFraction??0)<.08))return false;
 // Body contact should request the full physically attainable opening,
 // not inch the desired stop upward 0.028 per frame while the operator
 // stands still. The motor still sweeps against walls, cover, and actors.
 if(((d.openFraction??0)>=.08||d.latchBroken&&d.open)&&force>0)
   d.pushTarget=PUSHED_OPEN_LIMIT;
 d.angularVelocity=Math.max(-5.5,Math.min(5.5,
   (d.angularVelocity??0)+force/Math.max(.35,d.resistance??1)));
 d.open=true;
 return true;
}
/** Shared simulation outcome, not a motor position update. */
export function markDoorLatchFailed(d:Door){
 d.latchIntegrity=Math.min(0,d.latchIntegrity??0);
 d.heldBy=null;d.locked=false;d.jammed=false;d.latchBroken=true;
 d.forced=true;d.open=true;d.pushTarget=PUSHED_OPEN_LIMIT;delete d.chargePrepared;
}
export function kickDoor(d:Door,from?:Pt):{opened:boolean;pushSide:boolean}{
 // Industrial shutters are lifted via their controls. A kick cannot
 // unrealistically throw a heavy, vertically guided steel panel open.
 if(d.wedged||d.kind==='shutter'||d.kind==='sliding')
  return {opened:false,pushSide:false};
 // Retain the legacy direct impulse API for already-open hinged leaves.
 // Authored game kicks always pass the operator position and use integrity.
 if(!from){
   d.open=true;d.kickImpulse=1;
   d.angularVelocity=Math.max(13,d.angularVelocity??0);
   return {opened:true,pushSide:true};
 }
 const center=doorCenter(d);
 const leaf=doorLeafSegment({...d,openFraction:.62});
 const cross=(p:Pt)=>(d.b.x-d.a.x)*(p.y-center.y)-
   (d.b.y-d.a.y)*(p.x-center.x);
 const pushSide=cross(from)*cross(leaf.b)<0;
 d.kicks=(d.kicks??0)+1;
 // Hinges cannot reverse because of an impact from the pull side.
 // The rattled door stays latched; the player must use the other side
 // or open it by hand. Never animate a kick opening into the kicker.
 if(!pushSide)return {opened:false,pushSide:false};
 // A kick against an already unlatched, partially open hinged leaf is an
 // actual forceful body contact. Reuse the existing bounded hinge motor and
 // its full swept world/actor collision; never teleport the panel through a
 // fixture or a person. Locked latches still use the repeated kick process.
 if(d.open){
  d.pushTarget=PUSHED_OPEN_LIMIT;
  d.kickImpulse=1;
  d.angularVelocity=Math.max(9,d.angularVelocity??0);
  return {opened:true,pushSide:true};
 }
 const brace=d.heldBy?.75:0;
 d.latchIntegrity=Math.max(-1,(d.latchIntegrity??1.05)-1.2+brace);
 const opened=(d.latchIntegrity??1)<=0;
 if(opened){
   markDoorLatchFailed(d);
   d.kickImpulse=1;
   d.angularVelocity=Math.max(9,d.angularVelocity??0);
 }
 return {opened,pushSide};
}
/** A swept leaf cannot move further into a living actor's body.
 * Existing overlap may resolve by moving away; it must never deepen.
 */
/** Sample the COMPLETE moving panel arc, including between hinge motor
 * endpoints. A short tick may have clear endpoints but sweep over a capsule,
 * particularly at the tip of a wide leaf or on coarse simulation ticks.
 * Bodies already touching the leaf may only be released, never penetrated.
 */
const doorSweepSteps=(d:Door,next:number)=>{
 const current=d.openFraction??(d.open?1:0);
 return Math.max(1,Math.ceil(dist(d.a,d.b)*Math.abs(next-current)*
   (d.kind==='hinged'||!d.kind?1.54:1)/2));
};
export function doorWouldStrikeActors(d:Door,next:number,actors:readonly Pt[],
 radius=OPERATOR_RADIUS):boolean{
 if(!actors.length)return false;
 const current=d.openFraction??(d.open?1:0);
 const origin=doorLeafSegment(d);
 const steps=doorSweepSteps(d,next);
 return actors.some(actor=>{
  const initial=pointToSegment(actor,origin);
  for(let i=1;i<=steps;i++){
   const fraction=current+(next-current)*i/steps;
   const gap=pointToSegment(actor,doorLeafSegment({...d,openFraction:fraction}));
   if(gap<radius+1&&gap<initial-.01)return true;
  }
  return false;
 });
}
/** Conservative hinge-centered broad phase for the moving leaf. Its
 * entire circular sweep lies within the CLOSED door width; never omit a
 * wall/fixture that any intermediate panel could touch. Dynamic actors
 * are checked separately each tick and are never culled by this shortcut.
 * This reduces repeated full-map scans on dense, mobile-generated sites.
 */
export function hingeSweepNeighborhood(d:Door,
 walls:readonly Segment[],cover:readonly Obstacle[]){
 const hinge=d.hinge==='b'?d.b:d.a;
 const reach=dist(d.a,d.b)+2;
 const sq=reach*reach;
 return {
  walls:walls.filter(w=>distanceToWall(hinge,w)<=reach),
  cover:cover.filter(o=>{
   const dx=Math.max(0,Math.abs(o.x-hinge.x)-o.w/2);
   const dy=Math.max(0,Math.abs(o.y-hinge.y)-o.h/2);
   return dx*dx+dy*dy<=sq;
  })
 };
}
/** Door-level static broadphase cache. Dynamic people and the animated leaf
 * are deliberately never cached. Geometry mutators advance the world revision;
 * a door edited in a lab also invalidates on hinge/endpoint movement.
 * Weak keys allow old missions to be garbage collected.
 */
const hingeSweepCache=new WeakMap<Door,{
  revision:number;ax:number;ay:number;bx:number;by:number;
  hinge:Door['hinge'];scope?:SessionWorldGeometry;
  value:ReturnType<typeof hingeSweepNeighborhood>;
}>();
export function cachedHingeSweepNeighborhood(d:Door,world?:SessionWorldGeometry){
  const revision=world?.revision??activeGeometryRevision();
  const old=hingeSweepCache.get(d);
  if(old&&old.scope===world&&old.revision===revision&&old.ax===d.a.x&&old.ay===d.a.y&&
     old.bx===d.b.x&&old.by===d.b.y&&old.hinge===d.hinge)
    return old.value;
  const value=hingeSweepNeighborhood(d,world?.walls??WALLS,world?.cover??COVER);
  hingeSweepCache.set(d,{revision,ax:d.a.x,ay:d.a.y,
    bx:d.b.x,by:d.b.y,hinge:d.hinge,scope:world,value});
  return value;
}
/** Test every segment of the hinge sweep against architecture, not merely
 * the last frame; a leaf may not tunnel through a thin doorstop or fixture. */
export function doorSwingBlocked(d:Door,next:number,actors:readonly Pt[]=[], actorRadius=OPERATOR_RADIUS,
 world?:SessionWorldGeometry){
 if(d.kind==='shutter')return false;
 if(doorWouldStrikeActors(d,next,actors,actorRadius))return true;
 if(d.kind==='sliding')return false;
 // Standalone lab fixtures have no corresponding architectural model.
 const registered=world?initialDoors(world.site):
   (activeSite()?.doors??initialDoors());
 if(!registered.some(real=>real.id===d.id))return false;
 const current=d.openFraction??(d.open?1:0);
 const steps=doorSweepSteps(d,next);
 const nearby=cachedHingeSweepNeighborhood(d,world);
 for(let step=1;step<=steps;step++){
  const fraction=current+(next-current)*step/steps;
  const leaf=doorLeafSegment({...d,openFraction:fraction});
  for(const t of [.35,.55,.75,.94,.99]){
   const p={x:leaf.a.x+(leaf.b.x-leaf.a.x)*t,
     y:leaf.a.y+(leaf.b.y-leaf.a.y)*t};
   if(nearby.walls.some(w=>distanceToWall(p,w)<1.25))return true;
   if(nearby.cover.some(o=>Math.abs(o.x-p.x)<o.w/2+1.25&&
     Math.abs(o.y-p.y)<o.h/2+1.25))return true;
  }
 }
 return false;
}
export function advanceDoor(d:Door,dt:number,actors:readonly Pt[]=[],
 world?:SessionWorldGeometry){
  // A severed latch cannot make a closed, secured door again. The panel
  // remains governed by the same real hinge/world/actor sweep.
  if(d.latchBroken){
    // A damaged latch cannot secure the opening, but the free leaf can
    // physically swing back. Only an actual reverse body push sets this
    // positive sub-normal target; stale CLOSE still restores normal open.
    const reverse=d.open&&!d.locked&&(d.pushTarget??1)>=.08;
    d.locked=false;d.open=true;
    d.pushTarget=reverse?d.pushTarget??1:Math.max(1,d.pushTarget??1);
   }
  else if(d.wedged)d.open=false;
  // Fixed internal substeps prevent a paused or coarse test tick from
  // overshooting a hinge and keep old half-second door timings intact.
  let remaining=Math.max(0,Math.min(dt,.5));
  while(remaining>1e-8){
    const h=Math.min(1/60,remaining);
    // A seeded ajar door rests at its actual angle until someone touches it.
    // Any deliberate OPEN or body PUSH raises pushTarget normally.
    const target=d.open?Math.max(.08,d.pushTarget??1):0;
    const current=d.openFraction??(d.open?1:0);
    // Hinge orientation stays fixed throughout the mission.
    const v=d.angularVelocity??0;
    const kicked=(d.kickImpulse??0)>0;
    const acceleration=kicked?(target-current)*10-v*3:
      (target-current)*64-v*12;
    const velocity=Math.max(-4.5,Math.min(kicked?15:5.5,
      v+acceleration*h));
    const reverse=d.open&&target<current;
    const next=reverse?Math.max(target,Math.min(PUSHED_OPEN_LIMIT,current+velocity*h)):
      Math.max(0,Math.min(d.open?target:PUSHED_OPEN_LIMIT,current+velocity*h));
    const blocked=Math.abs(next-current)>.0001&&
      (d.open?reverse||next>.12:next<current)&&doorSwingBlocked(d,next,
        // Use the SAME full operator capsule as movement. A reduced hinge
        // radius previously let the moving leaf rotate inside operators,
        // leaving them overlapping an otherwise solid collision panel.
        // doorWouldStrikeActors already allows rotation AWAY from a
        // touched/overlapping body, but never deeper into its capsule.
        actors,OPERATOR_RADIUS,world);
    d.openFraction=blocked?current:next;
    d.angularVelocity=blocked||next===0||(d.open&&(reverse?next<=target:next>=target))?0:velocity;
    if(blocked||next>=.98)d.kickImpulse=0;
    if(!d.open&&next<=.02)d.pushTarget=1;
    remaining-=h;
  }
}

/** Coupled contact resolution: the *attempted body sweep*, not mere proximity,
 * creates pressure. Move the hinge one deterministic substep before the
 * operator's own clearance test, so it can yield instead of deadlocking with
 * the operator. A blocked hinge never enables ghosting through the leaf.
 */
export type BodyDoorContact={doorId:string;advanced:boolean;handAssist?:boolean};
/** A traffic controller may veto ONLY incidental body-driven closing.
 * Explicit CLOSE orders and opening/hinge swing collision remain unchanged. */
export type BodyDoorPressurePolicy={
 deferClosing?:(door:Door)=>boolean;
 /** A physical crossing may pull a reachable door instead of slamming it. */
 preferOpening?:(door:Door)=>boolean;
 /** D4: no force from an imaginary hand busy with another action. */
 canHandAssist?:(door:Door)=>boolean;
 /** Fixed-tick session policy: one body-generated hinge impulse per door. */
 claimContact?:(door:Door)=>boolean;
 /** Extra impulse only for actual intentional run contact on an unsecured leaf. */
 openingMomentum?:(door:Door)=>number;
};
export function pressDoorOnBodyAttempt(from:Pt,to:Pt,doors:Door[],
  dt:number,actors:readonly Pt[]|(()=>readonly Pt[]),
  policy:BodyDoorPressurePolicy={},world?:SessionWorldGeometry):BodyDoorContact|null{
  const length=dist(from,to);
  if(length<.0001)return null;
  const steps=Math.max(1,Math.ceil(length/2));
  let best:{door:Door;distance:number;closing:boolean;assist:boolean}|null=null;
  for(const door of doors){
    if(door.kind==='shutter'||door.kind==='sliding'||
       door.wedged||door.heldBy||
       ((door.openFraction??0)<.08&&!(door.latchBroken&&door.open)))continue;
    const panel=doorLeafSegment(door);
    // A hinged door can only be pushed farther OPEN in the direction its
    // leaf is actually rotating. Opposite-side contact must not drive the
    // hinge into (or through) the operator.
    const vx=to.x-from.x,vy=to.y-from.y;
    const lx=panel.b.x-panel.a.x,ly=panel.b.y-panel.a.y;
    const leafLength=Math.hypot(lx,ly)||1;
    const openingX=(door.swing??-1)*ly/leafLength;
    const openingY=-(door.swing??-1)*lx/leafLength;
    const pressure=vx*openingX+vy*openingY;
    if(Math.abs(pressure)<Math.hypot(vx,vy)*.12)continue;
    // Cheap local contact first; it must not snapshot traffic across
    // the entire map for a door the actor cannot physically touch.
    const before=pointToSegment(from,panel);
    if(before>OPERATOR_RADIUS+7)continue;
    // Crossing intent wins over incidental closing, but never grants
    // collision bypass. A genuine reachable panel can be pulled by hand;
    // otherwise the operator must move around the free edge.
    const crossing=policy.preferOpening?.(door)??false;
    const assist=crossing&&pressure<0&&
      (policy.canHandAssist?.(door)??
       dist(from,handlePoint(door))<=DOOR_HAND_ACQUIRE_REACH);
    const closing=pressure<0&&!assist;
    if(closing&&door.latchBroken&&(door.openFraction??0)<=.09)continue;
    if(crossing&&closing)continue;
    // Two friendlies can press opposite faces on consecutive motor ticks.
    // Refuse a *body-driven* CLOSE while another squad member is actively
    // using the aperture; their opening pressure then wins naturally.
    // Reject this candidate before mutating hinge velocity or open state.
    if(closing&&policy.deferClosing?.(door))continue;
    if(!closing&&(door.openFraction??0)>=PUSHED_OPEN_LIMIT-.001)continue;
    // The capsule is already proven near this actual leaf.
    let minimum=before;
    for(let i=1;i<=steps;i++){
      const t=i/steps;
      const point={x:from.x+(to.x-from.x)*t,
        y:from.y+(to.y-from.y)*t};
      minimum=Math.min(minimum,pointToSegment(point,panel));
    }
    if(minimum>OPERATOR_RADIUS+1.5||
       minimum>before-.015&&before>OPERATOR_RADIUS+1)continue;
    if(!best||minimum<best.distance||
      minimum===best.distance&&door.id.localeCompare(best.door.id)<0)
      best={door,distance:minimum,closing,assist};
  }
  const contact=best;
  if(!contact||policy.claimContact?.(contact.door)===false)return null;
  const door=contact.door;
  const initial=door.openFraction??0;
  // Pressure at the outer latch edge has more torque than shoulder contact
  // by the hinge. The leaf still owns its angular motor, walls and bodies.
  const panel=doorLeafSegment(door);
  const vx=panel.b.x-panel.a.x,vy=panel.b.y-panel.a.y;
  const squared=Math.max(1,vx*vx+vy*vy);
  const leverage=Math.max(0,Math.min(1,((from.x-panel.a.x)*vx+
    (from.y-panel.a.y)*vy)/squared));
  // Once the hinge is already moving under the same continuous body
  // pressure, keep its requested opening without re-injecting a new impact
  // every 30 Hz tick. The ordinary motor supplies sustained acceleration.
  // A stopped/obstructed leaf can still accept a fresh real contact.
  const alreadyOpening=(door.pushTarget??1)>1.01&&
    (door.angularVelocity??0)>1.2;
  if(contact.closing){
    // The opposite face can push the real leaf toward the frame.
    // Sustained pressure does not re-inject a new impulse every motor tick.
    const alreadyClosing=(!door.open||(door.pushTarget??1)<.1)&&(door.angularVelocity??0)<-1.2;
    // A severed latch stays unsecured and slightly ajar, rather than
    // snapping shut or refusing physical movement from the reverse face.
    door.open=!!door.latchBroken;door.pushTarget=door.latchBroken?.09:1;
    if(!alreadyClosing)door.angularVelocity=Math.min(-.35,
      (door.angularVelocity??0)-(1.0+1.4*leverage));
  }else if(!alreadyOpening){
    const momentum=Math.max(1,Math.min(1.8,policy.openingMomentum?.(door)??1));
    pushDoor(door,(1.3+2.1*leverage)*momentum);
  }
  else door.pushTarget=PUSHED_OPEN_LIMIT;
  // Door motion gets a small share of this very simulation tick. The main
  // global motor subsequently handles normal animation and swept obstacles.
  // Sample live occupant positions only when a real panel contact won.
  // Never cache moving actor coordinates across fixed ticks.
  const occupied=typeof actors==='function'?actors():actors;
  advanceDoor(door,Math.min(Math.max(0,dt),1/60),occupied,world);
  return {doorId:door.id,
    advanced:Math.abs((door.openFraction??0)-initial)>.0001,
    ...(contact.assist?{handAssist:true}:{})};
}
/** An entry gate is clear only when an actual full-size operator capsule
 * can traverse the threshold. Angle percentages are not aperture widths:
 * they vary with hinge end, panel length, sliding direction and frame.
 * Keep the lift height rule for shutters (vertical collision geometry).
 */
export function doorClear(d:Door,world?:SessionWorldGeometry):boolean{
 if(!d.open)return false;
 const fraction=d.openFraction??1;
 if(d.kind==='shutter')return fraction>=.72;
 if(fraction<.08)return false;
 const width=dist(d.a,d.b);
 if(width<OPERATOR_RADIUS*2+4)return false;
 const m=doorCenter(d);
 const tangent={x:(d.b.x-d.a.x)/width,y:(d.b.y-d.a.y)/width};
 const normal={x:-tangent.y,y:tangent.x};
 const depth=Math.max(OPERATOR_RADIUS+12,Math.min(28,width*.62));
 // Probe the center and modest shoulder-safe offsets; do not mistake a
 // tiny latch-side sliver for a passable body-width opening.
 for(const lateral of [0,-.17,.17,-.3,.3]){
  const along=lateral*width;
  if(Math.abs(along)>width/2-OPERATOR_RADIUS-2)continue;
  const center={x:m.x+tangent.x*along,y:m.y+tangent.y*along};
  const from={x:center.x-normal.x*depth,y:center.y-normal.y*depth};
  const to={x:center.x+normal.x*depth,y:center.y+normal.y*depth};
  if(bodyClear(from,[d],OPERATOR_RADIUS,world)&&
    bodyClear(to,[d],OPERATOR_RADIUS,world)&&
    sweptBodyClear(from,to,[d],OPERATOR_RADIUS,world))return true;
 }
 return false;
}


/** Tiny, strictly physical shoulder-yield when a door FIRST starts opening.
 * Return a possible actor step away from its next leaf position, never a
 * teleport, a collision override, or a change in hinge direction. The game
 * must validate this step against ALL walls, doors, furniture, and actors.
 * A blocked sidestep leaves the door blocked as usual.
 */
export function initialOpeningYieldCandidate(d:Door,actor:Pt,
  maxStep=1.25,forceYield=false):Pt|null{
 const fraction=d.openFraction??0;
 const target=forceYield?Math.min(PUSHED_OPEN_LIMIT,d.pushTarget??1):1.03;
 if(!d.open||d.kind==='sliding'||d.kind==='shutter'||d.wedged||d.heldBy||
    (forceYield?fraction>=target-.005: fraction>=.96||(d.pushTarget??1)>1.01))return null;
 const leaf=doorLeafSegment(d);
 const future=doorLeafSegment({...d,openFraction:Math.min(target,fraction+.065)});
 const before=pointToSegment(actor,leaf),after=pointToSegment(actor,future);
 const clearance=OPERATOR_RADIUS+1;
 // Only a shoulder near the sweep's edge may yield. Never displace an
 // already-embedded body, someone far away, or someone the door misses.
 if(before<clearance-.6||before>clearance+4||
    after>=before-.015||after>=clearance+1.7)return null;
 const vx=future.b.x-future.a.x,vy=future.b.y-future.a.y;
 const square=vx*vx+vy*vy;
 const along=square>1e-6?Math.max(0,Math.min(1,
   ((actor.x-future.a.x)*vx+(actor.y-future.a.y)*vy)/square)):0;
 const near={x:future.a.x+vx*along,y:future.a.y+vy*along};
 const dx=actor.x-near.x,dy=actor.y-near.y;
 const length=Math.hypot(dx,dy);
 if(length<.001)return null;
 const step=Math.max(0,Math.min(maxStep,clearance+1.8-after));
 return step>.025?{x:actor.x+dx/length*step,
   y:actor.y+dy/length*step}:null;
}
