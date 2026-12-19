/** Single source of order activation, completion and cancellation.
 * Completed orders count as executed; blocked orders are discarded with
 * feedback so they cannot stall the remaining authored plan.
 */
import type {Session,TeamActor} from './breach-game.ts';
import {snapshotDoorInterruption,interruptedDoorApproachSide}
 from './breach-door-interruption.ts';
import type {PlanNode} from './breach-plan.ts';
import {copyPoint,targetAngle,type AimInstruction,angleDifference,interruptsWatch,clearsWatch} from './breach-plan.ts';
import {bodyClear} from './breach-navigation.ts';
import {pathFor} from './breach-plan-authoring.ts';
import type {Door,Pt} from './breach-core.ts';
const d=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);
export {rotate} from './breach-facing-authority.ts';
/** Aim targets are recomputed after EVERY movement tick, not on waypoint entry. */
export const READY_WALK_SCALE=.70;
export const PASSIVE_WEAPON_LEAD=.45;
/** Template gaze guides its own approach; it is not a player LOOK/WATCH. */
export function playerAimInstruction(instruction:AimInstruction|null|undefined):instruction is AimInstruction{
 return !!instruction&&instruction.mode!=='free'&&instruction.source!=='stack'&&instruction.source!=='entry';
}
export function boundedAttentionBearing(body:number,bearing:number):number{
 return body+Math.max(-PASSIVE_WEAPON_LEAD,Math.min(PASSIVE_WEAPON_LEAD,angleDifference(body,bearing)));
}
export function attentionInstructionHeading(instruction:AimInstruction|null,p:Pt,heading:number):number|null{
  if(!instruction)return null;
  if(instruction.mode==='free')return null;
  if(instruction.mode==='fixed')return instruction.angle??heading;
  if(!instruction.point||d(p,instruction.point)<2)return heading;
  return angle(p,instruction.point);
}
export function aimHeading(a:TeamActor):number|null{
 return a.pace==='run'?null:attentionInstructionHeading(a.aimInstruction,a.p,a.heading);
}
/** Attention is player-owned unless the existing danger response
 * is active. Fixed LOOK holds a heading; WATCH holds a world point.
 * No new reaction clock, target identity or independent aim state. */
export function authoredAttentionHeading(s:Session,a:TeamActor,observedDanger=false):number|null{
 if(a.side!=='blue'||a.pace==='run'||a.squeeze||a.traversal||a.traversalPending||a.transportContact||a.carryingId&&!a.transportArmed||
    observedDanger||a.suppression>=.10||s.seconds-a.lastHitAt<=3)return null;
 const n=a.plan[0];
 if(n?.kind==='look'&&n.aimLabel==='look'&&n.facing!==undefined&&d(a.p,n.p)<5)return n.facing;
 if(n?.kind==='look'&&n.aimMode==='track'&&n.aimPoint&&d(a.p,n.p)<5)return angle(a.p,n.aimPoint);
 if(!playerAimInstruction(a.aimInstruction))return null;
 if(n&&interruptsWatch(n,a.pace))return null;
 return aimHeading(a);
}
/** Read the direction the NPC controller already owns. A generic alert
 * or a cached watch point during travel is not a settled watch order. */
export function npcAttentionHeading(s:Session,a:TeamActor):number|null{
 const watch=a.watch;
 if(!watch||d(a.p,watch)<2||a.velocity>=10||a.pace==='run'||a.reload>0||
    a.traversal||a.traversalPending||a.squeeze||a.flashUntil>s.seconds||
    (a.doorStunUntil??0)>s.seconds||a.carryingId||a.fireRetreatTarget||
    (a.enemyDoorReaction?.until??0)>s.seconds)return null;
 const covering=a.alert==='cover'&&(!a.defense||d(a.p,a.defense)<=10);
 const posted=a.alert==='idle'&&a.encounterActivity==='watching'&&
   (a.encounterReadiness==='alerted'||a.encounterReadiness==='prepared');
 const orienting=a.alert==='suspicious'&&!!a.heard&&!a.contacted;
 return covering||posted||orienting?angle(a.p,orienting?a.heard!:watch):null;
}
export const AUTHORED_ATTENTION_SECTOR=.65;
/** Being assigned a sector is not the same as already looking at it. */
export function settledAttention(a:TeamActor,heading:number|null,bearing:number):'look'|'watch'|null{
 if(heading===null||Math.abs(angleDifference(a.heading,heading))>.38||
    Math.abs(angleDifference(heading,bearing))>=AUTHORED_ATTENTION_SECTOR)return null;
 if(a.side==='red')return a.alert==='suspicious'?'look':'watch';
 const n=a.plan[0];
 if(n?.kind==='look'&&d(a.p,n.p)<5){
  if(n.aimLabel==='look')return 'look';
  if(n.aimMode==='track')return n.stackDoorId&&n.aimLabel==='pie'?null:'watch';
 }
 if(!playerAimInstruction(a.aimInstruction))return null;
 return a.aimInstruction.mode==='track'?'watch':'look';
}
/** Only called for settled WATCH on a directly visible contact. Use the
 * actual world point, so contacts on the same bearing can differ in priority.
 * Keep part of the preparedness bonus for the rest of the watched sector. */
export function watchContactProximity(a:TeamActor,contact:Pt):number{
 const n=a.plan[0];
 const point=a.side==='red'?a.watch:
  n?.kind==='look'&&n.aimMode==='track'&&n.aimPoint&&d(a.p,n.p)<5?
   n.aimPoint:a.aimInstruction?.point;
 return point ? .5+.5*Math.max(0,1-d(point,contact)/120) : 1;
}
export function applyAimNode(a:TeamActor,n:PlanNode){
  // The clearing angle belongs to the OPTIONAL generated entry template.
  // A player's explicit persistent WATCH on the stack takes precedence
  // through arrival; merely reaching an entry MOVE must not cancel it.
  if(n.entryDoorId&&n.aimMode==='fixed'&&
     playerAimInstruction(a.aimInstruction))return;
  if(n.aimMode==='free')a.aimInstruction=null;
  else if(n.aimMode==='track'&&n.aimPoint)
    a.aimInstruction={mode:'track',point:copyPoint(n.aimPoint),
      // A player can change a stack waypoint into WATCH. Only the untouched
      // template's PIE-labelled stack pivot may yield to an entry sector.
      ...(n.stackDoorId&&n.aimLabel==='pie'?{source:'stack' as const}:{})};
  else if(n.aimMode==='fixed'&&n.facing!==undefined)
    a.aimInstruction={mode:'fixed',angle:n.facing,...(n.entryDoorId?{source:'entry' as const}:{})};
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
  const text=a.name+' '+reason+' · ORDER CANCELLED';
  notify(s,text);
  const noticeReason=n.kind==='door'&&reason==='DOOR LOCKED'?'door-open-locked':
    n.kind==='tool'&&n.toolMethod==='pick'?'pick-lock-failed':null;
  if(a.side==='blue'&&noticeReason){
    s.executionEvents.push({id:s.nextExecutionId++,t:s.seconds,actor:a.id,p:{...a.p},
      orderId:n.id,kind:'blocked',reason:noticeReason,text});
    if(s.executionEvents.length>240)s.executionEvents.shift();
  }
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
