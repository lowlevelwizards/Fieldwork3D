import {DOOR_HAND_SECONDS,THROW_HAND_SECONDS,inActionWindow} from './breach-action-handoff.ts';
import {shieldIsHeld} from './breach-shield-state.ts';
/** Unified, time-sampled action windows and hand ownership.
 * The gameplay state determines whether an action exists. This reader is
 * presentation-only: it never consumes inventory or changes simulation.
 * One call per pose evaluation, shared by legacy/V3/V4 rig branches.
 */
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import {resolvePoseContactOwners,woundedHandGuard} from './breach-pose-contacts.ts';
import {doorGripWeight} from './breach-pose-door-hand.ts';
import {physicalContactWeight,resolvePhysicalContactPose}
 from './breach-physical-contact-anchor.ts';

export type PoseActionSource=Pick<OperatorPose,
 'seconds'|'lastThrowAt'|'lastDoorAt'|'doorPoint'|'doorMethod'|'doorGrip'|'physicalContact'|
 'reload'|'reloadDuration'|'reloadMode'|'weapon'|'treatmentActive'|
 'down'|'surrender'|'injury'|'hitRegion'|'aiming'|'firing'|'hitAge'|
 'lockpickActive'|'equipmentInteraction'|'shieldState'|'secondarySwitch'|'handheldLightHeld'>;
export function resolveOperatorActionState(
 p:PoseActionSource,downProgress:number,pushActive:boolean
){
 const treatmentActive=!!p.treatmentActive&&!p.down&&!p.surrender;
 const reloadActive=p.reload>0&&p.reloadDuration>0;
 const reloadProgress=reloadActive?
   Math.max(0,Math.min(1,1-p.reload/p.reloadDuration)):0;
 const reloadMode=p.reloadMode??(p.weapon==='shotgun'?'shells':'emergency');
 const throwAge=p.seconds-p.lastThrowAt;
 const throwActive=inActionWindow(throwAge,THROW_HAND_SECONDS);
 const doorAge=p.seconds-p.lastDoorAt;
 const anchorWeight=p.physicalContact?.intent==='door'||
   p.physicalContact?.intent==='tool'||p.physicalContact?.intent==='covering'||p.physicalContact?.intent==='environment'?
   physicalContactWeight(p.physicalContact,p.seconds):0;
 const gripWeight=anchorWeight>0?anchorWeight:
   doorGripWeight(p.doorGrip,p.seconds);
 const doorActive=gripWeight>0||
   (inActionWindow(doorAge,DOOR_HAND_SECONDS)&&!!p.doorPoint&&
   p.doorMethod!=='kick')||!!p.lockpickActive&&!!p.doorPoint;
 const woundedGuard=woundedHandGuard({down:p.down,injury:p.injury,
  hitRegion:p.hitRegion,aiming:p.aiming,firing:p.firing,
  hitAge:p.hitAge});
 // A GO-validated active flash order borrows the SAME throw hand ownership.
 // Reload, medical, down, damage guard and door interaction all outrank it.
 // A wedge action uses the same door order timer, not a second visual
 // "open" command. It may borrow the door hand while the tool is active,
 // unless an actual motor-owned door grip/physical contact owns that hand.
 const wedgeTool=!!p.equipmentInteraction&&p.equipmentInteraction.item==='wedge';
 const equipmentActive=!!p.equipmentInteraction&&!p.down&&!p.surrender&&
  !treatmentActive&&!reloadActive&&!throwActive&&!pushActive&&
  !woundedGuard&&!p.firing&&
  (!doorActive||(wedgeTool&&!p.doorGrip&&!p.physicalContact));
 const originalOwners=resolvePoseContactOwners({
   surrender:p.surrender,down:p.down,downProgress,
   treatmentActive,reloadActive,reloadProgress,reloadMode,
   throwActive:throwActive||equipmentActive,pushActive,woundedGuard,
   doorActive:doorActive&&!equipmentActive
 });
 const optionalSupport=p.physicalContact?.intent==='weapon-rest'||p.physicalContact?.intent==='brace'||p.physicalContact?.intent==='teammate';
 const occupied=p.handheldLightHeld||shieldIsHeld(p.shieldState??undefined)||equipmentActive;
 const physicalContact=optionalSupport&&occupied?null:resolvePhysicalContactPose(
   p.physicalContact,originalOwners,p.seconds);
 // Existing authored/medical/weapon actions outrank new surface contacts.
 // Only a valid, action-free support contact can borrow the support hand.
 const contactOwners=physicalContact&&originalOwners.action==='hold'&&
   physicalContact.contact.limb==='support-hand'?
   {...originalOwners,left:physicalContact.contact.intent==='brace'?
     'brace' as const:'teammate' as const}:originalOwners;
 const handOwners=shieldIsHeld(p.shieldState??undefined)&&!p.down&&!p.surrender?
   {...contactOwners,left:'shield' as const,right:(p.secondarySwitch?.fraction??0)>.08?'weapon' as const:'free' as const}:p.handheldLightHeld&&contactOwners.action==='hold'&&!physicalContact?
   {...contactOwners,left:'flashlight' as const}:contactOwners;
 return {treatmentActive,reloadActive,reloadProgress,reloadMode,
   throwAge,throwActive,doorAge,doorActive,gripWeight,woundedGuard,
   equipmentActive,
   handOwners,physicalContact,
   // Surface/teammate contacts are future A3.6/A3.7 actions. No new
   // action or world contact can be inferred from presentation alone.
   interactionWindow:!!p.treatmentActive||throwActive||doorActive||
     !!physicalContact};
}
