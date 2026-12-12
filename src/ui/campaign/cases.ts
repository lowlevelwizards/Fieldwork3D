import type {CampaignState} from '../../campaign-state.ts';
import {campaignIntelBalance} from '../../campaign-state.ts';
import {calendarProjection,canReopenResponse} from '../../dispatch-response-calendar.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {campaignNavIcon} from './section-switcher.ts';
import {CASE_FILTERS,filterCareerCases,projectRevealedInvestigations,summarizeCareerCase,caseStatus} from './cases-summary.ts';
import {createDutyCalendar,type HeadquartersDetailActions} from './headquarters-details.ts';

export type CareerCaseActions=Pick<HeadquartersDetailActions,'review'|'standDown'> & {
 resume:()=>void;team:()=>void;supply:()=>void;reopen?:(id:string)=>void;
 record:(id:string)=>void;filter:string;onFilter:(value:string)=>void;
 selected:string|null;
};
/** Secondary archives can grow over a long career. Construct only the next
 * batch when requested; no nested page navigation or hidden record DOM. */
function appendBatches<T>(body:HTMLElement,items:readonly T[],render:(item:T)=>HTMLElement,size=8){
 let count=0;
 const more=button('Show more',()=>draw());
 function draw(){more.remove();const stop=Math.min(items.length,count+size);for(;count<stop;count++)body.append(render(items[count]!));if(count<items.length){more.textContent='Show more · '+(items.length-count)+' remaining';body.append(more);}}
 draw();
}
export function createCareerCases(c:CampaignState,a:CareerCaseActions){
 const root=node('section','campaign-section cxr-cases');
 const head=node('div','cxr-cases-heading');
 const calendar=calendarProjection(c),open=calendar.open;
 head.append(node('h2','','Cases'),node('small','',open.length+' assigned · Day '+c.day));root.append(head);
 if(calendar.queued.length)root.append(node('p','campaign-note',calendar.queued.length+' pending lead(s) · activated as assignment slots open; no deadline running.'));
 const priorityCount=filterCareerCases(c,'urgent').length;
 const overview=node('div','cxr-case-overview');
 overview.append(node('span','',priorityCount+' priority'),node('span','',open.filter(k=>k.deadline===c.day).length+' due today'),node('span','',campaignIntelBalance(c)+' evidence'));
 root.append(overview);
 if(c.dispatchCareerProfile&&open.length>1){const due=calendar.expiring.length;root.append(node('p','campaign-note',due?'Choose a response carefully: completing an assignment advances one day; '+due+' currently assigned window(s) close today.':'Choose between response urgency, linked evidence, risk and team readiness. Completing a response advances one duty day.'));}
 const accepted=c.contracts.find(k=>k.id===c.activeContractId&&k.status==='accepted');
 if(accepted){
  const committed=node('section','cxr-case-committed');
  committed.append(node('small','','COMMITTED RESPONSE'),node('h3','',campaignIncidentView(c,accepted).title),node('p','campaign-note','Return to on-site planning for this assignment.'),button('Continue deployment',a.resume,'campaign-primary'));
  root.append(committed);
 }else{
  const filters=node('div','campaign-catalog-filters');filters.dataset.layout='segments';filters.setAttribute('role','group');filters.setAttribute('aria-label','Filter assignments');
  const summary=node('small','cxr-cases-count');summary.setAttribute('aria-live','polite');
  const board=node('div','cxr-case-list');
  let selected=CASE_FILTERS.some(([id])=>id===a.filter)?a.filter:'all';
  const draw=()=>{
   const rows=filterCareerCases(c,selected);board.replaceChildren();
   summary.textContent=rows.length+' of '+open.length+' assignments';
   for(const b of filters.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.filter===selected));
   for(const k of rows){
    const p=summarizeCareerCase(c,k);
    const card=button('',()=>a.review(k),'campaign-incident-card cxr-case-card');
    card.dataset.caseId=k.id;card.dataset.priority=p.window.priority;card.dataset.urgent=String(p.urgent);card.dataset.selected=String(k.id===a.selected);
    card.setAttribute('aria-label','Review assignment: '+p.title+' · '+p.location);
    const top=node('span','cxr-case-card-top');
    top.append(node('span','cxr-case-timing',p.timing+' · '+p.window.due),node('span','cxr-case-risk',p.risk));top.lastElementChild?.setAttribute('data-level',String(k.risk));
    const title=node('strong','cxr-case-title',p.title);
    const place=node('span','cxr-case-meta');place.append(campaignNavIcon('site'),node('span','',p.location+' · '+p.site+' · '+p.scale));
    const environment=node('span','cxr-case-meta');environment.append(campaignNavIcon('environment'),node('span','',p.conditions));
    const bottom=node('span','cxr-case-card-bottom');
    bottom.append(node('strong','',p.objective),node('span','',(p.linked?'Linked · ':'')+p.reward+' CR'+(c.dispatchAuthorizations?' base':'')),node('span','cxr-case-chevron','›'));
    card.append(top,title,node('span','cxr-case-story',p.lead),place,environment,bottom);
    if(c.dispatchAuthorizations){const competing=calendar.expiring.filter(x=>x.id!==k.id).length;const why=p.window.priority==='emergency'?'Immediate response window':k.recoveryOperatorId?'Personnel recovery priority':p.linked?'Continues a revealed investigation':k.dispatchCase?.careerBand===0?'Routine patrol opportunity':'Independent assignment';card.append(node('small','campaign-note',why+' · '+calendar.assigned+' assigned / '+calendar.ready+' ready'+(competing?' · '+competing+' other window(s) close today':'')));}
    if(p.window.deferred)card.append(node('small','campaign-note',p.window.window));board.append(card);
   }
   if(!rows.length){
    const empty=node('div','cxr-case-empty');
    empty.append(node('strong','',open.length?'No matching assignments':'No open assignments'),node('p','campaign-note',open.length?'Choose another filter to review available responses.':'Review scheduling or prepare your department.'));
    if(open.length&&selected!=='all')empty.append(button('Show all assignments',()=>{selected='all';a.onFilter(selected);draw();}));
    else if(!open.length)empty.append(button('Prepare team',a.team),button('Review supplies',a.supply));
    board.append(empty);
   }
  };
  for(const [id,label] of CASE_FILTERS){const b=button(label,()=>{selected=id;a.onFilter(id);draw();});b.dataset.filter=id;filters.append(b);}
  root.append(filters,summary,board);draw();
 }
 const investigations=node('details','cxr-case-investigations');investigations.dataset.campaignDetail='case-investigations';
 investigations.append(node('summary','','Investigations & related responses'));
 const route=focusCampaignDetail(investigations,'Investigations','page',body=>{
  const groups=projectRevealedInvestigations(c);
  if(!groups.length){body.append(node('p','campaign-note','No revealed links yet. Related responses appear here when campaign evidence or completed objectives reveal them.'));return;}
  appendBatches(body,groups,g=>{
   const chain=node('section','cxr-investigation-chain');
   chain.append(node('h3','',g.label),node('small','campaign-note',g.nodes.length+' revealed responses'));
   for(const n of g.nodes){
    const entry=node('div','cxr-investigation-node');
    entry.append(node('strong','',n.title),node('small','campaign-note',n.status+' · '+n.location));
    for(const e of g.edges.filter(e=>e.to===n.id)){
     const link=node('div','cxr-investigation-edge');
     link.append(node('strong','','From '+e.source),node('p','campaign-note',e.narrative));
     if(e.evidence)link.append(node('small','campaign-note','Recovered evidence · '+e.evidence));
     entry.append(link);
    }
    if(!accepted&&open.some(k=>k.id===n.id))entry.append(button('Review assignment',()=>{route?.close();a.review(n.contract);}));
    const report=c.history.find(r=>r.contractId===n.id);
    if(report)entry.append(button('View operation record',()=>{route?.close();a.record(report.id);}));
    if(n.reopen&&a.reopen)entry.append(button('Reopen planned follow-up',()=>{route?.close();a.reopen?.(n.id);}));
    chain.append(entry);
   }
   return chain;
  },4);
 });
 root.append(investigations);
 const archive=node('details','cxr-case-archive');archive.dataset.campaignDetail='closed-responses';
 const closed=c.contracts.filter(k=>['completed','failed','expired'].includes(k.status)).sort((a,b)=>b.deadline-a.deadline);
 archive.append(node('summary','','Closed responses · '+closed.length));
 const archiveRoute=focusCampaignDetail(archive,'Closed responses','page',body=>{
  if(!closed.length)body.append(node('p','campaign-note','No closed responses.'));
  appendBatches(body,closed,k=>{
   const row=node('div','cxr-investigation-node');
   row.append(node('strong','',campaignIncidentView(c,k).title),node('small','campaign-note',caseStatus(c,k)+' · Due day '+k.deadline));
   const report=c.history.find(r=>r.contractId===k.id);
   if(report)row.append(button('View operation record',()=>{archiveRoute?.close();a.record(report.id);}));
   else if(k.responseClosure)row.append(node('p','campaign-note','No field outcome recorded.'));
   if(!report&&a.reopen&&canReopenResponse(c,k))row.append(button('Reopen planned follow-up',()=>{archiveRoute?.close();a.reopen?.(k.id);}));
   return row;
  },12);
 });
 root.append(archive);
 root.append(createDutyCalendar(c,{review:a.review,standDown:a.standDown,personnel:()=>a.team(),rewards:a.supply,record:a.record},true));
 return root;
}
