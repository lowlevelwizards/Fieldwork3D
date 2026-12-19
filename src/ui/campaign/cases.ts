import {isOperationsCareer,operationsForce} from '../../operations-campaign-profile.ts';
import {projectOperationsSummary} from './operations-summary.ts';
import {operationalLinkLabel} from '../../operations-continuity.ts';
import {incidentFundingLabel} from '../../dispatch-career-economy.ts';
import type {CampaignState} from '../../campaign-state.ts';
import {campaignIntelBalance} from '../../campaign-state.ts';
import {calendarProjection,canReopenResponse} from '../../dispatch-response-calendar.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {campaignNavIcon} from './section-switcher.ts';
import {filterCareerCases,projectRevealedInvestigations,summarizeCareerCase,caseStatus} from './cases-summary.ts';
import {createDutyCalendar,type HeadquartersDetailActions} from './headquarters-details.ts';

export type CareerCaseActions=Pick<HeadquartersDetailActions,'review'|'standDown'> & {
 resume:()=>void;team:()=>void;supply:()=>void;reopen?:(id:string)=>void;
 record:(id:string)=>void;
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
 const operations=isOperationsCareer(c);
 const calendar=calendarProjection(c),open=operations?projectOperationsSummary(c).cases.slice().sort((a,b)=>a.deadline-b.deadline||a.id.localeCompare(b.id)):calendar.open;
 const dueToday=operations?open.filter(k=>k.deadline===c.day).length:calendar.expiring.length;
 const priorityCount=filterCareerCases(c,'urgent',open).length;
 const head=node('div','cxr-cases-heading');
 head.append(node('strong','',open.length+' '+(operations?(open.length===1?'order':'orders'):(open.length===1?'assignment':'assignments'))),node('small','',[priorityCount?priorityCount+' priority':'',dueToday?dueToday+' due today':''].filter(Boolean).join(' · ')));
 root.append(head);
 if(operations){
  const pressure=Object.entries(c.regionalPressure).filter(([,value])=>value!==0);
  root.append(node('p','campaign-note',(operationsForce(c)?'Recon support':'Intelligence')+' · '+campaignIntelBalance(c)));
  root.append(node('p','campaign-note','Command offers two orders early and up to three as your detachment gains experience. Recovery and linked orders may add urgent choices.'));
  if(pressure.length)root.append(node('p','campaign-note','Regional pressure · '+pressure.map(([region,value])=>region+' '+(value>0?'+':'')+value).join(' · ')));
 }
 const accepted=c.contracts.find(k=>k.id===c.activeContractId&&k.status==='accepted');
 if(accepted){
  const committed=node('section','cxr-case-committed');
  committed.append(node('small','',operations?'COMMITTED ORDER':'COMMITTED RESPONSE'),node('h3','',campaignIncidentView(c,accepted).title),node('p','campaign-note','Return to on-site planning for this assignment.'),button('Continue deployment',a.resume,'campaign-primary'));
  root.append(committed);
 }else{
  const board=node('div','cxr-case-list');
  for(const k of open){
   const p=summarizeCareerCase(c,k);
   const card=button('',()=>a.review(k),'campaign-incident-card cxr-case-card');
   card.dataset.caseId=k.id;card.dataset.priority=p.window.priority;card.dataset.urgent=String(p.urgent);card.dataset.selected=String(k.id===a.selected);
   card.setAttribute('aria-label',(operations?'Review order: ':'Review assignment: ')+p.title+' · '+p.location+' · '+p.deadlineLabel);
   const top=node('span','cxr-case-card-top');
   top.append(node('span','cxr-case-timing',p.deadlineLabel),node('span','cxr-case-risk',p.risk));top.lastElementChild?.setAttribute('data-level',String(k.risk));
   const place=node('span','cxr-case-meta');place.append(campaignNavIcon('site'),node('span','',p.site.charAt(0).toUpperCase()+p.site.slice(1)+' · '+p.location+' · '+p.scale));
   const bottom=node('span','cxr-case-card-bottom');
   bottom.append(node('strong','',p.objective),node('span','',(p.investigationDepth?'Response '+p.investigationDepth+' · ':p.linked?'Linked · ':'')+(operations?incidentFundingLabel(c,k):p.funding?p.funding.minimum+'–'+p.funding.maximum+' CR net est.':p.reward+' CR')),node('span','cxr-case-chevron','›'));
   card.append(top,node('strong','cxr-case-title',p.title),place);
   if(p.hasDeploymentTime||p.exceptionalConditions){const environment=node('span','cxr-case-meta'+(p.exceptionalConditions?' cxr-case-exception':''));environment.append(campaignNavIcon('environment'),node('span','',p.conditions));card.append(environment);}
   if(operations&&k.continuity)card.append(node('small','cxr-case-meta',operationalLinkLabel(k.continuity)));
   if(k.recoveryOperatorId)card.append(node('small','cxr-case-exception','Personnel recovery'));
   card.append(bottom);board.append(card);
  }
  if(!open.length){const empty=node('div','cxr-case-empty');empty.append(node('strong','',operations?'No open orders':'No open assignments'),node('p','campaign-note',operations?'Prepare the team or review supplies.':'Review scheduling or prepare your department.'),button('Prepare team',a.team),button('Review supplies',a.supply));board.append(empty);}
  root.append(board);
 }
 if(!operations){
 const investigations=node('details','cxr-case-investigations');investigations.dataset.campaignDetail='case-investigations';
 investigations.append(node('summary','','Investigations'+(calendar.queued.length?' · '+calendar.queued.length+' pending':'')));
 const route=focusCampaignDetail(investigations,'Investigations','page',body=>{
  const groups=projectRevealedInvestigations(c);
  body.append(node('small','campaign-note',campaignIntelBalance(c)+' evidence available'));
  const grouped=new Set(groups.flatMap(g=>g.nodes.map(n=>n.id)));const unlinked=calendar.queued.filter(k=>!grouped.has(k.id));
  if(unlinked.length){const pending=node('section','cxr-investigation-chain');pending.append(node('h3','','Unlinked pending reports'),node('p','campaign-note','Awaiting assignment capacity. No deadline is running.'));appendBatches(pending,unlinked,k=>{const p=summarizeCareerCase(c,k),row=node('div','cxr-investigation-node');row.append(node('strong','',p.title),node('small','campaign-note',p.objective+' · '+p.location),node('p','campaign-note',p.lead));return row;});body.append(pending);}
  if(!groups.length){body.append(node('p','campaign-note','No revealed links yet. Related responses appear here when campaign evidence or completed objectives reveal them.'));return;}
  appendBatches(body,groups,g=>{
   const chain=node('section','cxr-investigation-chain');
   const title=node('div','cec-investigation-heading');title.append(node('h3','',g.label),node('small','campaign-note',g.nodes.length+' revealed · '+g.nodes.filter(n=>calendar.queued.some(k=>k.id===n.id)).length+' pending'));chain.append(title);
   for(const n of g.nodes){
    const entry=node('div','cxr-investigation-node cec-graph-node');entry.dataset.caseId=n.id;
    entry.dataset.caseStatus=n.contract.status;entry.dataset.pending=String(calendar.queued.some(k=>k.id===n.id));entry.append(node('strong','',n.title),node('small','campaign-note',n.status+' · '+n.location));
    for(const e of g.edges.filter(e=>e.to===n.id)){
     const link=node('details','cxr-investigation-edge');
     link.append(node('summary','',(e.evidence?'Evidence · '+e.evidence:'Reported connection')+' · From '+e.source),node('p','campaign-note',e.narrative));
     entry.append(link);
    }
    if(!accepted&&open.some(k=>k.id===n.id))entry.append(button('Review assignment',()=>{route?.close();a.review(n.contract);}));
    const report=c.history.find(r=>r.contractId===n.id);
    if(report)entry.append(button('Operation record ›',()=>{a.record(report.id);},'cec-inline-record'));
    if(n.reopen&&a.reopen)entry.append(button('Reopen planned follow-up',()=>{route?.close();a.reopen?.(n.id);}));
    chain.append(entry);
   }
   return chain;
  },4);
 });
 root.append(investigations);
 }
 const archive=node('details','cxr-case-archive');archive.dataset.campaignDetail='closed-responses';
 const recorded=new Set(c.history.map(r=>r.contractId));
 const closed=c.contracts.filter(k=>k.status==='expired'&&!recorded.has(k.id)).sort((a,b)=>b.deadline-a.deadline);
 archive.append(node('summary','','Non-field history · '+closed.length));
 const archiveRoute=focusCampaignDetail(archive,operations?'Closed orders':'Non-field response history','sheet',body=>{
  if(!closed.length)body.append(node('p','campaign-note','No closed responses.'));
  appendBatches(body,closed,k=>{
   const row=node('div','cxr-investigation-node');
   row.append(node('strong','',campaignIncidentView(c,k).title),node('small','campaign-note',caseStatus(c,k)+' · Due day '+k.deadline));
   const report=c.history.find(r=>r.contractId===k.id);
   if(report)row.append(button('View operation record',()=>{archiveRoute?.close();a.record(report.id);}));
   else if(k.responseClosure)row.append(node('p','campaign-note','No field outcome recorded.'));
   if(!operations&&!report&&a.reopen&&canReopenResponse(c,k))row.append(button('Reopen planned follow-up',()=>{archiveRoute?.close();a.reopen?.(k.id);}));
   return row;
  },12);
 });
 const secondary=node('div','cxr-case-secondary');if(!operations)secondary.append(createDutyCalendar(c,{review:a.review,standDown:a.standDown,personnel:()=>a.team(),rewards:a.supply,record:a.record},true,calendar));if(closed.length)secondary.append(archive);root.append(secondary);
 return root;
}
