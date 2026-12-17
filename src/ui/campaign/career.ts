import {isOperationsCareer,operationsForce} from '../../operations-campaign-profile.ts';
import {createOperationsCommandSummary} from './headquarters.ts';
import type {CampaignState} from '../../campaign-state.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {createCampaignSectionSwitcher} from './section-switcher.ts';
import {createCareerProgression} from './career-progression.ts';
import {createOperationHistory,createOrganizationRecords,type OperationRecordState} from './career-records.ts';
import {projectDepartmentRecord} from './career-records-summary.ts';
import {createPersonnelRecord} from './personnel-record.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {projectOperatorCondition} from './team-summary.ts';
import {operatorPortrait} from './team-assignment.ts';

type Actions={section:string;onSection:(id:string)=>void;records:OperationRecordState;supply:()=>void;personnel:()=>void;cases:()=>void;paint:()=>void;replay?:(id:string)=>void;inspectPerson:(id:string)=>void};
export function createCareerWorkspace(c:CampaignState,a:Actions){
 const operationsCareer=isOperationsCareer(c);
 const root=node('section','campaign-section campaign-chronicle cxr-career');
 let operations:ReturnType<typeof createOperationHistory>|null=null;
 const openRecord=(id:string)=>{
  if(!c.history.some(r=>r.id===id))return;
  a.records.selected=id;
  root.querySelector<HTMLButtonElement>('#career-workspace-records-tab')?.click();
  operations?.openRecord(id);
 };
 const progression=()=>{const pane=node('div','campaign-career-progression-pane');const p=operationsCareer?createOperationsCommandSummary(c):createCareerProgression(c,a,'career-page');if(p)pane.append(p);return pane;};
 const records=()=>{operations=createOperationHistory(c,{state:a.records,replay:a.replay,personnel:a.inspectPerson});const pane=node('div','cec-career-records');pane.append(operations.root,department());return pane;};
 const department=()=>{
  const p=projectDepartmentRecord(c),d=p.department,pane=node('div','campaign-career-department-pane');
  if(!operationsCareer){
  const metrics=node('div','cxr-career-metrics');
  for(const [label,value] of [['Completed',d.successful+' / '+d.responses],['Documented reviews',d.reviewed],['Unreviewed',p.unreviewed],['Harm responses',d.harmResponses],['Recorded surrenders',d.surrenders],['Lifetime support',d.operatingSupport+' CR']] as const){
   const cell=node('div');cell.append(node('strong','',String(value)),node('small','',label));metrics.append(cell);
  }
  pane.append(metrics);
  const honors=node('section','cxr-record-section');honors.append(node('h3','','Department recognition'));
  if(!p.recognitions.length)honors.append(node('p','campaign-note','No recognition earned yet.'));
  for(const r of p.recognitions)honors.append(node('strong','campaign-distinction',r.name),node('small','campaign-note',r.day===null?'Original award report not retained':'Earned day '+r.day));
  pane.append(honors);
  }
  const opposition=createOrganizationRecords(c);if(opposition)pane.append(opposition);
  const archived=c.personnelArchive??[];
  const archive=node('details','campaign-career-archive-route');archive.dataset.campaignDetail='service-archive';archive.append(node('summary','','Service archive · '+(p.archive.length+archived.length)));
  const route=focusCampaignDetail(archive,'Service archive','page',body=>{
   if(!p.archive.length&&!archived.length)body.append(node('p','campaign-note','No former or missing personnel.'));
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
   if(archived.length){
    const compact=node('section','cxr-record-section');compact.append(node('h3','','Earlier service records'));
    let retained=0;const next=button('Show more earlier records',()=>drawArchived());
    function drawArchived(){next.remove();for(const person of archived.slice(retained,retained+8))compact.append(node('p','campaign-note',(person.serviceName??person.callsign)+' · '+person.status+' · '+person.missions+' operations'));retained+=8;if(retained<archived.length)compact.append(next);}
    body.append(compact);drawArchived();
   }
  });
  archive.addEventListener('toggle',()=>{if(archive.open)a.paint();});pane.append(archive);
  const events=node('details','campaign-career-timeline');events.dataset.campaignDetail='personnel-milestones';events.append(node('summary','','Personnel milestones'));
  focusCampaignDetail(events,'Personnel milestones','page',body=>{
   const relevant=c.journal.filter(e=>['wounded','first-deployment','first-success','objective','intel','down','distinction','operator-missing','operator-recovered','casualty-evacuated','operator-deceased','return-to-duty','restricted-duty','medical-unavailable','lasting-injury','medical-follow-up'].includes(e.kind)).slice().reverse();
   let n=0;const more=button('Show more',()=>draw());function draw(){more.remove();for(const e of relevant.slice(n,n+12)){
    const person=c.operators.find(o=>o.id===e.operatorId),row=node('div','cxr-team-record-row'),copy=node('div','cxr-team-copy');copy.append(node('strong','',person?.serviceName??person?.callsign??'Personnel record unavailable'),node('small','','Day '+e.day+' · '+e.detail));row.append(copy);body.append(row);
   }n+=12;if(n<relevant.length)body.append(more);}draw();if(!relevant.length)body.append(node('p','campaign-note','No retained personnel milestones.'));
  });pane.append(events);
  return pane;
 };
 const sections=[{id:'records',label:'Records',content:records}];
 if(!operationsCareer||operationsForce(c)){
  const development={id:'progression',label:operationsCareer?'Command':'Development',content:progression};
  if(operationsCareer)sections.push(development);else sections.unshift(development);
 }
 const initial=operationsCareer&&a.section==='progression'?'records':a.section==='department'?'records':a.section;
 root.append(createCampaignSectionSwitcher('career-workspace',sections,initial,id=>{a.onSection(id);a.paint();}));
 return {root,openRecord};
}
