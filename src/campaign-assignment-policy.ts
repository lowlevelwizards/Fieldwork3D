/** Shared mission policy and immutable assignment snapshot. Only the authored
 * Operations profile is enabled here. Other modes can adopt the same selector
 * and knobs without changing world, objective, or settlement owners. */
import type {Contract} from './campaign-state.ts';
import type {OperationKind} from './breach-operations.ts';
import {propertyPlans,rotationPlan,type PropertyPlanV1} from './worldgen/property-plan.ts';
import type {BuildingArchetype} from './breach-site.ts';
import type {IncidentDefinition} from './briefing/briefing-types.ts';
import {OPERATIONS_ASSIGNMENTS} from './briefing/operations-assignment-catalog.ts';
import {assignmentHash,selectCampaignAssignment} from './campaign-assignment-selection.ts';
import {validDeploymentMinute} from './environment-conditions.ts';
import {campaignEnvironment,withDeploymentTime,operationEnvironmentLabel,type OperationEnvironment,type EnvironmentWeights} from './equipment-operation-environment.ts';
export type AssignmentBand='opening'|'established'|'veteran';
export type CampaignAssignmentV1=Readonly<{version:1;profile:'operations';incidentId:string;archetype:BuildingArchetype;band:AssignmentBand;environment:OperationEnvironment;hostileLimit:number;propertyPlanV1?:PropertyPlanV1;encounterPacingV1?:true}>;
export type AssignmentSettings=Readonly<{maxRisk:1|2|3;riskMix:readonly [number,number,number];largeChance:number;hostileLimit:number;environment:EnvironmentWeights;window:number}>;
export const ASSIGNMENT_SETTINGS:Readonly<Record<AssignmentBand,AssignmentSettings>>={
 opening:{maxRisk:2,riskMix:[.46,.54,0],largeChance:0,hostileLimit:4,environment:{night:.08,evening:.22,failure:.06,deliberate:0},window:4},
 established:{maxRisk:3,riskMix:[.30,.45,.25],largeChance:.20,hostileLimit:7,environment:{night:.20,evening:.25,failure:.14,deliberate:.08},window:3},
 veteran:{maxRisk:3,riskMix:[.22,.38,.40],largeChance:.35,hostileLimit:10,environment:{night:.35,evening:.22,failure:.23,deliberate:.18},window:3}
};
/** Settings are data; the same authoring/selection service can consume another
 * profile when a playable Wasteland or sandbox assignment pool is authored. */
export type AssignmentProfile=Readonly<{definitions:readonly IncidentDefinition[];settings:Readonly<Record<AssignmentBand,AssignmentSettings>>;forceContext:'military'|'civilian'|'survival';routineEnvironment:EnvironmentWeights;reward:Readonly<{base:number;perRisk:number;large:number}>}>;
export const ASSIGNMENT_PROFILES=Object.freeze({operations:{definitions:OPERATIONS_ASSIGNMENTS,settings:ASSIGNMENT_SETTINGS,forceContext:'military',routineEnvironment:{night:0,evening:.22,failure:0,deliberate:0},reward:{base:240,perRisk:230,large:120}}} satisfies Record<string,AssignmentProfile>);
export type AssignmentProfileId=keyof typeof ASSIGNMENT_PROFILES;
export const assignmentBand=(tier:number):AssignmentBand=>tier<3?'opening':tier<5?'established':'veteran';
const sample=(seed:number,salt:number)=>assignmentHash(seed^salt)/0x100000000;
/** New independent offers have overlapping disclosed challenge bands. The
 * incoming risk remains a bounded advisory (e.g. regional pressure), not
 * a permanent floor. Linked orders keep their own authored/source risk.
 * This changes only offer authoring; accepted snapshots and runtime stats
 * are never rescaled. Uses lanes separate from environment and architecture. */
export function assignmentRisk(contract:Pick<Contract,'seed'|'risk'|'followUpOf'>,settings:AssignmentSettings,routine=false):1|2|3{
 if(routine)return 1;
 const advisory=Math.min(settings.maxRisk,contract.risk) as 1|2|3;
 if(contract.followUpOf||sample(contract.seed,0x63e2b39)<.25)return advisory;
 const roll=sample(contract.seed,0x5bd8031);
 const [low,medium]=settings.riskMix;
 return Math.min(settings.maxRisk,roll<low?1:roll<low+medium?2:3) as 1|2|3;
}
export function assignAuthoredCampaignContract(contract:Contract,profileId:AssignmentProfileId,band:AssignmentBand,recent:readonly Contract[],day:number,routine=false,preferredIncidentId?:string,preferDifferentSite?:BuildingArchetype):Contract{
 if(contract.assignment||contract.recoveryOperatorId)return contract;
 const profile:AssignmentProfile=ASSIGNMENT_PROFILES[profileId];
 const selected=selectCampaignAssignment(contract,preferredIncidentId?profile.definitions.filter(d=>d.id===preferredIncidentId):profile.definitions,recent.flatMap(k=>k.assignment?.profile===profileId?[k.assignment.incidentId]:[]),preferDifferentSite);
 const settings=profile.settings[routine?'opening':band];
 const actualBand=routine?'opening':band;
 const risk=assignmentRisk(contract,settings,routine);
 const sizeRoll=sample(contract.seed,0x11734);
 // Keep the opening light without making every first site identical.
 // Large stays at the authored chance for established/veteran careers.
 const smallChance=routine?.42:band==='opening'?.27:band==='established'?.17:.12;
 const scale=sizeRoll<settings.largeChance?'large':sizeRoll<settings.largeChance+smallChance?'small':'medium';
 const environment=withDeploymentTime(campaignEnvironment(contract.seed,profile.forceContext,undefined,undefined,undefined,routine?profile.routineEnvironment:settings.environment),contract.seed);
 const independent=!contract.followUpOf&&!contract.continuity;
 const propertyPlanV1=!independent?undefined:rotationPlan(
  selected.archetype,assignmentHash(contract.seed^0x76d3e19),recent.slice(-24).flatMap(k=>
   k.status!=='expired'&&k.assignment?.archetype===selected.archetype&&k.assignment.propertyPlanV1?[k.assignment.propertyPlanV1]:[]));
 const assignment:CampaignAssignmentV1={version:1,profile:profileId,incidentId:selected.definition.id,archetype:selected.archetype,band:actualBand,environment,hostileLimit:settings.hostileLimit,...(propertyPlanV1?{propertyPlanV1}:{}),...(independent?{encounterPacingV1:true}:{})};
 return {...contract,assignment,risk,scale,title:selected.definition.name,
  description:selected.definition.leads[0]+' '+selected.definition.contexts[0]+(contract.followUpOf?' This order follows a previous assignment.':''),
  reward:profile.reward.base+risk*profile.reward.perRisk+(scale==='large'?profile.reward.large:0),deadline:day+settings.window+(sample(contract.seed,0x7882)<.5?1:0),
  intel:routine?'floor-plan':contract.intel};
}
export function validCampaignAssignment(value:unknown,kind:OperationKind):value is CampaignAssignmentV1{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const a=value as CampaignAssignmentV1;
 if(!Object.keys(a).every(k=>['version','profile','incidentId','archetype','band','environment','hostileLimit','propertyPlanV1','encounterPacingV1'].includes(k))||
   a.version!==1||!Object.hasOwn(ASSIGNMENT_PROFILES,a.profile)||!Object.hasOwn(ASSIGNMENT_SETTINGS,a.band))return false;
 const profile=ASSIGNMENT_PROFILES[a.profile];
 const def=profile.definitions.find(d=>d.id===a.incidentId);
 if(!def?.missions.includes(kind)||!def.buildings?.includes(a.archetype)||a.hostileLimit!==profile.settings[a.band].hostileLimit)return false;
 if(Object.hasOwn(a,'propertyPlanV1')&&
   (a.propertyPlanV1===undefined||!propertyPlans(a.archetype).includes(a.propertyPlanV1)))return false;
 if(Object.hasOwn(a,'encounterPacingV1')&&a.encounterPacingV1!==true)return false;
 const e=a.environment;
 return !!e&&typeof e==='object'&&Object.keys(e).every(k=>['mode','power','blackoutIntent','emergencyPattern','deploymentMinute'].includes(k))&&
  (e.deploymentMinute===undefined||validDeploymentMinute(e.deploymentMinute))&&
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
 return {incidentId:a?.incidentId??d?.incidentId,archetype:a?.archetype??d?.archetype,hostileLimit:a?.hostileLimit??d?.hostileLimit,assignmentEnvironment:a?.environment,propertyPlanV1:a?.propertyPlanV1,operationsPacing:a?.encounterPacingV1?a.band:undefined,careerBand:d?.careerBand,environmentPolicy:d?.environmentPolicy,pressure:d?.pressure};
}
export function contractEnvironment(contract:Pick<Contract,'seed'|'assignment'|'dispatchCase'>,context?:'military'|'civilian'|'survival'){
 return contract.assignment?.environment??campaignEnvironment(contract.seed,context,contract.dispatchCase?.careerBand,contract.dispatchCase?.environmentPolicy,contract.dispatchCase?.pressure);
}
