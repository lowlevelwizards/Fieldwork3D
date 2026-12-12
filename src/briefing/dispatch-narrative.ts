/** Contract-stage narrative authority. No site generation or runtime actor reads.
 * The C vocabulary is deliberately small; authored prose/identity diversity follows in D. */
import type {Contract} from '../campaign-state.ts';
import {dispatchIncidentDefinition,validDispatchCase} from '../dispatch-case-contract.ts';
import {composeDispatchStory,dispatchSetting,dispatchRegionCharacter} from './dispatch-story-catalog.ts';
import {selectAuthoredIncidentWording} from './incident-wording.ts';
import {isIncidentEligible} from './incident-catalog.ts';
import {operationBrief} from '../breach-operations.ts';
import type {MissionTruth} from './briefing-types.ts';

const families={
 clear:'site-security',rescue:'person-recovery',capture:'apprehension',
 intel:'evidence-recovery',hold:'position-control'
} as const;
type Origin='initial-report'|'related-response'|'missing-operator';
/** Semantic tags, not claims of actual callers, occupants or motives.
 * These are the conditional vocabulary for the next authored writing pass. */
const incidentVocabulary:Readonly<Record<string,readonly [string,string]>>={
 'warrant-service':['wanted-subject-lead','investigation'],
 'fugitive-lead':['wanted-subject-lead','investigation'],
 'organizer-apprehension':['suspected-coordinator-lead','investigation'],
 'missing-person':['lost-contact','welfare-report'],
 'welfare-response':['welfare-concern','welfare-report'],
 'isolated-employee':['workplace-contact','welfare-report'],
 'witness-recovery':['witness-contact','investigation'],
 'evidence-seizure':['evidence-lead','investigation'],
 'records-review':['records-lead','investigation'],
 'concealed-cache':['cache-lead','investigation'],
 'equipment-trace':['equipment-record-lead','investigation'],
 'after-hours-sweep':['reported-unauthorized-activity','site-report'],
 'compromised-hideout':['suspected-staging-site','investigation'],
 'shipment-security':['disputed-shipment-inquiry','investigation'],
 'facility-reclamation':['disputed-site-control','site-report'],
 'access-control':['access-control-assignment','department-assignment'],
 'perimeter-recovery':['contested-site-assignment','department-assignment'],
 'site-preservation':['site-preservation-assignment','department-assignment'],
 'observation-post':['temporary-position-assignment','department-assignment']
};
const subjects={clear:'site',rescue:'designated-person',capture:'designated-subject',
 intel:'designated-material',hold:'designated-position'} as const;
export type DispatchNarrativeV1=Readonly<{
 version:1;contractId:string;seed:number;incidentId:string;
 kind:Contract['kind'];region:string;building:string;
 family:typeof families[keyof typeof families];origin:Origin;
 narrativeSeed:number;title:string;lead:string;context:string;
}>;
export type DispatchNarrativeV2=Readonly<Omit<DispatchNarrativeV1,'version'>&{version:2}>;
export type DispatchNarrative=DispatchNarrativeV1|DispatchNarrativeV2;
const origin=(k:Contract):Origin=>k.recoveryOperatorId?'missing-operator':k.followUpOf?'related-response':'initial-report';
const bounded=(v:unknown,n:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[\x00-\x1f\x7f]/.test(v);
export function deriveDispatchNarrative(k:Contract,version:1|2=1,recentTitles:readonly string[]=[]):DispatchNarrative|undefined{
 if(!validDispatchCase(k.dispatchCase,k.kind))return undefined;
 const def=dispatchIncidentDefinition(k.dispatchCase.incidentId)!;
 const wording=selectAuthoredIncidentWording(def,k.seed);
 const recovery=!!k.recoveryOperatorId;
 const story=version===2&&!recovery?composeDispatchStory(k,recentTitles):undefined;
 return Object.freeze({version,contractId:k.id,seed:k.seed,incidentId:def.id,
  kind:k.kind,region:k.region,building:k.dispatchCase.archetype,family:families[k.kind],
  origin:origin(k),narrativeSeed:story?.narrativeSeed??wording.narrativeSeed,title:recovery?k.title:story?.title??def.name,
  lead:recovery?'A missing operator remains unaccounted for following a recorded response.':story?.lead??wording.lead,
  context:recovery?'Re-establish physical custody of the designated operator and complete extraction.':story?.context??wording.context});
}
/** Saved presentation text is not a claim about hidden world facts. Bind it
 * to immutable contract facts, not current catalog wording or mutable dates. */
export function validDispatchNarrative(value:unknown,k:Contract):value is DispatchNarrative{
 if(!value||typeof value!=='object'||Array.isArray(value)||!validDispatchCase(k.dispatchCase,k.kind))return false;
 const n=value as DispatchNarrative;
 return Object.keys(n).length===13&&(n.version===1||n.version===2)&&n.contractId===k.id&&n.seed===k.seed&&
  n.incidentId===k.dispatchCase.incidentId&&n.kind===k.kind&&n.region===k.region&&
  n.building===k.dispatchCase.archetype&&n.family===families[k.kind]&&n.origin===origin(k)&&
  Number.isInteger(n.narrativeSeed)&&n.narrativeSeed>=0&&n.narrativeSeed<=0xffffffff&&
  bounded(n.title,200)&&bounded(n.lead,1200)&&bounded(n.context,1200);
}
export function dispatchNarrative(k:Contract):DispatchNarrative|undefined{
 return validDispatchNarrative(k.narrative,k)?k.narrative:deriveDispatchNarrative(k);
}
/** Call only at offer/acceptance boundaries; never rewrite a historical case. */
export function retainDispatchNarrative(k:Contract,recentTitles:readonly string[]=[]):Contract{
 if(k.narrative&&validDispatchNarrative(k.narrative,k))return k;
 const narrative=deriveDispatchNarrative(k,2,recentTitles);
 if(!narrative)return k;
 return {...k,narrative};
}
type DispatchNarrativeSnapshotV1=Readonly<{
 version:1;contractId:string;title:string;region:string;building:string;
}>;
export type DispatchNarrativeSnapshot=DispatchNarrativeSnapshotV1|Readonly<Omit<DispatchNarrativeSnapshotV1,'version'>&{version:2;reportedLead:string}>;
export function snapshotDispatchNarrative(k:Contract):DispatchNarrativeSnapshot|undefined{
 const n=dispatchNarrative(k);
 return n?{version:2,contractId:k.id,title:n.title,region:n.region,building:n.building,reportedLead:n.lead}:undefined;
}
export function validDispatchNarrativeSnapshot(value:unknown,id:string):value is DispatchNarrativeSnapshot{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const s=value as DispatchNarrativeSnapshot;
 return ((s.version===1&&Object.keys(s).length===5)||(s.version===2&&Object.keys(s).length===6&&bounded(s.reportedLead,1200)))&&s.contractId===id&&
  bounded(s.title,200)&&bounded(s.region,200)&&bounded(s.building,80);
}
/** Reconcile after world creation, never reroll the actual world. */
export function narrativeTruthIssues(k:Contract,truth:MissionTruth):string[]{
 const n=dispatchNarrative(k);if(!n)return [];
 const issues:string[]=[];
 if(n.kind!==truth.missionKind||n.seed!==truth.seed)issues.push('mission-identity');
 if(n.building!==truth.building)issues.push('building');
 if(truth.encounterIncidentId!==n.incidentId)issues.push('incident-intent');
 const def=dispatchIncidentDefinition(n.incidentId);
 if(!def||!isIncidentEligible(truth,def))issues.push('incident-compatibility');
 if(n.kind==='rescue'&&!truth.rescueTargetPresent)issues.push('rescue-target');
 if(n.kind==='capture'&&!truth.captureTargetPresent)issues.push('capture-target');
 return issues;
}

/** Public facts are read only from contract authority. Live conditions and
 * objective locations are intentionally absent, and schedules remain dynamic. */
export function publicNarrativeFacts(k:Contract){
 const n=dispatchNarrative(k);
 if(!n)return undefined;
 return {
  identity:{title:n.title,incidentId:n.incidentId,family:n.family},
  place:{region:n.region,building:n.building,label:dispatchSetting(n.building).place,regionCharacter:dispatchRegionCharacter(n.region),source:'dispatch' as const,confidence:'confirmed' as const},
  report:{origin:n.origin,lead:n.lead,context:n.context,source:'dispatch' as const,confidence:'unverified' as const,
   event:n.origin==='missing-operator'?'missing-officer':incidentVocabulary[n.incidentId]?.[0]??'reported-incident',
   channel:n.origin==='missing-operator'?'department-record':incidentVocabulary[n.incidentId]?.[1]??'dispatch',
   subject:n.origin==='missing-operator'?'missing-operator':subjects[n.kind]},
  assignment:{...operationBrief(k.kind),source:'dispatch' as const,confidence:'confirmed' as const},
  schedule:{timing:k.responseTiming??'planned',deadline:k.deadline,offeredDay:k.offeredDay,deferredUntil:k.deferredUntil},
  risk:k.risk
 };
}
