import {campaignDutyPolicy} from '../../campaign-personnel-readiness.ts';
import {careerTrustLabel} from '../../dispatch-career-authorizations.ts';
import type {CampaignState,CampaignReport,CampaignOperator} from '../../campaign-state.ts';
import {historicalDispatchIncident} from '../../dispatch-incident-context.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {dispatchStandingTier,initialDispatchDepartment} from '../../dispatch-department.ts';
import {DISPATCH_CAREER_MILESTONES} from '../../dispatch-career-profile.ts';
import {dispatchCaseCloseout} from '../../dispatch-case-closeout.ts';
import {sharedService} from '../../campaign-history.ts';
import {projectOperatorCondition} from './team-summary.ts';

export type OperationFilter='all'|'success'|'unresolved'|'replay';
export function operationTitle(c:CampaignState,r:CampaignReport){
 const incident=historicalDispatchIncident(c,r);
 const contract=c.contracts.find(k=>k.id===r.contractId);
 return r.operationContext?.title??r.narrativeSnapshot?.title??incident?.title??(contract?campaignIncidentView(c,contract).title:'Retained operation · original incident unavailable');
}
export function operationOutcome(r:CampaignReport){
 return r.disposition==='withdrawn'?'Withdrawn':r.outcome==='success'?'Completed':'Unresolved';
}
export function filterOperationRecords(c:CampaignState,filter:OperationFilter='all',query=''){
 const term=query.trim().toLowerCase();
 return c.history.slice().reverse().filter(r=>(filter==='all'||filter==='replay'&&!!r.replayId||filter==='success'&&r.outcome==='success'||filter==='unresolved'&&r.outcome==='failure')&&
 (!term||(operationTitle(c,r)+' day '+r.day+' '+operationOutcome(r)+' grade '+r.grade).toLowerCase().includes(term)));
}
export function projectOperationRecord(c:CampaignState,r:CampaignReport){
 const report=c.history.find(h=>h.id===r.id);if(!report)return null;
 return {report,title:operationTitle(c,report),outcome:operationOutcome(report),closeout:dispatchCaseCloseout(c,report),
 participants:report.participatingIds.map(id=>{
  const active=c.operators.find(o=>o.id===id),person=active??c.personnelArchive?.find(o=>o.id===id);
  const deceased=report.deceasedIds?.includes(id)??false,leftBehind=report.leftBehindIds?.includes(id)??false;
  return {id,name:person?.serviceName??person?.callsign??'Personnel record unavailable',
   historical:!active||active.status==='lost'||active.status==='retired'||deceased||leftBehind,
   casualty:report.casualties.includes(id),deceased,leftBehind};
 }),
 milestones:DISPATCH_CAREER_MILESTONES.filter(m=>report.dispatchProgression?.milestones.includes(m.id)),
 delivered:report.dispatchGrants??null,standing:report.dispatchCareer??null,
 evidence:report.intelRecovered??null};
}
export function projectDepartmentRecord(c:CampaignState){
 const d=c.dispatchDepartment??initialDispatchDepartment();
 return {department:d,tier:c.dispatchAuthorizations?careerTrustLabel(c.dispatchAuthorizations,d.standing):dispatchStandingTier(d.standing),unreviewed:Math.max(0,d.responses-d.reviewed),
 latest:c.history.at(-1)?.dispatchCareer??null,retained:c.history.length,
 archive:c.operators.filter(o=>o.status==='retired'||o.status==='lost'),
 active:c.operators.filter(o=>o.status!=='retired'&&o.status!=='lost'),
 recognitions:d.recognitions.map(name=>({name,day:c.history.find(r=>r.dispatchCareer?.recognitions.includes(name))?.day??null})),
 schedule:(c.responseCalendar??[]).slice().reverse()};
}
export function projectPersonnelRecord(c:CampaignState,p:CampaignOperator){
 return {person:p,condition:projectOperatorCondition(p,campaignDutyPolicy(c)),operations:c.history.filter(r=>r.participatingIds.includes(p.id)).slice().reverse(),
 events:c.journal.filter(e=>e.operatorId===p.id).slice().reverse(),links:sharedService(c,p.id)};
}
