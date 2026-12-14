/** Single source of order activation, completion and cancellation.
 * Completed orders count as executed; blocked orders are discarded with
 * feedback so they cannot stall the remaining authored plan.
 */
import type {Session,TeamActor} from './breach-game.ts';
import {snapshotDoorInterruption,interruptedDoorApproachSide}
 from './breach-door-interruption.ts';
import type {PlanNode} from './breach-plan.ts';
import {copyPoint,angleDifference,targetAngle,interruptsWatch,clearsWatch} from './breach-plan.ts';
import {bodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {pointToSegment,doorLeafSegment} from './breach-core.ts';
import {assessPivotFootClearance,selectPivotEpisode,committedPivotDelta}
 from './breach-pivot-episode.ts';
import {pathFor} from './breach-plan-authoring.ts';
import {claimFacing,type FacingOwner} from './breach-facing-authority.ts';
import type {Door,Pt} from './breach-core.ts';
const d=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function rotate(a:TeamActor,goal:number,dt:number,s?:Session,owner:FacingOwner='physical'){
  const delta=angleDifference(a.heading,goal);
  if(!Number.isFinite(delta))return false;
  dt=claimFacing(a,owner,goal,dt);
  if(dt<=0)return Math.abs(delta)<.075;
  // The near-180 decision is made once, on a REAL fixed simulation tick.
  // Every ordinary sub-180 turn still follows the shortest arc.
  let clearance={left:0,right:0};
  if(s&&a.velocity<8&&Math.abs(delta)>Math.PI-.22&&
     !a.pivotEpisode){
    const world=sessionWorldGeometry(s);
    clearance=assessPivotFootClearance(a.p,a.heading,p=>{
      if(!world.passable(p,2.4))return false;
      if(s.doors.some(d=>pointToSegment(p,doorLeafSegment(d))<2.7))
       return false;
      return !s.operators.some(other=>other!==a&&other.health>0&&
        Math.hypot(p.x-other.p.x,p.y-other.p.y)<7) &&
        !s.civilians.some(other=>other.health>0&&
        Math.hypot(p.x-other.p.x,p.y-other.p.y)<7);
    });
  }
  a.pivotEpisode=selectPivotEpisode(a.heading,goal,
    clearance,a.pivotEpisode??null);
  const chosen=committedPivotDelta(a.heading,goal,a.pivotEpisode);
  const speed=owner==='danger'?7.5:owner==='attention'?6:owner==='travel'?5.2:6;
  const turn=clamp(chosen,-dt*speed,dt*speed);
  a.heading+=turn;a.turning=Math.abs(chosen);
  if(Math.abs(angleDifference(a.heading,goal))<.075)
    a.pivotEpisode=null;
  return Math.abs(angleDifference(a.heading,goal))<.075;
}
/** Aim targets are recomputed after EVERY movement tick, not on waypoint entry. */
export function aimHeading(a:TeamActor):number|null{
  const instruction=a.aimInstruction;
  if(!instruction||a.pace==='run')return null;
  if(instruction.mode==='free')return null;
  if(instruction.mode==='fixed')return instruction.angle??a.heading;
  if(!instruction.point||d(a.p,instruction.point)<2)return a.heading;
  return angle(a.p,instruction.point);
}
/** Dispatch attention is player-owned unless the existing danger response
 * is active. LOOK settles at HERE, then releases on subsequent travel.
 * No new reaction clock, target identity or independent aim state. */
export function authoredAttentionHeading(s:Session,a:TeamActor,observedDanger=false):number|null{
 if(a.side!=='blue'||a.pace==='run'||a.haltOnContact||a.squeeze||a.traversal||a.traversalPending||a.transportContact||a.carryingId&&!a.transportArmed||
    observedDanger||a.suppression>=.10||s.seconds-a.lastHitAt<=3)return null;
 const n=a.plan[0];
 if(s.manualCloseout&&n?.kind==='look'&&n.aimLabel==='look'&&n.facing!==undefined&&d(a.p,n.p)<5)return n.facing;
 if(n?.kind==='look'&&n.aimMode==='track'&&n.aimPoint&&d(a.p,n.p)<5)return angle(a.p,n.aimPoint);
 if(a.aimInstruction?.source==='stack'||!a.aimInstruction||!s.manualCloseout&&a.aimInstruction.mode!=='track')return null;
 if(n&&interruptsWatch(n,a.pace))return null;
 if(a.aimInstruction.source==='look'&&n?.kind==='move')return null;
 return aimHeading(a);
}
export function applyAimNode(a:TeamActor,n:PlanNode){
  // The clearing angle belongs to the OPTIONAL generated entry template.
  // A player's explicit persistent WATCH on the stack takes precedence
  // through arrival; merely reaching an entry MOVE must not cancel it.
  if(n.entryDoorId&&n.aimMode==='fixed'&&
     a.aimInstruction?.mode==='track'&&
     a.aimInstruction.source!=='stack')return;
  if(n.aimMode==='free')a.aimInstruction=null;
  else if(n.aimMode==='track'&&n.aimPoint)
    a.aimInstruction={mode:'track',point:copyPoint(n.aimPoint),
      // A player can change a stack waypoint into WATCH. Only the untouched
      // template's PIE-labelled stack pivot may yield to an entry sector.
      ...(n.stackDoorId&&n.aimLabel==='pie'?{source:'stack' as const}:{})};
  else if(n.aimMode==='fixed'&&n.facing!==undefined)
    a.aimInstruction={mode:'fixed',angle:n.facing};
  else if(n.facing!==undefined)
    a.aimInstruction={mode:'fixed',angle:n.facing};
}
function retireCurrentOrder(a:TeamActor,completed:boolean){
  if(!a.plan.length)return;
  if(completed)a.completedOrders++;
  if(a.doorTraversal?.authoredOrderId===a.plan[0]?.id)
    a.doorTraversal=null;
  a.plan.shift();a.activeNode=-1;a.nav=[];a.autoSidestep=null;
  a.waitRemaining=0;
  a.actionTimer=0;a.transportContact=undefined;a.syncReady=null;a.pieIndex=0;
  a.orderIssue=null;a.motorPause=null;
  a.passageWaitSeconds=0;a.passageStallReported=false;pathFor(a);
}
export function completeOrder(a:TeamActor){retireCurrentOrder(a,true);}
/** A terminal failure drops only the matching active order, not the rest
 * of the plan. The warning remains in the event feed, while the next
 * order can activate on the following tick without requiring Undo.
 * Temporary movement delays and hit interruptions do not call this.
 */
export function failCurrentOrder(s:Session,a:TeamActor,n:PlanNode,reason:string,
 notify:(s:Session,text:string)=>void,physicalDoorId?:string){
  if(a.plan[0]?.id!==n.id)return; // A stale callback cannot skip the next order.
  // D3.16: a terminally cancelled order MUST remain distinguishable
  // from a successfully executed one after plan draining. It is not an
  // unresolved orderIssue (which belongs only to the currently held node).
  // The stale-node check above makes this exactly-once and replay-stable.
  if(a.side==='blue'){
    const doorId=physicalDoorId??n.doorId??n.entryDoorId;
    const witnessed=s.doors.find(d=>d.id===doorId);
    a.interruptedDoorPlan=snapshotDoorInterruption(
      n,a.plan,reason,s.seconds,physicalDoorId,
      a.interruptedDoorPlan??null,interruptedDoorApproachSide(witnessed,a.p));
  }
  a.failedOrders=(a.failedOrders??0)+1;
  a.lastFailedOrder={id:n.id,kind:n.kind,reason,at:s.seconds};
  notify(s,a.name+' '+reason+' · ORDER CANCELLED');
  a.velocity=0;
  retireCurrentOrder(a,false);
}
export function clearCurrentOrderIssue(a:TeamActor){a.orderIssue=null;}

export function beginOrder(a:TeamActor,n:PlanNode,doors:Door[]):void{
 if(a.activeNode===n.id)return;
 a.activeNode=n.id;a.nav=[];a.autoSidestep=null;
 a.waitRemaining=0;a.actionTimer=0;
 a.orderIssue=null;
 if(clearsWatch(n,a.pace)||a.aimInstruction?.source==='stack'&&interruptsWatch(n,a.pace))a.aimInstruction=null;
 if(bodyClear(a.p,doors)){
   a.squeeze=false;a.squeezeTime=0;
 }
 a.pieIndex=0;
}
