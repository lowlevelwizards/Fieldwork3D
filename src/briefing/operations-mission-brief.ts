/** Compact Operations overview. Inputs are briefing facts, never actor or map
 * truth. Served by both offer review and the existing in-mission briefing. */
import {HOLD_OBJECTIVE_SECONDS,operationBrief,type OperationKind} from '../breach-operations.ts';
import type {ObjectiveIntelLevel} from '../breach-objective-intel.ts';
import type {BriefingStep} from './briefing-view-model.ts';

type MissionOrders={
 objective:string;complication:string;condition:string;
 steps:readonly [BriefingStep,BriefingStep,BriefingStep];
};
const exfil:BriefingStep={action:'EXTRACT',detail:'Account for the squad'};
const orders:Record<OperationKind,MissionOrders>={
 intel:{
  objective:'Recover the intelligence package and bring it to extraction.',
  complication:'No full sweep required. If the carrier goes down before delivery, recover the dropped package.',
  condition:'Deliver the physical package at extraction; collecting it is not enough.',
  steps:[{action:'LOCATE',detail:'Find the package'},{action:'DELIVER',detail:'Bring it to the exit'},exfil],
 },
 rescue:{
  objective:'Get the designated person to extraction alive.',
  complication:'Escort them or transport them if they cannot walk. Withdrawing without them forfeits the rescue.',
  condition:'The person must be handed off at extraction. Finding them does not complete the rescue.',
  steps:[{action:'CONTACT',detail:'Secure or assist'},{action:'EVACUATE',detail:'Escort, drag or carry'},exfil],
 },
 hold:{
  objective:`Control the designated area for ${HOLD_OBJECTIVE_SECONDS} uncontested seconds, then extract.`,
  complication:'Progress falls if the squad leaves the area or active opposition contests it. A full sweep is not required.',
  condition:`Keep an operator in the hold area until ${HOLD_OBJECTIVE_SECONDS} seconds of control are recorded.`,
  steps:[{action:'OCCUPY',detail:'Reach the hold area'},{action:'HOLD',detail:`${HOLD_OBJECTIVE_SECONDS} sec uncontested`},exfil],
 },
 clear:{
  objective:operationBrief('clear').objective,complication:'Reaching the objective alone does not complete site security.',
  condition:operationBrief('clear').condition,
  steps:[{action:'CLEAR',detail:'Resolve active threats'},{action:'SECURE',detail:'Reach the objective'},exfil],
 },
 capture:{
  objective:'Take the designated target alive and bring them to extraction.',
  complication:'Restrain a compliant captive; a wounded captive may need treatment and transport.',
  condition:'A living captive must be delivered at the exit; custody inside the site is not enough.',
  steps:[{action:'CONTACT',detail:'Locate the target'},{action:'EVACUATE',detail:'Secure and transport'},exfil],
 },
};
export function operationsMissionBrief(kind:OperationKind,intel:ObjectiveIntelLevel,missingOperator=false){
 const mission=missingOperator?{
  objective:'Recover the missing operator and bring them to extraction.',
  complication:'Drag or carry the operator out. Their medical fate is unconfirmed.',
  condition:'Physically hand off the designated operator at extraction.',
  steps:[{action:'LOCATE',detail:'Find the operator'},{action:'EVACUATE',detail:'Drag or carry'},exfil] as const,
 }:orders[kind];
 return {...mission,unknown:({
  unknown:'Objective location unknown. Opposition positions are not confirmed.',
  approximate:'Only the general objective area is known. The exact location and opposition positions are not confirmed.',
  confirmed:'Objective room confirmed. Opposition positions are not confirmed.',
 } as const)[intel]};
}
