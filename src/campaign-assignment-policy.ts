/** Shared mission policy and immutable assignment snapshot. Only the authored
 * Operations profile is enabled here. Other modes can adopt the same selector
 * and knobs without changing world, objective, or settlement owners. */
import type {Contract} from './campaign-state.ts';
import type {OperationKind} from './breach-operations.ts';
import type {BuildingArchetype} from './breach-site.ts';
import type {IncidentDefinition} from './briefing/briefing-types.ts';
import {OPERATIONS_ASSIGNMENTS} from './briefing/operations-assignment-catalog.ts';
import {assignmentHash,selectCampaignAssignment} from './campaign-assignment-selection.ts';
import {campaignEnvironment,operationEnvironmentLabel,type OperationEnvironment,type EnvironmentWeights} from './equipment-operation-environment.ts';
export type AssignmentBand='opening'|'established'|'veteran';
export type CampaignAssignmentV1=Readonly<{version:1;profile:'operations';incidentId:string;archetype:BuildingArchetype;band:AssignmentBand;environment:OperationEnvironment;hostileLimit:number}>;
export type AssignmentSettings=Readonly<{maxRisk:1|2|3;expandedChance:number;hostileLimit:number;environment:EnvironmentWeights;window:number}>;
export const ASSIGNMENT_SETTINGS:Readonly<Record<AssignmentBand,AssignmentSettings>>={
 opening:{maxRisk:2,expandedChance:0,hostileLimit:4,environment:{night:.08,evening:.22,failure:.06,deliberate:0},window:4},
 established:{maxRisk:3,expandedChance:.20,hostileLimit:7,environment:{night:.20,evening:.25,failure:.14,deliberate:.08},window:3},
 veteran:{maxRisk:3,expandedChance:.35,hostileLimit:10,environment:{night:.35,evening:.22,failure:.23,deliberate:.18},window:3}
};
/** Settings are data; the same authoring/selection service can consume another
 * profile when a playable Wasteland or sandbox assignment pool is authored. */
export type AssignmentProfile=Readonly<{definitions:readonly IncidentDefinition[];settings:Readonly<Record<AssignmentBand,AssignmentSettings>>;forceContext:'military'|'civilian'|'survival';routineEnvironment:EnvironmentWeights;reward:Readonly<{base:number;perRisk:number;expanded:number}>}>;
export const ASSIGNMENT_PROFILES=Object.freeze({operations:{definitions:OPERATIONS_ASSIGNMENTS,settings:ASSIGNMENT_SETTINGS,forceContext:'military',routineEnvironment:{night:0,evening:.22,failure:0,deliberate:0},reward:{base:240,perRisk:230,expanded:120}}} satisfies Record<string,AssignmentProfile>);
export type AssignmentProfileId=keyof typeof ASSIGNMENT_PROFILES;
export const assignmentBand=(tier:number):AssignmentBand=>tier<3?'opening':tier<5?'established':'veteran';
const sample=(seed:number,salt:number)=>assignmentHash(seed^salt)/0x100000000;
export function assignAuthoredCampaignContract(contract:Contract,profileId:AssignmentProfileId,band:AssignmentBand,recent:readonly Contract[],day:number,routine=false,preferredIncidentId?:string):Contract{
 if(contract.assignment||contract.recoveryOperatorId)return contract;
 const profile:AssignmentProfile=ASSIGNMENT_PROFILES[profileId];
 const selected=selectCampaignAssignment(contract,preferredIncidentId?profile.definitions.filter(d=>d.id===preferredIncidentId):profile.definitions,recent.flatMap(k=>k.assignment?.profile===profileId?[k.assignment.incidentId]:[]));
 const settings=profile.settings[routine?'opening':band];
 const actualBand=routine?'opening':band;
 const risk=Math.min(settings.maxRisk,routine?1:contract.risk) as 1|2|3;
 const scale=sample(contract.seed,0x11734)<settings.expandedChance?'expanded':'standard';
 const environment=campaignEnvironment(contract.seed,profile.forceContext,undefined,undefined,undefined,routine?profile.routineEnvironment:settings.environment);
 const assignment:CampaignAssignmentV1={version:1,profile:profileId,incidentId:selected.definition.id,archetype:selected.archetype,band:actualBand,environment,hostileLimit:settings.hostileLimit};
 return {...contract,assignment,risk,scale,title:selected.definition.name,
  description:selected.definition.leads[0]+' '+selected.definition.contexts[0]+(contract.followUpOf?' This order follows a previous assignment.':''),
  reward:profile.reward.base+risk*profile.reward.perRisk+(scale==='expanded'?profile.reward.expanded:0),deadline:day+settings.window+(sample(contract.seed,0x7882)<.5?1:0),
  intel:routine?'floor-plan':contract.intel};
}
export function validCampaignAssignment(value:unknown,kind:OperationKind):value is CampaignAssignmentV1{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const a=value as CampaignAssignmentV1;
 if(Object.keys(a).length!==7||a.version!==1||!Object.hasOwn(ASSIGNMENT_PROFILES,a.profile)||!Object.hasOwn(ASSIGNMENT_SETTINGS,a.band))return false;
 const profile=ASSIGNMENT_PROFILES[a.profile];
 const def=profile.definitions.find(d=>d.id===a.incidentId);
 if(!def?.missions.includes(kind)||!def.buildings?.includes(a.archetype)||a.hostileLimit!==profile.settings[a.band].hostileLimit)return false;
 const e=a.environment;
 return !!e&&typeof e==='object'&&Object.keys(e).every(k=>['mode','power','blackoutIntent','emergencyPattern'].includes(k))&&
  ['day','evening','night','emergency','blackout'].includes(e.mode)&&['supplied','partial','outage','backup'].includes(e.power)&&
  (e.blackoutIntent===undefined||e.blackoutIntent==='defender')&&(e.emergencyPattern===undefined||e.emergencyPattern==='steady'||e.emergencyPattern==='intermittent')&&
  (e.mode!=='emergency'||e.power==='backup')&&(e.mode!=='blackout'||e.power==='outage');
}
export function assignmentSummary(a:CampaignAssignmentV1):string{
 return a.archetype.toUpperCase()+' · '+operationEnvironmentLabel(a.environment);
}

/** Single contract-to-runtime projection. Legacy Dispatch saves keep their
 * persisted case envelope, not a duplicated or silently migrated record. */
export function assignmentGeneration(contract:Pick<Contract,'assignment'|'dispatchCase'>){
 const a=contract.assignment,d=contract.dispatchCase;
 return {incidentId:a?.incidentId??d?.incidentId,archetype:a?.archetype??d?.archetype,hostileLimit:a?.hostileLimit??d?.hostileLimit,assignmentEnvironment:a?.environment,careerBand:d?.careerBand,environmentPolicy:d?.environmentPolicy,pressure:d?.pressure};
}
export function contractEnvironment(contract:Pick<Contract,'seed'|'assignment'|'dispatchCase'>,context?:'military'|'civilian'|'survival'){
 return contract.assignment?.environment??campaignEnvironment(contract.seed,context,contract.dispatchCase?.careerBand,contract.dispatchCase?.environmentPolicy,contract.dispatchCase?.pressure);
}
