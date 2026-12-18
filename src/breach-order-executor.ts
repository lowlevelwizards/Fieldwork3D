import {cancelShieldTransition,shieldAllowsTask} from './breach-shield-state.ts';
import {isTransportRelease,transportOrderAllowed} from './breach-transport-gameplay.ts';
import {advanceGroundRecovery} from './breach-grounded-primary.ts';
import {defensiveContactEvidence} from './breach-fire-urgency.ts';
import {beginRetentionTick,restoreTemporarySidearm} from './breach-weapon-retention-live.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {fireCorrectionStopReason,correctionMotorClear,cancelFireCorrection,watchCorrectionStillUseful}
 from './breach-fire-recovery-policy.ts';
/** Stage 8: one fixed-tick tactical order dispatcher.
 * Branch priority is exactly the former breach-game.runOrders priority:
 * traversal -> defensive movement -> contact -> node activation -> special
 * interactions -> movement/aim -> wait/sync/reload/flash -> door.
 * The engine still owns the authoritative step and all world effects.
 */
import type {Session,TeamActor} from './breach-game.ts';
import {type Pt} from './breach-core.ts';
import {bodyClear} from './breach-navigation.ts';
import {releaseTransport} from './breach-transport-custody.ts';
import {dropCivilianCustody} from './breach-civilian-transport.ts';
import {advanceWaitOrder} from './breach-order-wait.ts';
import {executeTacticalUtilityOrder,type UtilityOrderHooks}
 from './breach-order-utility.ts';
import {beginOrder,completeOrder,rotate,aimHeading,authoredAttentionHeading,
 failCurrentOrder,clearCurrentOrderIssue} from './breach-order-lifecycle.ts';
import {createEntryOrderHandler} from './breach-order-entry.ts';
import {createMedicalOrderHandler} from './breach-order-medical.ts';
import {createInteractionOrderHandler} from './breach-order-interactions.ts';
import {createMovementOrderHandler} from './breach-order-movement.ts';
import {createDoorOrderHandler} from './breach-order-door.ts';
import {targetAngle} from './breach-plan.ts';
import {physicalFacingBusy} from './breach-facing-authority.ts';
import {incomingHitFacing,hitFacingInterrupted}
 from './breach-combat-reactions.ts';
import type {OrderExecutionPort} from './breach-order-execution-port.ts';
const d=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);
export function createOrderExecutor(port:OrderExecutionPort){
 const executeEntryOrder=createEntryOrderHandler(port);
 const executeMedicalOrder=createMedicalOrderHandler(port);
 const executeInteractionOrder=createInteractionOrderHandler(port);
 const executeMovementOrder=createMovementOrderHandler(port);
 const executeDoorOrder=createDoorOrderHandler(port);
 const utilityHooks:UtilityOrderHooks={
   pop:completeOrder,notify:port.notify,beginReload:port.beginReload,
   fail:(s,a,n,reason)=>failCurrentOrder(s,a,n,reason,port.notify),
   clearIssue:clearCurrentOrderIssue,rotate,battleEvent:port.battleEvent
 };
 return function runOrders(s:Session,a:TeamActor,dt:number,
  profile?:((section:string,elapsedMs:number)=>void)):void{
  // Player-authored positions are sacred. Traffic steering only moves the
  // actor who requested movement, never a stationary friend or held stack.
  beginRetentionTick(a,dt);
  const n=a.plan[0];
  if(a.shieldState?.transition&&(n?.interaction!=='shield-control'||a.shieldState.transition.orderId!==n?.id||a.health<=0||a.surrendered))
    a.shieldState=cancelShieldTransition(a.shieldState);
  if(a.transportContact&&(a.transportContact.order!==n?.id||a.health<=0||a.surrendered))
    a.transportContact=undefined;
  if(n&&a.primaryPlacement?.kind==='place'&&a.primaryPlacement.order===n.id&&a.primaryPlacement.elapsed>2.2){
    a.primaryPlacement=undefined;
    failCurrentOrder(s,a,n,'NO CLEAR FLOOR SPACE FOR PRIMARY',port.notify);return;
  }
  if(advanceGroundRecovery(s,a,dt))return;
   if(restoreTemporarySidearm(a,dt))return;
  a.motorPause=null;
  // An airborne crossing must reach a verified landing before combat pause,
  // waypoint completion, or fresh orders can resume.
  if(a.traversal){
   const start=profile?performance.now():0;
   port.advanceTraversal(a,s,dt);
   if(profile)profile('traversal',performance.now()-start);
   return;
  }
  // A short, validated muzzle-clearance step never edits the player's plan.
  // Complete or expire it before resuming the original waypoint motor.
  if(a.carryingId&&a.fireRetreatTarget)cancelFireCorrection(a);
  if(a.fireRetreatTarget){
    const goal=a.fireRetreatTarget;
    // Higher-priority player actions and edited orders cancel optional
    // footwork BEFORE any swept geometry test or route acquisition.
    // The already-committed correction has a bounded contact token. Only
    // this exceptional path looks up its existing target; no idle scan.
    const contact=a.firePolicy==='return'&&a.fireRetreatContactId?
      s.operators.find(e=>e.id===a.fireRetreatContactId&&e.side==='red'&&e.health>0&&!e.surrendered):undefined;
    const world=sessionWorldGeometry(s);
    if(fireCorrectionStopReason(a,s.seconds,false,contact)||d(a.p,goal)<.9||
       !correctionMotorClear(a,goal,s,world)||!watchCorrectionStillUseful(s,a,goal,world)){
      cancelFireCorrection(a);
    }else{
      port.approach(a,goal,dt,s,.64);
      const held=aimHeading(a);
      if(held!==null&&!physicalFacingBusy(a))rotate(a,held,dt,s,'attention');
      return;
    }
  }
  // A confirmed visible threat can temporarily interrupt authored attention.
  // This is reactive execution only; it never modifies the player's plan.
  const threatStart=profile?performance.now():0;
  // An allocation-free scan preserves filter order, exact Euclidean
  // ranking and the original roster-order tie break of stable Array.sort.
  // Still evaluate each living red's confirmed sight exactly once.
  let visibleThreat:TeamActor|undefined,nearestDistance=Infinity;
  let defensiveThreat:TeamActor|undefined,defensiveDistance=Infinity;
  let retainedThreat:TeamActor|undefined;
  for(const e of s.operators){
    if(e.side!=='red'||e.health<=0||e.surrendered||
       !port.inSight(a,e,s))continue;
    const distance=d(a.p,e.p);
    if(e.id===a.targetId)retainedThreat=e;
    if((a.firePolicy==='return'||s.manualCloseout&&a.firePolicy==='engage')&&distance<defensiveDistance&&defensiveContactEvidence(s.seconds,a,e)){
      defensiveThreat=e;defensiveDistance=distance;
    }
    if(!visibleThreat||distance<nearestDistance){
      visibleThreat=e;nearestDistance=distance;
    }
  }
  const hitAge=s.seconds-a.lastHitAt;
  const recentHit=hitAge>=.16&&hitAge<=1.2&&!defensiveThreat?
    incomingHitFacing(a.heading,a.lastHitYaw,hitAge,{busy:hitFacingInterrupted(a,s.seconds),retainAligned:true}):null;
  const observedDanger=!!defensiveThreat||recentHit!==null;
  if(defensiveThreat)visibleThreat=defensiveThreat;
  // Preserve a recognized contact across adjacent ticks instead of chasing
  // the closest silhouette when the firing system already owns a target.
  else if(retainedThreat)visibleThreat=retainedThreat;
  if(authoredAttentionHeading(s,a,observedDanger||!!(a.haltOnContact&&visibleThreat))!==null)visibleThreat=undefined;
  if(profile)profile('threat-scan',performance.now()-threatStart);
  const orderStart=profile?performance.now():0;
  // One measured scope encloses every early return from authored-order
  // execution. It reports elapsed order CPU without editing a plan or
  // interrupting traversal, collision, or door decisions.
  try{
  if(a.carryingId&&!a.transportLatched&&
     (n?.kind!=='evacuate'||n.patientId!==a.carryingId)&&
     (n?.interaction!=='release-civilian'||n.objectId!==a.carryingId)&&
     (n?.interaction!=='release-capture-target'||n.objectId!==a.carryingId)){
    const civil=s.civilians.find(c=>c.id===a.carryingId);
    if(civil)dropCivilianCustody(civil,a);
    else releaseTransport(a,s.operators.find(o=>o.id===a.carryingId));
  }
  if(a.haltOnContact&&!physicalFacingBusy(a)&&!isTransportRelease(n,a.carryingId)){
    const threat=visibleThreat;
    if(threat){
      a.motorPause='contact';
      a.velocity=0;rotate(a,angle(a.p,threat.p),dt,s,'danger');return;
    }
  }
  if(!n||a.health<=0){
    if(a.squeeze&&bodyClear(a.p,s.doors)){
      a.squeeze=false;a.squeezeTime=0;
    }
    a.velocity=Math.max(0,a.velocity-dt*160);
    // The same danger/attention precedence governs idle and active orders.
    const held=defensiveThreat?angle(a.p,defensiveThreat.p):
      recentHit??(visibleThreat?angle(a.p,visibleThreat.p):aimHeading(a));
    if(a.health>0&&held!==null&&!a.squeeze&&(!a.carryingId||a.transportArmed))rotate(a,held,dt,s,observedDanger||visibleThreat?'danger':'attention');
    return;
  }
  beginOrder(a,n,s.doors);
  if(a.shieldState&&n.interaction!=='shield-control'){
    const voice=n.kind==='interact'&&['challenge-suspect','escort-suspect','approach-suspect','stop-escorting-suspect','follow-civilian','stop-following-civilian','evacuate-civilian','approach-civilian','down-civilian','reassure-civilian'].includes(n.interaction??'');
    const task=n.kind==='switch-weapon'?(n.weaponHand==='primary'?'primary':'sidearm'):
      n.kind==='reload'?'reload':n.kind==='evacuate'?'transport':
      voice?'voice':['tool','flash','interact','door','treat','recover-medical'].includes(n.kind)?'two-hand':'move';
    if(!shieldAllowsTask(a.shieldState,task)){
      failCurrentOrder(s,a,n,'SHIELD OCCUPIES HAND · SET DOWN FIRST',port.notify);return;
    }
  }
  if(a.carryingId&&!transportOrderAllowed(n,a.carryingId,s.doors)){
    failCurrentOrder(s,a,n,'HANDS OCCUPIED · SET DOWN CASUALTY FIRST',port.notify);return;
  }

   if(executeEntryOrder(s,a,n,dt))return;
   if(executeMedicalOrder(s,a,n,dt))return;
   if(executeInteractionOrder(s,a,n,dt))return;
   if(executeMovementOrder(s,a,n,dt,visibleThreat,profile,defensiveThreat?null:recentHit,!!defensiveThreat))return;
   if(n.kind==='holdClear'||n.kind==='wait'){
     advanceWaitOrder(s,a,n,dt,port.inSight,port.notify,completeOrder);return;
   }
   if(executeTacticalUtilityOrder(s,a,n,dt,utilityHooks))return;
   executeDoorOrder(s,a,n,dt);
  }finally{
   if(profile)profile('orders',performance.now()-orderStart);
  }
 };
}
