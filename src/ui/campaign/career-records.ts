import {CAPABILITIES,authorizationReceiptIds} from '../../dispatch-career-authorizations.ts';
import {conductLabel} from '../../dispatch-operational-assessment.ts';
import type {CampaignState,CampaignReport} from '../../campaign-state.ts';
import {organizationHistoricalIntel} from '../../campaign-intelligence.ts';
import {recoveredEvidenceSummary,validRecoveredIntelReceipt} from '../../breach-optional-intel.ts';
import {operationsForce} from '../../operations-campaign-profile.ts';
import {commandReceiptLabel} from '../../career-command-policy.ts';
import {continuationReceiptLabel} from '../../operations-continuity.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {operationTitle,operationOutcome,filterOperationRecords,projectOperationRecord,type OperationFilter} from './career-records-summary.ts';
import {careerGrantLabel} from './career-progression.ts';
export type OperationRecordState={selected:string|null;filter:OperationFilter;query:string;page:number};
export function createOperationRecord(c:CampaignState,r:CampaignReport,a:{replay?:(id:string)=>void;personnel?:(id:string)=>void}){
 const p=projectOperationRecord(c,r),root=node('article','campaign-operation-record cxr-operation-report');
 if(!p)return root;
 const report=p.report,conventional=!!operationsForce(c);root.dataset.reportId=report.id;
 root.append(node('small','campaign-note','Day '+report.day+' · Grade '+report.grade+(conventional&&report.operationScore!==undefined?' · '+report.operationScore+'/100':'')),node('h2','',p.title));
 const outcome=node('strong','cxr-operation-outcome',p.outcome);outcome.dataset.outcome=report.outcome;
 root.append(outcome,node('p','campaign-note',report.objective?'Objective recorded complete':'Objective recorded incomplete'));
 const metrics=node('div','cxr-career-metrics');
 for(const [label,value] of [['Duration',Math.floor(report.elapsed/60)+'m '+Math.floor(report.elapsed%60)+'s'],['Participants',String(report.participatingIds.length)],conventional?['Recovered records',report.recoveredEvidence===undefined?'Not recorded':String(report.recoveredEvidence.filter(validRecoveredIntelReceipt).length)]:['Verified evidence',p.evidence===null?'Not recorded':String(p.evidence)],['Casualties',String(new Set(report.casualties).size)]]){
  const cell=node('div');cell.append(node('strong','',value),node('small','',label));metrics.append(cell);
 }
 root.append(metrics);
 if(report.replayId&&a.replay)root.append(button('Watch replay',()=>a.replay?.(report.replayId!),'campaign-primary'));
 else root.append(node('p','campaign-note',report.replayId?'Replay reference retained · playback unavailable here.':'No replay reference retained.'));
 const participants=node('section','cxr-record-section');participants.append(node('h3','','Personnel'));
 for(const person of p.participants){
  const row=node('div','cxr-record-person');const copy=node('div');
  copy.append(node('strong','',person.name),node('small','campaign-note',person.deceased?'Confirmed deceased':person.leftBehind?'Left behind during response':person.casualty?'Casualty recorded':'Participated'));
  row.append(copy);
  if(a.personnel&&c.operators.some(o=>o.id===person.id&&o.status!=='retired'&&o.status!=='lost'))row.append(button('Service record',()=>a.personnel?.(person.id)));
  participants.append(row);
 }
 root.append(participants);
 if(conventional&&(report.commandReceipt||report.continuationOrder||report.routineAllocation)){
  const consequences=node('section','cxr-record-section');consequences.append(node('h3','','Command & replenishment'));
  if(report.commandReceipt)consequences.append(node('p','campaign-note',commandReceiptLabel(report.commandReceipt)));
  if(report.continuationOrder)consequences.append(node('p','campaign-note',continuationReceiptLabel(report.continuationOrder)));
  const allocation=report.routineAllocation;
  if(allocation&&(allocation.ammo||allocation.medical||allocation.sample))consequences.append(node('p','campaign-note','Standard replenishment · '+allocation.ammo+' rounds · '+allocation.medical+' medical packs'+(allocation.sample?' · '+allocation.sample:'')));
  root.append(consequences);
 }
 if(p.standing||p.milestones.length||p.delivered!==null){
  const consequences=node('section','cxr-record-section');consequences.append(node('h3','','Department developments'));
  if(p.standing){const s=p.standing;consequences.append(node('p','',s.standingBefore+' → '+s.standingAfter+' standing ('+(s.standingDelta>0?'+':'')+s.standingDelta+')'),node('p','campaign-note',s.operatingSupport+' CR operating support'));for(const award of s.recognitions)consequences.append(node('p','campaign-distinction',award));}
  if(p.milestones.length)consequences.append(node('p','',p.milestones.map(m=>m.label).join(' · ')+' authorized'));
  if(p.delivered===null&&p.milestones.length)consequences.append(node('p','campaign-note','Historical receipt · delivery not recorded.'));
  else if(p.delivered?.length)consequences.append(node('p','campaign-note','Delivered to HQ · '+p.delivered.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · ')));
  else if(p.delivered!==null)consequences.append(node('p','campaign-note','No physical stock delivered.'));
  root.append(consequences);
 }
 if(report.dispatchAuthorization){const a=report.dispatchAuthorization;const caps=authorizationReceiptIds(a).map(id=>CAPABILITIES.find(x=>x.id===id)?.label??id);root.append(node('p','campaign-note',caps.length?'Capability authorized · '+caps.join(' · ')+' · purchase or issue separately':a.change>0?'Authorization progress improved':a.change<0?'Authorization progress reduced':'Authorization progress unchanged'));}
 if(report.dispatchFunding){const f=report.dispatchFunding;root.append(node('p','campaign-note','Department allocation '+f.allocation+' CR · '+(f.version===2?'grade bonus':'conduct support')+' +'+f.conductSupport+' · overhead −'+f.overhead+' · net +'+f.net+' CR'));}
  if(report.dispatchConduct){const conduct=node('section','cxr-record-closeout');conduct.append(node('h3','',report.operationScore!==undefined?'Operation '+report.grade+' · '+report.operationScore+'/100':'Operational conduct · '+report.dispatchConduct.score+'/100'));for(const f of report.dispatchConduct.factors)conduct.append(node('p','campaign-note',conductLabel(f.id)+' · '+(report.operationScore!==undefined?'':(f.score===null?'Not assessed':f.score+'/100')+' · ')+f.detail));root.append(conduct);}
  if(report.recoveredEvidence?.length)root.append(node('p','campaign-note','Recovered evidence · '+recoveredEvidenceSummary(report.recoveredEvidence)));
 if(p.closeout){
  const detail=node('details','cxr-record-closeout');detail.dataset.campaignDetail='operation:'+report.id;detail.append(node('summary','','Reported lead & documented outcome'));
  const closeout=p.closeout;
  detail.addEventListener('toggle',()=>{if(!detail.open||detail.childElementCount>1)return;for(const [label,value] of [['Reported / unconfirmed',closeout.reported],['Recorded outcome',closeout.recorded],['Force review',closeout.forceEvidence],['Case relationship',closeout.relationship]])detail.append(node('h4','',label),node('p','campaign-note',value));});
  root.append(detail);
 }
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
export function createOperationHistory(c:CampaignState,a:{state:OperationRecordState;replay?:(id:string)=>void;personnel?:(id:string)=>void}){
 const state=a.state,root=node('div','campaign-career-records-pane cxr-operation-history');
 const search=node('input','campaign-catalog-search');search.type='search';search.placeholder='Search title, day or grade';search.setAttribute('aria-label','Search operation records');search.value=state.query;
 const filters=node('div','campaign-catalog-filters');filters.dataset.layout='segments';filters.setAttribute('role','group');filters.setAttribute('aria-label','Filter operations');
 const count=node('p','campaign-note');count.setAttribute('aria-live','polite');
 const list=node('div','campaign-operation-board cxr-operation-index'),pager=node('div','campaign-catalog-pager');
 const inspector=node('section','campaign-uxr-record-inspector');
 const detail=node('details','cxr-operation-route');detail.dataset.campaignDetail='selected-operation';detail.append(node('summary','','View selected operation'),inspector);
 let inspectedId:string|null=null;
 function mountInspector(){const report=c.history.find(r=>r.id===state.selected);if(!report||inspectedId===report.id)return;inspector.replaceChildren(createOperationRecord(c,report,{replay:a.replay,personnel:id=>{route?.close();a.personnel?.(id);}}));inspectedId=report.id;}
 const route=focusCampaignDetail(detail,'Operation record');
 detail.addEventListener('toggle',()=>{if(detail.open)mountInspector();});
 function select(r:CampaignReport,open=false){
  state.selected=r.id;if(inspectedId!==r.id){inspector.replaceChildren();inspectedId=null;}
  detail.querySelector('summary')!.textContent='View selected operation · Day '+r.day;
  for(const b of list.querySelectorAll<HTMLButtonElement>('button'))b.setAttribute('aria-current',String(b.dataset.reportId===r.id));
  if(open){mountInspector();detail.open=true;}
 }
 function draw(){
  list.replaceChildren();pager.replaceChildren();const records=filterOperationRecords(c,state.filter,state.query),size=8,pages=Math.max(1,Math.ceil(records.length/size));
  state.page=Math.max(0,Math.min(pages-1,state.page));
  count.textContent=records.length+' matching · '+c.history.length+' retained operations';
  for(const b of filters.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.filter===state.filter));
  const page=records.slice(state.page*size,(state.page+1)*size);
  for(const r of page){
   const b=button('',()=>select(r,true),'campaign-uxr-record-row');b.dataset.reportId=r.id;
   b.append(node('span','campaign-uxr-record-day','Day '+r.day),node('strong','campaign-uxr-record-title',operationTitle(c,r)),node('span','campaign-uxr-record-result',operationOutcome(r)+' · '+r.grade));
   b.setAttribute('aria-label','Inspect day '+r.day+' · '+operationTitle(c,r)+' · '+operationOutcome(r)+' · grade '+r.grade);list.append(b);
  }
  const selected=page.find(r=>r.id===state.selected)??page[0];detail.hidden=!selected;
  if(selected)select(selected);else{inspector.replaceChildren();inspectedId=null;list.append(node('p','campaign-note',c.history.length?'No matching records.':'First shift · no completed responses recorded yet.'));}
  if(pages>1){const prev=button('Previous',()=>{state.page--;draw();});prev.disabled=state.page===0;const next=button('Next',()=>{state.page++;draw();});next.disabled=state.page===pages-1;pager.append(prev,node('span','',state.page+1+' / '+pages),next);}
 }
 for(const [id,label] of [['all','All'],['success','Completed'],['unresolved','Unresolved'],['replay','Replay']] as const){const b=button(label,()=>{state.filter=id;state.page=0;draw();});b.dataset.filter=id;filters.append(b);}
 search.addEventListener('input',()=>{state.query=search.value;state.page=0;draw();});
 root.append(node('h2','','Operations'),search,filters,count,list,pager,detail);
 const selected=c.history.find(r=>r.id===state.selected);
 if(selected){const records=filterOperationRecords(c,state.filter,state.query);const index=records.findIndex(r=>r.id===selected.id);if(index>=0)state.page=Math.floor(index/8);}
 draw();
 const openRecord=(id:string)=>{const report=c.history.find(r=>r.id===id);if(!report)return;state.filter='all';state.query='';search.value='';state.page=Math.floor(c.history.slice().reverse().findIndex(r=>r.id===id)/8);state.selected=id;draw();select(report,true);};
 return {root,openRecord};
}
