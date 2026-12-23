import {mapSizeLabel} from '../../map-size.ts';
import {CAPABILITIES,authorizationReceiptIds} from '../../dispatch-career-authorizations.ts';
import {conductLabel} from '../../dispatch-operational-assessment.ts';
import type {CampaignState,CampaignReport} from '../../campaign-state.ts';
import {organizationHistoricalIntel} from '../../campaign-intelligence.ts';
import {recoveredEvidenceSummary,validRecoveredIntelReceipt} from '../../breach-optional-intel.ts';
import {operationsForce} from '../../operations-campaign-profile.ts';
import {commandReceiptLabel} from '../../career-command-policy.ts';
import {continuationReceiptLabel} from '../../operations-continuity.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {openRecordsDialog} from './records-dialog.ts';
import {openPersonnelHistory,retainedReportEvents} from './personnel-history.ts';
import {careerPersonnelName} from '../../campaign-personnel-archive.ts';
import {operationTitle,operationOutcome,filterOperationRecords,projectOperationRecord,type OperationFilter} from './career-records-summary.ts';
import {careerGrantLabel} from './career-progression.ts';
const signed=(n:number)=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0';
export function operationImpact(r:CampaignReport):[string,string][]{
 if(r.commandReceipt){const d=r.commandReceipt;return [['Standing',signed(d.after.confidence-d.before.confidence)],['Merit',signed(d.after.merit-d.before.merit)],['Funding',d.net+' CR']];}
 const standing=r.dispatchCareer,auth=r.dispatchAuthorization;
 return [...(standing?[['Standing',signed(standing.standingAfter-standing.standingBefore)] as [string,string]]:[]),
  ...(auth?[['Authorization',signed(auth.change)] as [string,string]]:[]),
  ...(r.dispatchFunding||standing?[['Funding',(r.dispatchFunding?.net??standing?.operatingSupport)+' CR'] as [string,string]]:[])];
}
export type OperationRecordState={selected:string|null;filter:OperationFilter;query:string;page:number};
export function createOperationRecord(c:CampaignState,r:CampaignReport,a:{personnel?:(id:string)=>void;history?:(id:string)=>void}){
 const p=projectOperationRecord(c,r),root=node('article','campaign-operation-record cxr-operation-report');
 if(!p)return root;
 const report=p.report,conventional=!!operationsForce(c);root.dataset.reportId=report.id;
 root.append(node('h2','',p.title),node('small','campaign-note','Day '+report.day+' · Mission report'));
 const context=report.operationContext;
 if(context){
  const kind={clear:'Site security',intel:'Intelligence recovery',rescue:'Personnel recovery',hold:'Hold position',capture:'Target recovery'}[context.kind];
  const place=[context.region,context.site?.replaceAll('-',' '),mapSizeLabel(context.scale)+' site'].filter(Boolean).join(' · ');
  root.append(node('p','campaign-note',kind+' · '+place));
 }
 const badges=node('div','cxr-record-badges');
 for(const label of [p.outcome,'Grade '+report.grade+(report.operationScore!==undefined?' · '+report.operationScore+'/100':'')]){
  const badge=node('span','cxr-record-badge',label);badge.dataset.outcome=report.outcome;badges.append(badge);
 }
 const objective=node('section','cxr-record-objective');
 objective.append(node('small','cxr-hq-kicker','Objective'),node('strong','',report.objective?'Objective completed':report.objectiveSecured?'Secured but not completed':'Objective not completed'));
 root.append(badges,objective);
 const detailBlock=node('details','cxr-record-details');
 detailBlock.append(node('summary','','Report details & event log'));
 const detailBody=node('div','cxr-history-list');detailBlock.append(detailBody);
 const metrics=node('div','cxr-career-metrics');
 for(const [label,value] of [['Duration',Math.floor(report.elapsed/60)+'m '+Math.floor(report.elapsed%60)+'s'],['Participants',String(report.participatingIds.length)],conventional?['Recovered records',report.recoveredEvidence===undefined?'Not recorded':String(report.recoveredEvidence.filter(validRecoveredIntelReceipt).length)]:['Verified evidence',p.evidence===null?'Not recorded':String(p.evidence)],['Casualties',String(new Set(report.casualties).size)]]){
  const cell=node('div');cell.append(node('strong','',value),node('small','',label));metrics.append(cell);
 }
 detailBody.append(metrics);
 if(report.operationScoreBreakdown){
  const ledger=node('section','cxr-record-section');
  ledger.append(node('h3','','Score explanation'));
  for(const line of report.operationScoreBreakdown)
   ledger.append(node('p','campaign-note',line.label+' · '+signed(line.amount)));
  ledger.append(node('strong','',report.operationScore+'/100 · '+report.grade));
  detailBody.append(ledger);
 }
 const participants=node('section','cxr-record-section');participants.append(node('h3','','Squad outcome'));
 for(const person of p.participants){
  const row=node('div','cxr-record-person');
  const state=person.deceased?'Deceased':person.leftBehind?'Missing':report.evacuatedIds?.includes(person.id)?'Evacuated':person.casualty?'Casualty recorded':report.extractedIds?.includes(person.id)?'Extracted':report.handedOverIds?.includes(person.id)?'Handed over':'Participated';
  const badge=node('span','cxr-record-badge',state);badge.dataset.outcome=person.deceased||person.leftBehind||person.casualty&&!report.evacuatedIds?.includes(person.id)?'failure':'success';
  const open=person.historical?a.history:a.personnel;
  row.append(open?button(person.name,()=>open(person.id),'cxr-record-name'):node('strong','',person.name),badge);
  participants.append(row);
 }
 if(!p.participants.length)participants.append(node('p','campaign-note','No participants recorded.'));
 root.append(participants);
 const impact=operationImpact(report);
 if(impact.length){
  const section=node('section','cxr-record-section'),values=node('div','cxr-career-metrics cxr-record-impact');
  section.append(node('h3','','Campaign impact'),values);
  for(const [label,value] of impact){const cell=node('div');cell.append(node('small','',label),node('strong','',value));values.append(cell);}
  root.append(section);
 }
 if(conventional&&(report.commandReceipt||report.continuationOrder||report.routineAllocation)){
  const consequences=node('section','cxr-record-section');consequences.append(node('h3','','Command & replenishment'));
  if(report.commandReceipt)consequences.append(node('p','campaign-note',commandReceiptLabel(report.commandReceipt)));
  if(report.continuationOrder)consequences.append(node('p','campaign-note',continuationReceiptLabel(report.continuationOrder)));
  const allocation=report.routineAllocation;
  if(allocation&&(allocation.ammo||allocation.medical||allocation.sample))consequences.append(node('p','campaign-note','Standard replenishment · '+allocation.ammo+' rounds · '+allocation.medical+' medical packs'+(allocation.sample?' · '+allocation.sample:'')));
  detailBody.append(consequences);
 }
 if(p.standing||p.milestones.length||p.delivered!==null){
  const consequences=node('section','cxr-record-section');consequences.append(node('h3','','Department developments'));
  if(p.standing){const s=p.standing;consequences.append(node('p','',s.standingBefore+' → '+s.standingAfter+' standing ('+(s.standingDelta>0?'+':'')+s.standingDelta+')'),node('p','campaign-note',s.operatingSupport+' CR operating support'));for(const award of s.recognitions)consequences.append(node('p','campaign-distinction',award));}
  if(p.milestones.length)consequences.append(node('p','',p.milestones.map(m=>m.label).join(' · ')+' authorized'));
  if(p.delivered===null&&p.milestones.length)consequences.append(node('p','campaign-note','Historical receipt · delivery not recorded.'));
  else if(p.delivered?.length)consequences.append(node('p','campaign-note','Delivered to HQ · '+p.delivered.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · ')));
  else if(p.delivered!==null)consequences.append(node('p','campaign-note','No physical stock delivered.'));
  detailBody.append(consequences);
 }
 if(report.dispatchAuthorization){const a=report.dispatchAuthorization;const caps=authorizationReceiptIds(a).map(id=>CAPABILITIES.find(x=>x.id===id)?.label??id);detailBody.append(node('p','campaign-note',caps.length?'Capability authorized · '+caps.join(' · ')+' · purchase or issue separately':a.change>0?'Authorization progress improved':a.change<0?'Authorization progress reduced':'Authorization progress unchanged'));}
 if(report.dispatchFunding){const f=report.dispatchFunding;detailBody.append(node('p','campaign-note','Department allocation '+f.allocation+' CR · '+(f.version===2?'grade bonus':'conduct support')+' +'+f.conductSupport+' · overhead −'+f.overhead+' · net +'+f.net+' CR'));}
  if(report.dispatchConduct){const conduct=node('section','cxr-record-closeout');conduct.append(node('h3','',report.operationScore!==undefined?'Operation '+report.grade+' · '+report.operationScore+'/100':'Operational conduct · '+report.dispatchConduct.score+'/100'));for(const f of report.dispatchConduct.factors)conduct.append(node('p','campaign-note',conductLabel(f.id)+' · '+(report.operationScore!==undefined?'':(f.score===null?'Not assessed':f.score+'/100')+' · ')+f.detail));detailBody.append(conduct);}
  if(report.recoveredEvidence?.length)detailBody.append(node('p','campaign-note','Recovered evidence · '+recoveredEvidenceSummary(report.recoveredEvidence)));
 if(p.closeout){
  const detail=node('details','cxr-record-closeout');detail.dataset.campaignDetail='operation:'+report.id;detail.append(node('summary','','Reported lead & documented outcome'));
  const closeout=p.closeout;
  detail.addEventListener('toggle',()=>{if(!detail.open||detail.childElementCount>1)return;for(const [label,value] of [['Reported / unconfirmed',closeout.reported],['Recorded outcome',closeout.recorded],['Force review',closeout.forceEvidence],['Case relationship',closeout.relationship]])detail.append(node('h4','',label),node('p','campaign-note',value));});
  detailBody.append(detail);
 }
 const events=retainedReportEvents(c,report);
 const log=node('section','cxr-record-section');log.append(node('h3','','Retained event log'));
 let shown=0;
 const more=button('Show more events',()=>drawEvents());
 function drawEvents(){
  more.remove();for(const event of events.slice(shown,shown+20))log.append(node('p','campaign-note',careerPersonnelName(c,event.operatorId)+' · '+event.detail));
  shown+=20;if(shown<events.length)log.append(more);
 }
 detailBlock.addEventListener('toggle',()=>{if(detailBlock.open&&!shown){if(events.length)drawEvents();else log.append(node('p','campaign-note','No detailed events retained.'));detailBody.append(log);shown=Math.max(shown,1);}});
 root.append(detailBlock);
 return root;
}
/** Read-only organization history belongs with operation records, never
 * live threat disclosure or an extra campaign navigation destination. */
export function createOrganizationRecords(c:CampaignState):HTMLElement|null{
 const organizations=organizationHistoricalIntel(c);
 if(!organizations.length)return null;
 const root=node('details','campaign-case-history');
 root.dataset.campaignDetail='opposition-records';
 root.append(node('summary','','Opposition records · '+organizations.length+' '+(organizations.length===1?'organization':'organizations')));
 root.addEventListener('toggle',()=>{
  if(!root.open||root.childElementCount>1)return;
  root.append(node('p','campaign-note','Recovered historical references only. Current affiliation and presence are unconfirmed.'));
  for(const org of organizations){
   const group=node('details','campaign-investigation-group');
   group.append(node('summary','',org.label+' · '+org.records+' '+(org.records===1?'record':'records')));
   group.append(node('p','campaign-note',org.sourceOperations+' '+(org.sourceOperations===1?'operation':'operations')+' · latest Day '+org.latestDay));
   for(const report of org.reports)group.append(node('p','campaign-note',report.text));
   root.append(group);
  }
 });
 return root;
}
export function openOppositionRecords(host:HTMLElement,c:CampaignState,openRecord:(id:string)=>void){
 const organizations=organizationHistoricalIntel(c);
 const reports=new Map(c.history.map(r=>[r.contractId,r]));
 return openRecordsDialog(host,'Opposition records','Records',(body,close)=>{
  const notice=node('section','cxr-record-objective');notice.append(node('strong','','Historical reports only'),node('p','campaign-note','Current affiliation and presence are unconfirmed.'));body.append(notice);
  if(!organizations.length)body.append(node('p','campaign-note','No identified organizations in retained records.'));
  for(const org of organizations){
   const group=node('details','cxr-opposition-group');
   const summary=node('summary','');summary.append(node('strong','',org.label),node('small','',org.records+' reports · Latest day '+org.latestDay),node('span','cxr-record-chevron','›'));group.append(summary);
   group.open=organizations.length===1;
   for(const [label,types] of [['Affiliation',['affiliation']],['Equipment',['equipment']],['Contacts',['associates','personnel']]] as const){
    const matching=org.entries.filter(e=>(types as readonly string[]).includes(e.fact.category));
    if(!matching.length)continue;
    const section=node('section','cxr-record-objective');section.append(node('h3','cxr-hq-kicker',label));
    for(const {fact,records,sourceOperations,sourceCaseIds} of matching){
     const entry=node('div','cxr-intel-source');
     entry.append(node('strong','',fact.text));
     if(records>1)entry.append(node('small','campaign-note',records+' matching records across '+sourceOperations+' operations'));
     const retained=sourceCaseIds.flatMap(id=>{const report=reports.get(id);return report?[report]:[];});
     for(const report of retained)entry.append(button('Day '+report.day+' · '+operationTitle(c,report),()=>{close();openRecord(report.id);},'cxr-hq-text-action'));
     if(retained.length!==sourceCaseIds.length)entry.append(node('small','campaign-note',retained.length?'Other original reports no longer retained':(fact.recordedDay!==undefined?'Day '+fact.recordedDay+' · ':'')+'Original report no longer retained'));
     section.append(entry);
    }
    group.append(section);
   }
   body.append(group);
  }
 });
}
export function openOperationReport(host:HTMLElement,c:CampaignState,report:CampaignReport,a:{replay?:(id:string)=>void;personnel?:(id:string)=>void;back?:string}={}){
 return openRecordsDialog(host,'Operation report',a.back??'Operations',(body,close,footer)=>{
  body.append(createOperationRecord(c,report,{
   personnel:a.personnel?id=>{close();a.personnel?.(id);}:undefined,
   history:operatorId=>openPersonnelHistory(host,c,{operatorId,back:'Operation report',openRecord:id=>{
    if(id===report.id)return; // Closing Personnel history already reveals this report.
    const next=c.history.find(r=>r.id===id);
    if(next)openOperationReport(host,c,next,{...a,back:'Operation report'});
   }})
  }));
  const replay=report.replayId;
  if(replay&&a.replay)footer.append(button('Watch replay',()=>{close();a.replay?.(replay);},'campaign-primary'));
  else body.append(node('p','campaign-note',replay?'Replay reference retained · playback unavailable here.':'No replay reference retained.'));
 });
}
export function createOperationHistory(c:CampaignState,a:{state:OperationRecordState;replay?:(id:string)=>void;personnel?:(id:string)=>void}){
 const state=a.state,root=node('div','campaign-career-records-pane cxr-operation-history');
 const head=node('div','cxr-record-list-heading');head.append(node('h2','cxr-hq-kicker','Recent operations'));
 const tools=node('details','cxr-record-search-tools');tools.open=!!state.query||state.filter!=='all';
 tools.append(node('summary','','Search / Filter'));
 const search=node('input','campaign-catalog-search');search.type='search';search.placeholder='Search title, day or grade';search.setAttribute('aria-label','Search operation records');search.value=state.query;
 const filters=node('div','campaign-catalog-filters');filters.dataset.layout='segments';filters.setAttribute('role','group');filters.setAttribute('aria-label','Filter operations');
 const count=node('p','campaign-note');count.setAttribute('aria-live','polite');tools.append(search,filters);head.append(tools);
 const list=node('div','campaign-operation-board cxr-operation-index'),pager=node('div','campaign-catalog-pager');
 const openRecord=(id:string)=>{
  const report=c.history.find(r=>r.id===id);if(!report)return;
  state.selected=id;openOperationReport(root,c,report,a);
 };
 function draw(){
  list.replaceChildren();pager.replaceChildren();const records=filterOperationRecords(c,state.filter,state.query),size=8,pages=Math.max(1,Math.ceil(records.length/size));
  state.page=Math.max(0,Math.min(pages-1,state.page));
  count.hidden=state.filter==='all'&&!state.query.trim();
  count.textContent=records.length+' matching';
  for(const b of filters.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.filter===state.filter));
  for(const r of records.slice(state.page*size,(state.page+1)*size)){
   const b=button('',()=>openRecord(r.id),'campaign-uxr-record-row cxr-record-direct');b.dataset.reportId=r.id;
   const label=operationTitle(c,r),outcome=operationOutcome(r),copy=node('span','cxr-record-row-copy'),grade=node('span','cxr-record-badge',r.grade);
   grade.dataset.outcome=r.outcome;
   copy.append(node('strong','campaign-uxr-record-title',label),node('small','campaign-uxr-record-day','Day '+r.day+' · '+outcome));
   b.append(copy,grade,node('span','cxr-record-chevron','›'));
   b.setAttribute('aria-label',label+' · Day '+r.day+' · '+outcome+' · grade '+r.grade);list.append(b);
  }
  if(!records.length)list.append(node('p','campaign-note',c.history.length?'No matching operations.':'No operations recorded yet.'));
  if(pages>1){const prev=button('Previous',()=>{state.page--;draw();list.querySelector('button')?.focus();});prev.disabled=state.page===0;const next=button('Next',()=>{state.page++;draw();list.querySelector('button')?.focus();});next.disabled=state.page===pages-1;pager.append(prev,node('span','',state.page+1+' / '+pages),next);}
 }
 for(const [id,label] of [['all','All'],['success','Completed'],['unresolved','Unresolved'],['replay','Replay']] as const){const b=button(label,()=>{state.filter=id;state.page=0;draw();});b.dataset.filter=id;filters.append(b);}
 search.addEventListener('input',()=>{state.query=search.value;state.page=0;draw();});
 root.append(head,count,list,pager);draw();
 return {root,openRecord};
}
