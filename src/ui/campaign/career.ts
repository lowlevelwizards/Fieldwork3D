import {careerTrustLabel} from '../../dispatch-career-authorizations.ts';
import type {CampaignState} from '../../campaign-state.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {createCampaignSectionSwitcher} from './section-switcher.ts';
import {createCareerProgression} from './career-progression.ts';
import {createOperationHistory,type OperationRecordState} from './career-records.ts';
import {projectDepartmentRecord} from './career-records-summary.ts';
import {createPersonnelRecord} from './personnel-record.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {projectOperatorCondition} from './team-summary.ts';
import {operatorPortrait} from './team-assignment.ts';

type Actions={section:string;onSection:(id:string)=>void;records:OperationRecordState;supply:()=>void;personnel:()=>void;cases:()=>void;paint:()=>void;replay?:(id:string)=>void;inspectPerson:(id:string)=>void};
export function createCareerWorkspace(c:CampaignState,a:Actions){
 const root=node('section','campaign-section campaign-chronicle cxr-career');
 let operations:ReturnType<typeof createOperationHistory>|null=null;
 const openRecord=(id:string)=>{
  if(!c.history.some(r=>r.id===id))return;
  a.records.selected=id;
  root.querySelector<HTMLButtonElement>('#career-workspace-records-tab')?.click();
  operations?.openRecord(id);
 };
 const progression=()=>{const pane=node('div','campaign-career-progression-pane');const p=createCareerProgression(c,a,'career-page');if(p)pane.append(p);return pane;};
 const records=()=>{operations=createOperationHistory(c,{state:a.records,replay:a.replay,personnel:a.inspectPerson});return operations.root;};
 const department=()=>{
  const p=projectDepartmentRecord(c),d=p.department,pane=node('div','campaign-career-department-pane');
  const standing=node('section','cxr-department-standing');
  standing.append(node('h2','','Department standing'),node('strong','cxr-standing-value',c.dispatchAuthorizations?careerTrustLabel(c.dispatchAuthorizations,d.standing):p.tier),node('small','campaign-note',c.dispatchAuthorizations?'Current operational confidence':'Legacy career · new authorizations begin after a reviewed response'));
  const bar=node('progress','');bar.max=100;bar.value=d.standing;bar.setAttribute('aria-label','Department standing');if(!c.dispatchCareerProfile)standing.append(bar);
  if(p.latest)standing.append(node('p','campaign-note',(p.latest.standingDelta>0?'+':'')+p.latest.standingDelta+' last response · '+p.latest.operatingSupport+' CR support'));
  standing.append(node('p','campaign-note','Operational standing is not a legal finding. Unreviewed responses do not establish absence of harm.'));pane.append(standing);
  const metrics=node('div','cxr-career-metrics');
  for(const [label,value] of [['Completed',d.successful+' / '+d.responses],['Documented reviews',d.reviewed],['Unreviewed',p.unreviewed],['Harm responses',d.harmResponses],['Recorded surrenders',d.surrenders],['Lifetime support',d.operatingSupport+' CR']] as const){
   const cell=node('div');cell.append(node('strong','',String(value)),node('small','',label));metrics.append(cell);
  }
  pane.append(metrics);
  const honors=node('section','cxr-record-section');honors.append(node('h3','','Department recognition'));
  if(!p.recognitions.length)honors.append(node('p','campaign-note','No recognition earned yet.'));
  for(const r of p.recognitions)honors.append(node('strong','campaign-distinction',r.name),node('small','campaign-note',r.day===null?'Original award report not retained':'Earned day '+r.day));
  pane.append(honors);
  const archive=node('details','campaign-career-archive-route');archive.dataset.campaignDetail='service-archive';archive.append(node('summary','','Service archive · '+p.archive.length));
  const route=focusCampaignDetail(archive,'Service archive','page',body=>{
   if(!p.archive.length)body.append(node('p','campaign-note','No former or missing personnel.'));
   const list=node('div','cxr-archive-list'),inspector=node('div','cxr-archive-inspector');
   let shown=0;const more=button('Show more',()=>draw());
   function draw(){more.remove();for(const person of p.archive.slice(shown,shown+8)){
    const state=projectOperatorCondition(person);
    const row=button('',()=>{inspector.replaceChildren(createPersonnelRecord(c,person,{record:id=>{route?.close();openRecord(id);},replay:a.replay}));for(const b of list.querySelectorAll<HTMLButtonElement>('button[data-operator-id]'))b.setAttribute('aria-pressed',String(b.dataset.operatorId===person.id));inspector.scrollIntoView({block:'nearest'});},'cxr-team-roster-member');
    row.dataset.operatorId=person.id;row.setAttribute('aria-pressed','false');
    const copy=node('div','cxr-team-copy');copy.append(node('strong','',person.serviceName??person.callsign),node('small','',state.label+(person.confirmedDeathDay!==undefined?' · Day '+person.confirmedDeathDay:'')+' · '+person.missions+' operations'));
    row.append(operatorPortrait(c,person),copy);list.append(row);
   }shown+=8;if(shown<p.archive.length)list.append(more);a.paint();}
   body.append(list,inspector);draw();
  });
  archive.addEventListener('toggle',()=>{if(archive.open)a.paint();});pane.append(archive);
  const events=node('details','campaign-career-timeline');events.dataset.campaignDetail='personnel-milestones';events.append(node('summary','','Personnel milestones'));
  focusCampaignDetail(events,'Personnel milestones','page',body=>{
   const relevant=c.journal.filter(e=>['wounded','first-deployment','first-success','objective','intel','down','distinction','operator-missing','operator-recovered','casualty-evacuated','operator-deceased','return-to-duty','restricted-duty','medical-unavailable','lasting-injury','medical-follow-up'].includes(e.kind)).slice().reverse();
   let n=0;const more=button('Show more',()=>draw());function draw(){more.remove();for(const e of relevant.slice(n,n+12)){
    const person=c.operators.find(o=>o.id===e.operatorId),row=node('div','cxr-team-record-row'),copy=node('div','cxr-team-copy');copy.append(node('strong','',person?.serviceName??person?.callsign??'Personnel record unavailable'),node('small','','Day '+e.day+' · '+e.detail));row.append(copy);body.append(row);
   }n+=12;if(n<relevant.length)body.append(more);}draw();if(!relevant.length)body.append(node('p','campaign-note','No retained personnel milestones.'));
  });pane.append(events);
  const calendar=node('details','cxr-career-schedule');calendar.dataset.campaignDetail='career-schedule';calendar.append(node('summary','','Scheduling record · '+p.schedule.length));
  focusCampaignDetail(calendar,'Scheduling record','page',body=>{let n=0;const more=button('Show more',()=>draw());function draw(){more.remove();for(const e of p.schedule.slice(n,n+12))body.append(node('p','campaign-note','Day '+e.day+' · '+e.kind+' · '+e.title+(e.standingDelta?' · '+e.standingDelta+' standing':'')));n+=12;if(n<p.schedule.length)body.append(more);}draw();if(!p.schedule.length)body.append(node('p','campaign-note','No recorded scheduling decisions.'));});pane.append(calendar);
  pane.append(button('Review investigations in Cases',a.cases),button('Manage active personnel',a.personnel));
  return pane;
 };
 root.append(createCampaignSectionSwitcher('career-workspace',[{id:'progression',label:'Progression',content:progression},{id:'records',label:'Operations',content:records},{id:'department',label:'Department',content:department}],a.section,id=>{a.onSection(id);a.paint();}));
 return {root,openRecord};
}
