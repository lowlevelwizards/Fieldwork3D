import {commandCapacity} from './career-command-policy.ts';
import {isOperationsCareer,OPERATIONS_START} from './operations-campaign-profile.ts';
import {CAREER_RECRUIT_PRICE} from './dispatch-career-economy.ts';
/** Persistent career aftercare; readiness is derived, never a second editable status.
 * Rules are intentionally game abstractions, not clinical predictions. */
import type {CampaignOperator,CampaignState,CareerEvent} from './campaign-state.ts';
import {dispatchCareerProgress} from './dispatch-career-profile.ts';
import {MAX_DEPLOYMENT_SIZE} from './breach-deployment-slots.ts';
import type {AftercareAssessment} from './campaign-casualty-aftercare.ts';
export type DutyClass='fit'|'restricted'|'unavailable';
export type PersonnelAftercare={version:1;operationId:string;category:AftercareAssessment['category'];initialDays:number;severeEpisodes:number;lasting:boolean;followUpUsed:boolean};
const categories=['fit','injured','heavy-wound','stable-evacuation','critical-evacuation','unverified-evacuation','missing'];
export function validPersonnelAftercare(raw:unknown):raw is PersonnelAftercare{
 if(!raw||typeof raw!=='object')return false;
 const a=raw as PersonnelAftercare;
 return a.version===1&&typeof a.operationId==='string'&&a.operationId.length>0&&a.operationId.length<=256&&categories.includes(a.category)&&Number.isInteger(a.initialDays)&&a.initialDays>=0&&a.initialDays<=30&&Number.isInteger(a.severeEpisodes)&&a.severeEpisodes>=0&&a.severeEpisodes<=1000&&typeof a.lasting==='boolean'&&(!a.lasting||a.severeEpisodes>=2)&&typeof a.followUpUsed==='boolean';
}
type ReadinessMember=Pick<CampaignOperator,'status'|'recoveryDays'|'injuries'|'aftercare'>;
export type PersonnelDutyPolicy=boolean|'operations';
export function campaignDutyPolicy(c:Partial<Pick<CampaignState,'rules'|'operationsProfile'>>):PersonnelDutyPolicy{
 return isOperationsCareer(c)?'operations':c.rules?.template==='dispatch';
}
export function personnelReadiness(o:ReadinessMember,policy:PersonnelDutyPolicy=true):DutyClass{
 if(o.status==='lost'||o.status==='retired')return 'unavailable';
 // Operations uses the remaining recovery clock, including existing saves without Dispatch aftercare.
 if(policy==='operations')return o.recoveryDays<=0?'fit':o.recoveryDays<=2?'restricted':'unavailable';
 if(!policy)return o.recoveryDays>0?'unavailable':'fit';
 if(o.recoveryDays<=0)return o.aftercare?.lasting?'restricted':'fit';
 // Legacy recovery clocks have no verified category; keep their existing gate.
 if(!o.aftercare)return 'unavailable';
 const category=o.aftercare.category;
 if(category==='injured'&&o.recoveryDays<=1)return 'restricted';
 if((category==='heavy-wound'||category==='stable-evacuation')&&o.recoveryDays<=2)return 'restricted';
 if(category==='critical-evacuation'&&o.recoveryDays<=1)return 'restricted';
 return 'unavailable';
}
export const canDeployPersonnel=(o:ReadinessMember,policy:PersonnelDutyPolicy=true)=>personnelReadiness(o,policy)!=='unavailable';
export function readinessLabel(o:ReadinessMember,policy:PersonnelDutyPolicy=true):string{
 const duty=personnelReadiness(o,policy);
 if(o.status==='lost'||o.status==='retired')return 'UNAVAILABLE';
 if(duty==='fit')return 'READY';
 if(duty==='restricted')return o.recoveryDays>0?'RESTRICTED · '+o.recoveryDays+'D':'RESTRICTED · LASTING';
 return 'RECOVERY · '+o.recoveryDays+'D';
}
export function restrictedInjuryStage(o:ReadinessMember,policy:PersonnelDutyPolicy=true):number{
 return personnelReadiness(o,policy)==='restricted'&&o.recoveryDays>0?1:0;
}
export function updatedAftercare(previous:PersonnelAftercare|undefined,assessment:AftercareAssessment,operationId:string,verifiedSevere:boolean):PersonnelAftercare|undefined{
 if(assessment.category==='fit')return previous;
 const count=Math.min(1000,(previous?.severeEpisodes??0)+(verifiedSevere?1:0));
 return {version:1,operationId,category:assessment.category,initialDays:assessment.recoveryDays,severeEpisodes:count,lasting:!!previous?.lasting||count>=2,followUpUsed:false};
}
export function advancePersonnelRecovery(o:CampaignOperator):CampaignOperator{
 if(o.status==='lost'||o.status==='retired'||o.recoveryDays<=0)return o;
 const recoveryDays=Math.max(0,o.recoveryDays-1);
 return {...o,recoveryDays,injuries:recoveryDays===0?0:o.injuries};
}
export function dutyTransitionEvents(before:CampaignState,after:readonly CampaignOperator[],day:number,source:string):CareerEvent[]{
 if(before.rules?.template!=='dispatch')return [];
 return after.flatMap(o=>{
  const old=before.operators.find(p=>p.id===o.id);if(!old||o.status==='lost'||o.status==='retired')return [];
  const a=personnelReadiness(old),b=personnelReadiness(o);
  const events:CareerEvent[]=[];
  if(a!==b)events.push({id:source+'-'+o.id+'-duty-'+b,day,operatorId:o.id,kind:b==='fit'?'return-to-duty':b==='restricted'?'restricted-duty':'medical-unavailable',detail:b==='fit'?'Cleared for full field duty':b==='restricted'?'Cleared for restricted duty · '+(o.recoveryDays?o.recoveryDays+' recovery day(s) remain':'lasting functional limitation'):'Unavailable for deployment · '+o.recoveryDays+' recovery day(s)'});
  if(!old.aftercare?.lasting&&o.aftercare?.lasting)events.push({id:source+'-'+o.id+'-lasting',day,operatorId:o.id,kind:'lasting-injury',detail:'Lasting handling limitation recorded after repeated verified severe injuries'});
  return events;
 });
}
export function followUpAvailable(o:CampaignOperator):boolean{
 return o.status!=='lost'&&o.status!=='retired'&&o.recoveryDays>=2&&!!o.aftercare&&!o.aftercare.followUpUsed&&o.aftercare.category!=='missing';
}
export function campaignDeploymentCapacity(c:Partial<Pick<CampaignState,'rules'|'dispatchCareerProfile'|'dispatchDepartment'|'dispatchAuthorizations'|'operationsProfile'|'command'>>):number{
 if(isOperationsCareer(c))return c.command?commandCapacity(c.command).deployment:OPERATIONS_START.deployment;
 if(c.rules?.template!=='dispatch')return 4;
 return dispatchCareerProgress(c)?.chapter.deployment??MAX_DEPLOYMENT_SIZE;
}
export function rosterCapacity(c:CampaignState):number{
 if(isOperationsCareer(c))return c.command?commandCapacity(c.command).roster:OPERATIONS_START.roster;
 if(c.rules?.template!=='dispatch')return 8;
 const unavailable=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired'&&personnelReadiness(o)==='unavailable').length;
 return Math.min(12,(dispatchCareerProgress(c)?.chapter.roster??8)+unavailable);
}

export function progressionRecruitCost(c:CampaignState):number|null{
 if(!dispatchCareerProgress(c))return null;
 const active=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired');
 return active.length<2||!active.some(o=>canDeployPersonnel(o))?0:c.dispatchAuthorizations?CAREER_RECRUIT_PRICE:450;
}
