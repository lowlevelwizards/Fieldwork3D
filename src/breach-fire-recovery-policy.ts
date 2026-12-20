/** D2.3 — one fixed-tick ownership contract for a short gun-clearance
 * footstep. This is an interruption predicate, NOT a new motor, clock,
 * navigation state machine, or cached line-of-fire authorization.
 *
 * Physical travel is still done by the existing swept actor motor. The
 * previous correction only owns a transient waypoint until a higher-priority
 * authored/physical need, target change, or its existing lease interrupts.
 */
import {WATCH_STEP_LIMIT} from './breach-combat-reactions.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {doorLeafSegment,OPERATOR_RADIUS,pointToSegment,segmentsCross,type Door,type Pt} from './breach-core.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';
import {defensiveContactEvidence} from './breach-fire-urgency.ts';
import {doorWouldStrikeActors} from './breach-door.ts';
import {roomContainsPoint} from './worldgen/room-footprint.ts';
import {stanceSurface} from './breach-cover-stance.ts';
import {resolveHandlingDecision} from './breach-handling-decision.ts';
import {siteReadyOverhead} from './breach-clearance-overhead.ts';
import {safetyBodyFor,type FriendlySafetyBody} from './breach-friendly-safety-volume.ts';
import {attentionInstructionHeading,boundedAttentionBearing} from './breach-order-lifecycle.ts';
import type {AimInstruction} from './breach-plan.ts';
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);

/** Optional stance steps do not commit the avatar across a door portal,
 * even when the current leaf is open. This is not a movement-order rewrite. */
export function correctionStaysOnDoorSide(from:Pt,to:Pt,doors:readonly Door[]):boolean{
 return !doors.some(door=>segmentsCross({a:from,b:to},door)||pointToSegment(to,door)<.01);
}
/** Same validity test at commitment and while approaching the optional
 * waypoint. The existing motor still commits each movement tick. */
export function correctionMotorClear(a:TeamActor,goal:Pt,s:Session,world:SessionWorldGeometry):boolean{
 const from=a.p,route={a:from,b:goal};
 if(!correctionStaysOnDoorSide(from,goal,s.doors)||
    !sweptBodyClear(from,goal,s.doors,OPERATOR_RADIUS,world))return false;
 const overlaps=(p:Pt)=>{
  const gap=distance(from,p),end=distance(goal,p),closest=pointToSegment(p,route);
  // A tight stack may step out of overlap, never farther into a body.
  return gap<20?end<gap+1||closest<gap-.15:closest<20;
 };
 if(s.operators.some(other=>other!==a&&other.health>0&&overlaps(other.p))||
    s.civilians.some(other=>other.health>0&&overlaps(other.p)))return false;
 const length=distance(from,goal),steps=Math.max(1,Math.ceil(length/3));
 const corridor=Array.from({length:steps},(_,i)=>{
  const t=(i+1)/steps;
  return {x:from.x+(goal.x-from.x)*t,y:from.y+(goal.y-from.y)*t};
 });
 const rooms=world.site?.rooms??[];
 if(a.side==='blue'&&rooms.some(room=>!s.intel.rooms.has(room.id)&&
    !roomContainsPoint(room,from)&&corridor.some(p=>roomContainsPoint(room,p))))return false;
 // Use the actual animated sweep, not an invented tactical door rule.
 if(s.doors.some(door=>{
   const current=door.openFraction??(door.open?1:0);
   const target=door.open?Math.max(.08,door.pushTarget??1):0;
   if(door.kind==='shutter'||Math.abs(target-current)<.025)return false;
   const pivot=door.hinge==='b'?door.b:door.a;
   if(pointToSegment(pivot,route)>distance(door.a,door.b)+OPERATOR_RADIUS+1)return false;
   return doorWouldStrikeActors(door,target,corridor,OPERATOR_RADIUS);
 }))return false;
 if(a.physicalContact?.intent==='brace'&&a.physicalContact.releasedAt===null)return false;
 if(a.coverStanceSource&&world.someCoverNearPoint(from,32,(cover,index)=>
   stanceSurface(a,cover,index)?.id===a.coverStanceSource&&!stanceSurface({p:goal,heading:a.heading},cover,index)))
   return false;
 return true;
}

export function watchCorrectionPlacement(s:Session,a:TeamActor,world:SessionWorldGeometry,
 watch:AimInstruction,at:Pt,friends:readonly FriendlySafetyBody[],offset=a.aimSideOffset??0){
 const yaw=attentionInstructionHeading(watch,at,a.heading)??a.heading;
 const fit=resolveHandlingDecision({
  x:at.x,z:at.y,heading:a.heading,weaponYaw:boundedAttentionBearing(a.heading,yaw),
  shoulderOffset:offset,weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,
  equipment:a.equipment,aim:0,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
  velocity:0,recoil:0,handlingIntent:'look'
 },s.doors,world.cover,world.walls,friends,{view:'correction',overhead:siteReadyOverhead(s.site)}).placement;
 // Only chase a reachable edge just beyond the muzzle. A long flat wall
 // should never induce repeated steps backward to outrun a probe.
 const m=fit.muzzle,from={x:m.x,y:m.z},dx=Math.cos(yaw),dy=Math.sin(yaw);
 const reach=watch.mode==='track'&&watch.point?
   Math.min(22,(watch.point.x-from.x)*dx+(watch.point.y-from.y)*dy):22;
 const ray={a:from,b:{x:from.x+reach*dx,y:from.y+reach*dy}};
 let cornerBlocked=false;
 const blocked=(wall:{a:Pt;b:Pt})=>{
   if(!segmentsCross(ray,wall))return false;
   cornerBlocked=Math.min(pointToSegment(wall.a,ray),pointToSegment(wall.b,ray))<=WATCH_STEP_LIMIT;
   return true;
 };
 const laneBlocked=reach>0&&(world.walls.some(blocked)||s.doors.some(d=>blocked(doorLeafSegment(d))));
 return {...fit,cornerBlocked,laneBlocked};
}
export function watchCorrectionBodies(s:Session,a:TeamActor):FriendlySafetyBody[]{
 return s.operators.filter(o=>o!==a&&o.side===a.side&&o.health>0).map(safetyBodyFor)
  .concat(s.civilians.filter(c=>c.health>0&&distance(a.p,c.p)<52)
    .map(c=>safetyBodyFor({p:c.p,posture:'stand'})));
}
export function watchCorrectionReady(fit:ReturnType<typeof watchCorrectionPlacement>):boolean{
 return !fit.cornerBlocked&&!fit.blocked&&(!fit.carryOverride||fit.carryOverride==='ready')&&
   !fit.visualCompact&&!fit.progressiveReady&&(fit.shoulderPullback??0)<=1.2;
}
const watchLease=new WeakMap<TeamActor,{order:AimInstruction;revision:number;corner:boolean}>();
export function rememberWatchCorrection(s:Session,a:TeamActor,watch:AimInstruction,corner=false):void{
 a.fireRetreatWatch=watch;
 watchLease.set(a,{order:{...watch,point:watch.point&&{...watch.point}},revision:s.objectRevision,corner});
}
export function watchCorrectionStillUseful(s:Session,a:TeamActor,goal:Pt,world:SessionWorldGeometry):boolean{
 const watch=a.fireRetreatWatch;
 if(!watch)return true;
 const lease=watchLease.get(a),original=lease?.order;
 if(original&&(original.mode!==watch.mode||original.angle!==watch.angle||
   original.point?.x!==watch.point?.x||original.point?.y!==watch.point?.y))return false;
 const friends=watchCorrectionBodies(s,a);
 if(lease&&lease.revision!==s.objectRevision&&
    watchCorrectionReady(watchCorrectionPlacement(s,a,world,watch,a.p,friends)))return false;
 const fit=watchCorrectionPlacement(s,a,world,watch,goal,friends);
 return watchCorrectionReady(fit)&&(!lease?.corner||!fit.laneBlocked);
}
export type FireCorrectionStop='incapacitated'|'physical-action'|
 'authored-action'|'plan-changed'|'fire-policy'|'defensive-alarm'|
 'no-ammo'|'expired';

export function fireCorrectionStopReason(a:TeamActor,now:number,
 freshAlarm=false,contact?:Pick<TeamActor,'lastShotAt'|'targetId'|'combatChoice'|'aim'>):FireCorrectionStop|null{
 if(a.health<=0||a.surrendered)return 'incapacitated';
 if(a.traversal||a.traversalPending||a.squeeze||a.carryingId||
    a.treatmentActive||a.reload>0||a.flashUntil>now||
    (a.doorStunUntil??0)>now||a.pace==='run')
  return 'physical-action';
 const n=a.plan[0];
 // This tiny scalar is captured on commitment, not polled from a rebuilt
 // plan signature. Older recordings without it fall back to kind checks.
 if(a.fireRetreatPlanId!==undefined&&
    a.fireRetreatPlanId!==(n?.id??null))return 'plan-changed';
 // Editing the SAME node (dragging its destination, changing action)
 // also invalidates the optional footstep with only primitive compares.
 if(a.fireRetreatPlanKind!==undefined&&
    a.fireRetreatPlanKind!==(n?.kind??null))return 'plan-changed';
 const original=a.fireRetreatPlanPoint;
 if(original&&(!n||n.p.x!==original.x||n.p.y!==original.y))
  return 'plan-changed';
 if(n?.moveMode==='sprint'||n&&
    !['move','look','wait'].includes(n.kind))
  return 'authored-action';
 if(a.fireRetreatWatch){
  if(a.aimInstruction!==a.fireRetreatWatch||n?.kind==='move')return 'plan-changed';
  if(a.targetId!=null||a.firePolicy==='suppress')return 'fire-policy';
  return now>a.fireRetreatUntil?'expired':null;
 }
 if(a.side==='blue'&&(a.firePolicy==='hold'||
    a.firePolicy==='suppress'||a.firePolicy==='return'&&
      !defensiveContactEvidence(now,a,contact??{lastShotAt:-Infinity})))
  return 'fire-policy';
 if(a.side==='red'&&(a.alert==='retreat'||freshAlarm||
    a.combatChoice==='withdraw'))return 'defensive-alarm';
 if(a.magazine<=0)return 'no-ammo';
 if(now>a.fireRetreatUntil)return 'expired';
 return null;
}

/** Clearing the transient route never edits the authored PlanNode array. */
export function cancelFireCorrection(a:TeamActor):void{
 a.fireRetreatTarget=null;
 a.fireRetreatReason=null;
 a.fireRetreatPosture=false;
 a.fireRetreatWatch=null;watchLease.delete(a);
 a.fireRetreatPlanId=null;
 a.fireRetreatContactId=null;
 a.fireRetreatPlanPoint=null;
 a.fireRetreatPlanKind=null;
 a.nav=[];
}

/** Detect target changes at the ALREADY-PAID visible target-selection phase.
 * Never issue a second LOS scan just to police an optional corrective step.
 * Legacy recordings without a contact token retain the bounded lease.
 */
export function correctionContactChanged(a:TeamActor,
 confirmedContactId:string|null):boolean{
 return !!a.fireRetreatTarget&&(!!a.fireRetreatWatch&&confirmedContactId!==null||
   !!a.fireRetreatContactId&&a.fireRetreatContactId!==confirmedContactId);
}
