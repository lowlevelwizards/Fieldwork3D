import {committedCampaignOrder,createCommittedOrder} from './committed-order.ts';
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
import {filterCareerCases,projectRevealedInvestigations,summarizeCareerCase,caseStatus,orderPlanningMap} from './cases-summary.ts';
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
 const accepted=committedCampaignOrder(c);
 if(accepted){
  root.append(createCommittedOrder(c,accepted,a.resume));
  root.append(node('p','cxr-case-after',operations?'Other orders reopen after deployment.':'Other assignments reopen after deployment.'));
 }else{
  const special=operations?open.filter(k=>k.recoveryOperatorId||k.continuity):[];
  const ordinary=special.length?open.filter(k=>!k.recoveryOperatorId&&!k.continuity):open;
  const dueToday=operations?ordinary.filter(k=>k.deadline===c.day).length:calendar.expiring.length;
  const priorityCount=filterCareerCases(c,'urgent',ordinary).length;
  const noun=operations?'order':'assignment';
  if(ordinary.length){
   const head=node('div','cxr-cases-heading');
   head.append(node('strong','',ordinary.length+' '+noun+(ordinary.length===1?'':'s')+' available'));
   const counts=[priorityCount?priorityCount+' priority':'',dueToday?dueToday+' due today':''].filter(Boolean);
   if(counts.length)head.append(node('small','',counts.join(' · ')));
   root.append(head);
  }
  const board=node('div','cxr-case-list');
  function orderCard(k:typeof open[number]){
   const p=summarizeCareerCase(c,k);
   const card=button('',()=>a.review(k),'campaign-incident-card cxr-case-card');
   card.dataset.caseId=k.id;card.dataset.priority=p.window.priority;card.dataset.urgent=String(p.urgent);card.dataset.selected=String(k.id===a.selected);
   const planning=operations&&!k.recoveryOperatorId&&!k.continuity?orderPlanningMap(c,k):null;
   card.setAttribute('aria-label',(operations?'Review order: ':'Review assignment: ')+[p.title,p.location,p.deadlineLabel,planning].filter(Boolean).join(' · '));
   const top=node('span','cxr-case-card-top');
   top.append(node('span','cxr-case-timing',p.deadlineLabel),node('span','cxr-case-risk',p.risk));top.lastElementChild?.setAttribute('data-level',String(k.risk));
   const place=node('span','cxr-case-meta');place.append(campaignNavIcon('site'),node('span','',p.site.charAt(0).toUpperCase()+p.site.slice(1)+' · '+p.location+' · '+p.scale));
   const bottom=node('span','cxr-case-card-bottom');
   bottom.append(node('strong','',p.objective),node('span','',(p.investigationDepth?'Response '+p.investigationDepth+' · ':p.linked?'Linked · ':'')+(operations?incidentFundingLabel(c,k):p.funding?p.funding.minimum+'–'+p.funding.maximum+' CR net est.':p.reward+' CR')),node('span','cxr-case-chevron','›'));
   card.append(node('strong','cxr-case-title',p.title),top,place);
   const differentiator=k.recoveryOperatorId?'Personnel recovery':
    operations&&k.continuity?operationalLinkLabel(k.continuity):
    planning?[planning,p.exceptionalConditions?p.conditions:null].filter(Boolean).join(' · '):
    p.exceptionalConditions||p.hasDeploymentTime?p.conditions:null;
   if(differentiator){
    const cue=node('span','cxr-case-meta cxr-case-exception');
    if(planning)cue.append(campaignNavIcon('intel'));
    else if(differentiator===p.conditions)cue.append(campaignNavIcon('environment'));
    cue.append(node('span','',differentiator));card.append(cue);
   }
   card.append(bottom);return card;
  }
  board.append(...ordinary.map(orderCard));
  if(!open.length){const empty=node('div','cxr-case-empty');empty.append(node('strong','',operations?'No open orders':'No open assignments'),node('p','campaign-note',operations?'Prepare the team or review supplies.':'Review scheduling or prepare your department.'),button('Prepare team',a.team),button('Review supplies',a.supply));board.append(empty);}
  if(ordinary.length||!open.length)root.append(board);
  if(special.length){
   const head=node('div','cxr-cases-heading');head.append(node('strong','','Priority opportunities'),node('small','',special.length+' open'));
   const linked=node('div','cxr-case-list');linked.append(...special.map(orderCard));root.append(head,linked);
  }
  if(operations&&open.length){
   const regions=new Set(open.map(order=>order.region));
   const pressure=Object.entries(c.regionalPressure).filter(([region,value])=>regions.has(region)&&value!==0);
   const support=campaignIntelBalance(c);
   if(support>0||pressure.length){
    const context=node('details','cxr-order-context');
    context.append(node('summary','','Recon & regional context'));
    if(support>0)context.append(node('p','campaign-note',(operationsForce(c)?'Recon support':'Intelligence')+' · '+support));
    if(pressure.length)context.append(node('p','campaign-note','Regional pressure · '+pressure.map(([region,value])=>region+' '+(value>0?'+':'')+value).join(' · ')));
    root.append(context);
   }
  }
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
 const secondary=node('div','cxr-case-secondary');if(!operations)secondary.append(createDutyCalendar(c,{review:a.review,standDown:a.standDown,personnel:()=>a.team(),rewards:a.supply,record:a.record},true,calendar));if(closed.length)secondary.append(archive);if(secondary.childElementCount)root.append(secondary);
 return root;
}
