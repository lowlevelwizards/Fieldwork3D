import type {CampaignState} from '../../campaign-state.ts';
import {calendarProjection,responseTiming} from '../../dispatch-response-calendar.ts';
import {dispatchCareerProgress} from '../../dispatch-career-profile.ts';
import {canDeployPersonnel,personnelReadiness,readinessLabel} from '../../campaign-personnel-readiness.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {projectOperationsSummary,projectCareerContinuity} from './operations-summary.ts';
import {projectDispatchDuty} from './dispatch-duty.ts';
import {projectCareerReturn} from './career-return-summary.ts';

export type HeadquartersAction='resume'|'prepare'|'assignment'|'calendar'|'standby';
/** Compose existing domain projections; never accept, remove, recruit, advance
 * or award. One action owns the first viewport; other information is secondary. */
export function projectHeadquarters(c:CampaignState){
 const progress=dispatchCareerProgress(c);if(!progress)return null;
 const operations=projectOperationsSummary(c);
 const continuity=projectCareerContinuity(c);if(!continuity)return null;
 const duty=projectDispatchDuty(c,operations);
 const calendar=calendarProjection(c);
 const accepted=c.contracts.find(k=>k.id===c.activeContractId&&k.status==='accepted')??null;
 const lead=accepted??duty.lead??null;
 const assigned=c.squadIds.map(id=>{
  const p=c.operators.find(o=>o.id===id);
  return {id,name:p?.serviceName??p?.callsign??'Unassigned',callsign:p?.callsign??'Empty',
   readiness:p?personnelReadiness(p,true):'unavailable',ready:!!p&&canDeployPersonnel(p,true),
   label:p?.status==='retired'?'Retired':p?.status==='lost'?(p.confirmedDeathOperationId?'Deceased':'Missing'):p?readinessLabel(p,true):'Unassigned'};
 });
 const blockers=assigned.filter(p=>!p.ready);
 const restricted=assigned.filter(p=>p.ready&&p.readiness==='restricted');
 const action:HeadquartersAction=accepted?'resume':!assigned.length||blockers.length?'prepare':
  lead?'assignment':calendar.deferred.length?'calendar':'standby';
 const returned=projectCareerReturn(c);
 const chapterGoal=progress.next?.successful??null;
 return {action,accepted,lead,leadTitle:lead?campaignIncidentView(c,lead).title:null,
  timing:lead?responseTiming(lead):null,operations,continuity,calendar,assigned,blockers,restricted,
  supplyAlerts:operations.attention.filter(a=>a.destination==='logistics'),
  returned,progress,chapterGoal,
  // Chapter progress is cumulative within the current chapter, not reset at
  // every equipment unlock. The label supplies the matching lifetime counts.
  chapterValue:progress.successful-progress.chapter.successful,
  chapterSpan:chapterGoal===null?null:chapterGoal-progress.chapter.successful};
}
