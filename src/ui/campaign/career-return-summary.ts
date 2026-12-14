import {projectOperationCloseout} from '../../campaign-operation-summary.ts';
import {CAPABILITIES,authorizationReceiptIds} from '../../dispatch-career-authorizations.ts';
import {responseIsQueued} from '../../dispatch-response-calendar.ts';
import {readinessLabel} from '../../campaign-personnel-readiness.ts';
/** CE8: read-only career return summary; never settle or award a result. */
import type {CampaignState,Contract} from '../../campaign-state.ts';
import {recordedOperationTitle,dispatchOutcomeStory} from '../../briefing/dispatch-continuity.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {dispatchCareerProgress,DISPATCH_CAREER_MILESTONES} from '../../dispatch-career-profile.ts';
import {graphRecoveredLeads} from '../../dispatch-campaign-graph.ts';

export function projectCareerReturn(c:CampaignState){
 const report=c.history.at(-1);
 if(!report)return null;
 const title=recordedOperationTitle(c,report);
 const headline=report.disposition==='withdrawn'?'Team withdrew':
  report.outcome==='success'?'Assignment completed':'Assignment unresolved';
 const participants=new Set(report.participatingIds);
 const recovering=c.operators.filter(o=>participants.has(o.id)&&o.recoveryDays>0&&
  o.status!=='lost'&&o.status!=='retired');
 const missing=c.operators.filter(o=>participants.has(o.id)&&o.status==='lost'&&!o.confirmedDeathOperationId);
 const deceased=c.operators.filter(o=>participants.has(o.id)&&o.confirmedDeathOperationId===report.id);
 const linked=c.contracts.filter(k=>(k.followUpOf===report.contractId||k.graph?.sources.some(s=>s.contractId===report.contractId))&&
  k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day)
  .sort((a,b)=>a.deadline-b.deadline||a.id.localeCompare(b.id));
 const caseTitle=(k:Contract)=>campaignIncidentView(c,k).title;
 const closeout=projectOperationCloseout(report);
 const evidence=typeof report.intelRecovered==='number'&&Number.isFinite(report.intelRecovered)?
  Math.max(0,Math.floor(report.intelRecovered)):null;
 return {reportId:report.id,title,headline,day:report.day,story:dispatchOutcomeStory(c,report),
  objective:closeout.objectiveLabel,closeout,
  newInvestigations:c.contracts.filter(k=>k.graph?.nodeId==='opening'&&
   k.id.startsWith('cg-root-'+(report.day+1)+'-')&&k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day)
   .map(k=>({id:k.id,title:caseTitle(k)})),
  evidence,discoveredLeads:graphRecoveredLeads(c,report),standingDelta:report.dispatchCareer?.standingDelta??null,
  recovering:recovering.map(o=>({id:o.id,name:o.callsign,days:o.recoveryDays,label:readinessLabel(o,c.rules?.template==='dispatch')})),
  dutyEvents:c.journal.filter(e=>e.day>=report.day&&['return-to-duty','restricted-duty','medical-unavailable','lasting-injury'].includes(e.kind)).slice(-8).map(e=>({name:c.operators.find(o=>o.id===e.operatorId)?.callsign??e.operatorId,detail:e.detail})),
  missing:missing.map(o=>({id:o.id,name:o.callsign})),
  deceased:deceased.map(o=>({id:o.id,name:o.serviceName??o.callsign})),
  linked:linked.map(k=>({id:k.id,title:caseTitle(k),deadline:k.deadline,
   recovery:!!k.recoveryOperatorId})),
  calendarEvents:(c.responseCalendar??[]).filter(e=>e.day===report.day+1&&e.kind==='missed'),
  funding:report.dispatchCareer?.operatingSupport??null,financialReceipt:report.dispatchFunding??null,
  newCapability:CAPABILITIES.find(x=>x.id===report.dispatchAuthorization?.earned)??null,
  newCapabilities:authorizationReceiptIds(report.dispatchAuthorization).map(id=>CAPABILITIES.find(x=>x.id===id)!),
  ...(c.dispatchCareerProfile?{progression:dispatchCareerProgress(c),deliveredGrants:report.dispatchGrants??null,newMilestones:DISPATCH_CAREER_MILESTONES.filter(m=>report.dispatchProgression?.milestones.includes(m.id))}:{})};
}
