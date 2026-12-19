import {prepareHandsFree} from './breach-weapon-retention-live.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {lockpickContactCandidate,lockpickContactHeading,lockpickStanceClear} from './breach-lockpick-contact.ts';
import {STANDARD_MOTOR_ARRIVAL} from './breach-motor-local-detour.ts';
import {releasePhysicalContact} from './breach-physical-contact-anchor.ts';
/** Stage 8: authored door-tool use and access/lock/latch timings.
 * This consumes a node only on real successful completion.
 */
import type {Session,TeamActor} from './breach-game.ts';
import type {PlanNode} from './breach-plan.ts';
import {doorCenter,type Pt} from './breach-core.ts';
import {doorReachable,doorApproach,lockpickReachable,lockpickApproach,markDoorLatchFailed}
 from './breach-door.ts';
import {emptyInformation,markLocation,recordInspection,inspectionClue,MARK_SECONDS,MAX_INFORMATION_MARKERS} from './breach-information.ts';
import {rememberDoorObservation} from './breach-intel.ts';
import {entryToolVerdict} from './breach-entry-tools.ts';
import {canUseEntryTool} from './equipment-entry-tools.ts';
import {quoteDeployedFieldUse,spendDeployedFieldItem,restoreDeployedWedge}
 from './equipment-deployed-field-use.ts';
import {deployedEquipmentAccess} from './equipment-unified-deployed.ts';
import {targetAngle} from './breach-plan.ts';
import {completeOrder,rotate,clearCurrentOrderIssue,
 failCurrentOrder as failOrder} from './breach-order-lifecycle.ts';
import type {OrderExecutionPort} from './breach-order-execution-port.ts';
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);
const pop=completeOrder;
/** A corrective handle step is bounded exactly like manual door approach.
 * An unreachable lock must fail its active order rather than reissuing
 * the same correction forever. No authored waypoint is inserted. */
export function entryCorrectionEligible(
 actor:Pick<TeamActor,'blockedTime'|'recoveryAttempts'>,
 from:Pt,to:Pt):boolean{
 const distance=Math.hypot(from.x-to.x,from.y-to.y);
 return distance>2&&distance<75&&actor.blockedTime<3.5&&
  actor.recoveryAttempts<5;
}
export function createEntryOrderHandler(port:OrderExecutionPort){
 const {approach,notify,hear,battleEvent}=port;
 // Fixed-time, actor/order-scoped guard. Preparation or correction can
 // fail without consuming subsequent orders or falsely unlocking the door.
 const pickDeadline=new WeakMap<TeamActor,{id:number;elapsed:number;
   target?:Pt|null;best:number;stalled:number;retried:boolean}>();
 const failCurrentOrder=(s:Session,a:TeamActor,n:PlanNode,reason:string)=>
  failOrder(s,a,n,reason,port.notify);
 return function executeEntryOrder(s:Session,a:TeamActor,n:PlanNode,dt:number):boolean{
  if(n.kind==='tool'){
    if(n.toolMethod==='mark-location'){
      const field=quoteDeployedFieldUse(a,'chem-light');
      if(a.side!=='blue'||a.health<=0||!Number.isFinite(a.p.x)||!Number.isFinite(a.p.y)||!field.available||(s.intel.information?.markers.length??0)>=MAX_INFORMATION_MARKERS){
        failCurrentOrder(s,a,n,'MARKER UNAVAILABLE');return true;
      }
      if(Math.hypot(a.p.x-n.p.x,a.p.y-n.p.y)>12){failCurrentOrder(s,a,n,'MARKER LOCATION NOT REACHED');return true;}
      a.velocity=0;
      if(s.seconds-a.lastHitAt<.35){a.actionTimer=0;return true;}
      a.actionTimer+=dt;
      if(a.actionTimer<MARK_SECONDS+field.accessSeconds)return true;
      if(!spendDeployedFieldItem(a,'chem-light')){failCurrentOrder(s,a,n,'MARKER UNAVAILABLE');return true;}
      markLocation(s.intel.information??=emptyInformation(),{id:s.nextEffectId++,authorId:a.id,at:s.seconds,p:a.p});
      notify(s,a.name+' LOCATION MARKED');battleEvent(s,'interaction',a,a.p,'LOCATION MARKED',{equipmentReceipt:{id:'chem-light',kind:'spent'}});pop(a);return true;
    }
    const door=s.doors.find(door=>door.id===n.doorId);
    const method=n.toolMethod;
    const field=method==='wedge'?quoteDeployedFieldUse(a,'wedge'):method==='prepare-charge'?quoteDeployedFieldUse(a,'door-charge'):null;
    if(!door||!method||!canUseEntryTool(a.equipment,method)||
       (field&&!field.available)){
      failCurrentOrder(s,a,n,'ENTRY TOOL UNAVAILABLE');return true;
    }
    if(method==='pick'){
      let attempt=pickDeadline.get(a);
      if(!attempt||attempt.id!==n.id){
        attempt={id:n.id,elapsed:0,best:Infinity,stalled:0,retried:false};
        pickDeadline.set(a,attempt);
      }
      const release=()=>{
        if(a.physicalContact?.intent==='tool'&&a.physicalContact.releasedAt===null)
          a.physicalContact=releasePhysicalContact(a.physicalContact,s.seconds);
      };
      const fail=(reason:string)=>{
        release();pickDeadline.delete(a);failCurrentOrder(s,a,n,reason);return true;
      };
      attempt.elapsed+=dt;
      if(attempt.elapsed>15)return fail('LOCKPICK INTERRUPTED · RETRY');
      // Only report changed lock state once the operator reaches the door.
      const verdict=doorReachable(a.p,door)?entryToolVerdict(door,method,a.p):null;
      if(verdict&&!verdict.allowed)return fail('PICK LOCK BLOCKED · '+verdict.reason);
      if(s.seconds-a.lastHitAt<.35){release();a.actionTimer=0;a.velocity=0;return true;}
      const stage=(exclude?:Pt)=>{
        attempt.target=lockpickApproach(a.p,door,sessionWorldGeometry(s),s.doors,
          exclude,p=>lockpickStanceClear(s,a,door,p));
        attempt.stalled=0;attempt.best=Infinity;
        return !!attempt.target;
      };
      const retry=()=>{
        if(attempt.retried)return false;
        attempt.retried=true;
        return stage(attempt.target??a.p);
      };
      const distanceTo=(p:Pt)=>Math.hypot(a.p.x-p.x,a.p.y-p.y);
      if((attempt.target&&distanceTo(attempt.target)>=STANDARD_MOTOR_ARRIVAL)||
         !verdict||!lockpickReachable(a.p,door)||(!attempt.target&&!lockpickStanceClear(s,a,door,a.p)&&
           a.physicalContact?.intent!=='tool')){
        release();a.actionTimer=0;
        if(!attempt.target&&!stage())return fail('PICK LOCK CANNOT REACH HANDLE');
        const target=attempt.target!;
        const distance=distanceTo(target);
        if(distance<attempt.best-.25){attempt.best=distance;attempt.stalled=0;}
        else attempt.stalled+=dt;
        if(attempt.stalled>=.85||!entryCorrectionEligible(a,a.p,target)){
          if(!retry())return fail('PICK LOCK APPROACH BLOCKED');
          return true;
        }
        clearCurrentOrderIssue(a);approach(a,target,dt,s,.60);return true;
      }
      clearCurrentOrderIssue(a);a.velocity=0;
      rotate(a,lockpickContactHeading(a.p,door),dt,s,'physical');
      // Don't set the primary down until a real handle fit exists.
      const contact=lockpickContactCandidate(s,a,door,a.physicalContact);
      if(!contact){
        release();a.actionTimer=0;
        if(a.reload>0||a.secondaryReload||a.treatmentActive)return true;
        attempt.stalled+=dt;
        if(attempt.stalled>=.85&&!retry())return fail('PICK LOCK CANNOT REACH HANDLE');
        return true;
      }
      attempt.stalled=0;
      if(!prepareHandsFree(a,dt,s))return true;
      a.physicalContact=contact;
      if(a.actionTimer===0){a.lastDoorAt=s.seconds;a.lastDoorId=door.id;a.lastDoorMethod='open';}
      // Fixed-tick contact settling precedes work; no render-only clock.
      if(s.seconds-contact.startedAt<.24)return true;
      a.actionTimer+=dt;
      if(a.actionTimer<verdict.seconds)return true;
      door.locked=false; // OPEN remains a separate order.
      release();pickDeadline.delete(a);
      if(a.side==='blue'&&s.intel)rememberDoorObservation(s.intel,door,s.seconds);
      s.objectRevision++;
      hear(s,doorCenter(door),verdict.noise,method);
      const label=door.id+' PICK · UNLOCKED';
      notify(s,label);battleEvent(s,'door',a,doorCenter(door),label);pop(a);
      return true;
    }
    if(!doorReachable(a.p,door)){
      const approachPoint=doorApproach(a.p,door,sessionWorldGeometry(s),[],0,s.doors);
      if(approachPoint&&entryCorrectionEligible(a,a.p,approachPoint)){
        clearCurrentOrderIssue(a);approach(a,approachPoint,dt,s,.60);
      }else failCurrentOrder(s,a,n,'ENTRY TOOL CANNOT REACH');
      return true;
    }
    const verdict=entryToolVerdict(door,method,a.p);
    if(!verdict.allowed){
      failCurrentOrder(s,a,n,'ENTRY TOOL BLOCKED · '+verdict.reason);return true;
    }
    clearCurrentOrderIssue(a);a.velocity=0;rotate(a,angle(a.p,doorCenter(door)),dt);
    if(method!=='wedge'&&method!=='unwedge'&&!prepareHandsFree(a,dt,s))return true;
    if(a.actionTimer===0&&method!=='inspect'){a.lastDoorAt=s.seconds;a.lastDoorId=door.id;
      a.lastDoorMethod='open';}
    // Tool retrieval from a backpack or inaccessible overflow is slower
    // than a belt mount. Wedge removal still uses the required tool.
    const access=field?field.accessSeconds:
      method==='unwedge'||method==='activate-charge'?0:deployedEquipmentAccess(a,'utility');
    if((a.unifiedCarry||method==='inspect')&&!Number.isFinite(access)){failCurrentOrder(s,a,n,'ENTRY TOOL STORAGE UNAVAILABLE');return true;}
    // A hit interrupts fine hand manipulation without consuming a tool.
    if((method==='prepare-charge'||method==='activate-charge'||method==='inspect')&&s.seconds-a.lastHitAt<.35){
      a.actionTimer=0;return true;
    }
    a.actionTimer+=dt;
    if(a.actionTimer<verdict.seconds+(Number.isFinite(access)?access:0))return true;
    let recovered=false;
    if(method==='inspect'){
      if(a.side!=='blue'){failCurrentOrder(s,a,n,'INSPECTION UNAVAILABLE');return true;}
      const clue=inspectionClue(s.site,door);
      recordInspection(s.intel.information??=emptyInformation(),{doorId:door.id,authorId:a.id,at:s.seconds,p:doorCenter(door),clue});
      notify(s,a.name+' INSPECTION · '+clue);battleEvent(s,'interaction',a,doorCenter(door),'INSPECTION · '+clue);
      pop(a);return true;
    }else if(method==='prepare-charge'){
      if(!spendDeployedFieldItem(a,'door-charge')){failCurrentOrder(s,a,n,'UTILITY UNAVAILABLE');return true;}
      door.chargePrepared=true;
    }else if(method==='activate-charge'){
      // Abstract game-state transition only. No explosive physics or injury model.
      markDoorLatchFailed(door);door.openedAt=s.seconds;
    }else if(method==='wedge'){
      if(!spendDeployedFieldItem(a,'wedge')){
        failCurrentOrder(s,a,n,'ENTRY TOOL UNAVAILABLE');return true;
      }
      door.wedged=true;door.wedgeOwnerId=a.id;
    }else if(method==='unwedge'){
      door.wedged=false;
      // The person actually retrieving the wedge may keep it, only when
      // their carried wedge tool and physical pouch still have room.
      // Never teleport an item back to a distant original owner.
      recovered=restoreDeployedWedge(a);
      door.wedgeOwnerId=undefined;
    }
    else{
      door.latchIntegrity=Math.max(-1,(door.latchIntegrity??1)-verdict.damage);
      if((door.latchIntegrity??0)<=0){
        markDoorLatchFailed(door);door.openedAt=s.seconds;
      }
    }
    if(a.side==='blue'&&s.intel)rememberDoorObservation(s.intel,door,s.seconds);
    s.objectRevision++;
    if(verdict.noise>0)hear(s,doorCenter(door),verdict.noise,method);
    const label=method==='prepare-charge'?'UTILITY PREPARED':method==='activate-charge'?'UTILITY COMPLETE':method.toUpperCase()+(
      door.open?' · FORCED OPEN':
      method==='wedge'?' · SECURED':method==='unwedge'?(recovered?' · RECOVERED':' · REMOVED / NO CARRY SPACE'):
      ' · LATCH DAMAGED');
    notify(s,door.id+' '+label);battleEvent(s,'door',a,doorCenter(door),door.id+' '+label,method==='prepare-charge'?{equipmentReceipt:{id:'door-charge',kind:'spent'}}:method==='wedge'?{equipmentReceipt:{id:'wedge',kind:'spent'}}:method==='unwedge'&&recovered?{equipmentReceipt:{id:'wedge',kind:'recovered'}}:undefined);
    pop(a);return true;
  }

 return false;
 };
}
