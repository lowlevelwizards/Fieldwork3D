import {careerPressureFor,samplePressureBand,pressureCaseShape,type CareerPressure} from './dispatch-career-pressure.ts';
/** CP4 offer-time capability policy. Existing cases are never rewritten. */
import type {CampaignState,Contract} from './campaign-state.ts';
import {dispatchCareerProgress} from './dispatch-career-profile.ts';
import {canDeployPersonnel} from './campaign-personnel-readiness.ts';
import {careerCaseBandForSuccess,type CareerCaseBand} from './dispatch-career-case-band.ts';
import {dispatchIncidentDefinition} from './dispatch-case-contract.ts';
export function careerOfferBand(c:CampaignState|undefined,seed:number,related=false,nonRoutine=false):CareerCaseBand|undefined{
 if(!c||!dispatchCareerProgress(c))return undefined;
 const pressure=!related?careerPressureFor(c):undefined;
 if(pressure)return samplePressureBand(seed,pressure,c.dispatchDepartment!.standing,nonRoutine);
 const chapter=careerCaseBandForSuccess(dispatchCareerProgress(c)!.chapter.successful);
 const confidence=c.dispatchAuthorizations&&c.dispatchDepartment!.standing<35?0:4;
 const ready=c.operators.filter(o=>canDeployPersonnel(o,true)).length;
 const readiness=ready<=1?0:ready===2?1:ready<=3?2:ready<=5?3:4;
 const cap=Math.min(chapter,readiness,confidence);
 // Separate deterministic offer lane: routine work stays in rotation, even
 // for veteran teams. Evidence-linked branches favor the available ceiling.
 const roll=((Math.imul(seed^0x55c1b817,0x85ebca6b)>>>0)%100);
 return (cap===0?0:!related&&roll<28?0:roll<48?Math.max(0,cap-1):cap) as CareerCaseBand;
}
export function withCareerCaseBand(job:Contract,band:CareerCaseBand|undefined,pressure?:CareerPressure):Contract{
 if(band===undefined||!job.dispatchCase||job.dispatchCase.careerBand!==undefined)return job;
 const spec=pressureCaseShape(job.seed,band,pressure);
 return {...job,scale:spec.scale,risk:spec.risk,reward:spec.reward,
  dispatchCase:{version:1,incidentId:job.dispatchCase.incidentId,archetype:job.dispatchCase.archetype,careerBand:band,...(pressure?{pressure,environmentPolicy:2 as const}:band===0?{hostileLimit:2 as const}:{})}};
}
/** New independent patrol calls use the existing authored incident catalog,
 * not a second generator. Low capability excludes complex hold objectives. */
const PATROL_CALLS=[
 ['clear','after-hours-sweep','retail'],['clear','after-hours-sweep','garage'],
 ['rescue','welfare-response','house'],['rescue','missing-person','apartment'],
 ['capture','fugitive-lead','townhouse'],['intel','concealed-cache','house']
] as const;
export function shapeIndependentCareerOffer(job:Contract,band:CareerCaseBand|undefined,pressure?:CareerPressure):Contract{
 if(band===undefined)return job;
 if(!pressure&&band<=1&&!job.followUpOf&&!job.recoveryOperatorId){
  const [kind,incidentId,archetype]=PATROL_CALLS[(job.seed>>>0)%PATROL_CALLS.length];
  const definition=dispatchIncidentDefinition(incidentId)!;
  const descriptions={clear:'Secure the designated property.',rescue:'Locate and escort the designated person to extraction.',capture:'Secure the designated target.',intel:'Recover the designated intelligence package and extract.'};
  return withCareerCaseBand({...job,kind,title:definition.name,description:descriptions[kind],
   dispatchCase:{version:1,incidentId,archetype}},band);
 }
 return withCareerCaseBand(job,band,pressure);
}
