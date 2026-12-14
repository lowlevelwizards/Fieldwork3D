/** Shared calendar and operation receipt presentation for legacy and career HQ.
 * Focused routes defer content construction in the new career workspace. */
import type {CampaignState,Contract} from '../../campaign-state.ts';
import {calendarProjection,responseScheduleLabel,responseTiming} from '../../dispatch-response-calendar.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {projectOperatorCondition} from './team-summary.ts';
import {createCareerReward} from './career-progression.ts';
import type {projectCareerReturn} from './career-return-summary.ts';

export type HeadquartersDetailActions={
 review:(job:Contract)=>void;standDown?:()=>void;
 personnel:(id:string)=>void;rewards:()=>void;record:(id:string)=>void;paint?:()=>void;
};
export function createDutyCalendar(c:CampaignState,actions:HeadquartersDetailActions,compact=false,calendar=calendarProjection(c)){
 const time=node('details','campaign-response-calendar');time.dataset.campaignDetail='response-calendar';
 time.append(node('summary','',compact?'Schedule & responses':'DUTY CALENDAR · DAY '+c.day+' · '+calendar.emergency.length+' EMERGENCY'));
 const populate=(body:HTMLElement)=>{
   const metrics=node('div','campaign-calendar-metrics');
   for(const [label,value] of [['DUE TODAY',calendar.expiring.length],['SCHEDULED',calendar.deferred.length],['DEPLOYABLE',calendar.ready]]){
    const item=node('div','campaign-return-metric');item.append(node('strong','',String(value)),node('small','',String(label)));metrics.append(item);
   }if(!compact)body.append(metrics);else body.append(node('p','campaign-note','Day '+c.day+' · '+(calendar.expiring.length?calendar.expiring.length+' window(s) close today':'No deadlines today')));
   for(const k of calendar.open.slice().sort((a,b)=>a.deadline-b.deadline)){const row=button('',()=>{close();actions.review(k);},'campaign-calendar-case');row.append(node('strong','',campaignIncidentView(c,k).title),node('small','',responseScheduleLabel(k,c.day)));row.dataset.timing=responseTiming(k);row.disabled=compact&&!!c.activeContractId;body.append(row);}
   if(compact&&c.activeContractId)body.append(node('p','campaign-note','Finish the committed assignment before reviewing another response.'));
   if(actions.standDown){
    if(compact){const due=calendar.expiring.map(k=>campaignIncidentView(c,k).title);body.append(node('p','campaign-note',due.length?'Advancing closes: '+due.join('; ')+'. Urgent and emergency closures may reduce standing.':'No current assignment expires when you advance.'));const eligible=c.operators.filter(o=>projectOperatorCondition(o).deployableDays===1);if(eligible.length)body.append(node('p','campaign-note','Expected back on deployable duty: '+eligible.map(o=>o.callsign).join(', ')));const scheduled=calendar.deferred.filter(k=>k.deferredUntil===c.day+1&&k.deadline>c.day);if(scheduled.length)body.append(node('p','campaign-note','Scheduled to become actionable: '+scheduled.map(k=>campaignIncidentView(c,k).title).join('; ')));}
    const advance=button(compact?'Advance to day '+(c.day+1):'ADVANCE ONE DAY',actions.standDown,'campaign-primary');advance.disabled=!!c.activeContractId;body.append(advance);
    body.append(node('p','campaign-note',compact?'Preparation does not advance time.':'Preparation is free in campaign time. Deploying or advancing the calendar uses one day. Expiring emergency and urgent cases reduce standing.'));
   }
   if(calendar.history.length){const records=node('details','campaign-calendar-records');records.append(node('summary','','RECENT SCHEDULING DECISIONS'));
    for(const event of calendar.history)records.append(node('p','campaign-note','DAY '+event.day+' · '+event.kind.toUpperCase()+' · '+event.title+(event.standingDelta?' · '+event.standingDelta+' STANDING':'')));
    body.append(records);
   }
 };
 let route:ReturnType<typeof focusCampaignDetail>;
 const close=()=>route?.close();
 if(compact)route=focusCampaignDetail(time,'Duty schedule','sheet',populate);else populate(time);
 return time;
}

export function createOperationReturn(c:CampaignState,returned:NonNullable<ReturnType<typeof projectCareerReturn>>,availableContracts:Contract[],actions:HeadquartersDetailActions,compact=false){
 const detail=node('details','campaign-duty-return');
 detail.dataset.campaignDetail='latest-response-'+returned.reportId;
 const earned=returned.newCapabilities.length?returned.newCapabilities.map(c=>c.label).join(' · '):returned.newMilestones?.map(m=>m.label).join(' · ');
 const summary=node('summary','',compact?'':returned.headline+' · '+returned.title+(returned.evidence?' · '+returned.evidence+' EVIDENCE':''));
 if(compact){
  const copy=node('span','cxr-hq-row-copy');
  copy.append(node('strong','',returned.headline+' · '+returned.title),node('small','','Day '+returned.day+(returned.evidence?' · '+returned.evidence+' evidence':'')+(earned?' · Unlocked: '+earned:'')));
  summary.append(copy);
  summary.dataset.outcome=returned.headline==='Assignment completed'?'success':'attention';
 }
 detail.append(summary);
 const populate=(body:HTMLElement)=>{
    const update=node('section','campaign-readiness campaign-uxr-readiness campaign-ce-return');
    update.append(node('div','campaign-next-action-eyebrow','LATEST RESPONSE · DAY '+returned.day),
     node('h2','',returned.headline.toUpperCase()),node('h3','',returned.title),
     node('p','campaign-note',returned.story[0]??returned.objective));
    for(const line of returned.story.slice(1))update.append(node('p','campaign-note',line));
    const metrics=node('div','campaign-return-metrics');
    const metric=(label:string,value:string)=>{
     const cell=node('div','campaign-return-metric');
     cell.append(node('strong','',value),node('small','',label));metrics.append(cell);
    };
    if(returned.closeout.partial)update.append(node('p','campaign-note','Partial progress retained — '+returned.objective));
    if(returned.closeout.recovered!==null)metric('VERIFIED INTEL',String(returned.closeout.recovered));
    if(returned.closeout.extracted!==null)metric('OPERATORS EXTRACTED',String(returned.closeout.extracted));
    if(returned.closeout.evacuated!==null)metric('CASUALTIES EVACUATED',String(returned.closeout.evacuated));
    if(returned.closeout.handedOver!==null&&returned.closeout.handedOver>0)metric('HANDED OVER',String(returned.closeout.handedOver));
    if(returned.closeout.leftBehind!==null)metric('LEFT BEHIND',String(returned.closeout.leftBehind));
    if(returned.standingDelta!==null)metric('DEPARTMENT STANDING',(returned.standingDelta>0?'+':'')+returned.standingDelta);
    if(returned.financialReceipt){const f=returned.financialReceipt;metric('INCIDENT ALLOCATION','+'+f.allocation+' CR');metric(f.version===2?'GRADE BONUS':'CONDUCT SUPPORT','+'+f.conductSupport+' CR');metric('OPERATING OVERHEAD','−'+f.overhead+' CR');metric('NET FUNDING','+'+f.net+' CR');}else if(returned.funding)metric('OPERATING SUPPORT','+'+returned.funding+' CR');
    if(metrics.childElementCount)update.append(metrics);
    const reward=createCareerReward(c,()=>{closeReturn();actions.rewards();});if(reward)update.append(reward);
    for(const lead of returned.discoveredLeads)update.append(node('p','campaign-note',lead.description));
    if(returned.recovering.length)update.append(node('h3','','PERSONNEL RECOVERY'));
    for(const person of returned.recovering){
     const row=button('',()=>{closeReturn();actions.personnel(person.id);},'campaign-return-person');
     row.setAttribute('aria-label',person.name+' · '+person.label);
     row.append(node('strong','',person.name),node('small','',person.label+' ›'));
     update.append(row);
    }
    for(const event of returned.dutyEvents)update.append(node('p','campaign-note',event.name+' · '+event.detail));
    for(const event of returned.calendarEvents)update.append(node('p','campaign-note','MISSED RESPONSE · '+event.title+(event.standingDelta?' · '+event.standingDelta+' STANDING':'')));
    for(const person of returned.deceased)update.append(node('p','campaign-note',person.name+' · CONFIRMED DECEASED — SERVICE RECORD RETAINED'));
    for(const person of returned.missing)
     update.append(node('p','campaign-note',person.name+' · MISSING / FATE UNCONFIRMED'));
    if(returned.linked.length){
     const leads=node('div','campaign-ce-connected-leads');
     leads.append(node('h3','','FOLLOW-UP OPPORTUNITIES'),
      node('p','campaign-note','These assignments are linked to the last response. Review the reported lead before committing.'));
     for(const link of returned.linked){
      const job=availableContracts.find(k=>k.id===link.id);
      if(!job)continue;
      leads.append(button((link.recovery?'RECOVERY · ':'RELATED CASE · ')+link.title+
       ' · DAY '+link.deadline,()=>{closeReturn();actions.review(job);}));
     }
     update.append(leads);
    }
    if(returned.newInvestigations.length){
     const arrivals=node('div','campaign-ce-connected-leads');
     arrivals.append(node('h3','','NEW INDEPENDENT INVESTIGATION'),
      node('p','campaign-note','New incident · unrelated to the previous response.'));
     for(const item of returned.newInvestigations){
      const job=availableContracts.find(k=>k.id===item.id);
      if(job)arrivals.append(button(item.title,()=>{closeReturn();actions.review(job);}));
     }
     update.append(arrivals);
    }
    update.append(button('VIEW OPERATION RECORD',()=>{closeReturn();actions.record(returned.reportId);}));
    body.append(update);
 };
 let route:ReturnType<typeof focusCampaignDetail>;
 const closeReturn=()=>route?.close();
 if(compact)route=focusCampaignDetail(detail,'Career developments','page',populate);
 else{populate(detail);route=focusCampaignDetail(detail,'CAREER DEVELOPMENTS');}
 if(route){
  route.dialog.classList.add('campaign-career-return-dialog');
  const footer=node('footer','campaign-career-return-footer');
  footer.append(button('CONTINUE TO HQ',closeReturn,'campaign-primary'));
  route.dialog.append(footer);
 }
 detail.addEventListener('toggle',()=>{if(detail.open)actions.paint?.();});
 return detail;
}
