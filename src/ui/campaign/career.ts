import {isOperationsCareer,operationsForce} from '../../operations-campaign-profile.ts';
import {createRecordsCommand} from './records-command.ts';
import {openPersonnelHistory} from './personnel-history.ts';
import {organizationHistoricalIntel} from '../../campaign-intelligence.ts';
import type {CampaignState} from '../../campaign-state.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {createCampaignSectionSwitcher} from './section-switcher.ts';
import {createCareerProgression} from './career-progression.ts';
import {createOperationHistory,openOppositionRecords,openOperationReport,type OperationRecordState} from './career-records.ts';
import {projectDepartmentRecord} from './career-records-summary.ts';
import {createPersonnelRecord} from './personnel-record.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {projectOperatorCondition} from './team-summary.ts';
import {operatorPortrait} from './team-assignment.ts';

type Actions={section:string;onSection:(id:string)=>void;records:OperationRecordState;supply:()=>void;personnel:()=>void;cases:()=>void;paint:(scope?:HTMLElement)=>void;replay?:(id:string)=>void;inspectPerson:(id:string)=>void};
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
 const progression=()=>{const pane=node('div','campaign-career-progression-pane');const p=createRecordsCommand(c,id=>{const report=c.history.find(r=>r.id===id);if(report)openOperationReport(root,c,report,{replay:a.replay,personnel:a.inspectPerson,paint:a.paint,back:'Command'});})??createCareerProgression(c,a,'career-page');if(p)pane.append(p);return pane;};
 const records=()=>{operations=createOperationHistory(c,{state:a.records,replay:a.replay,personnel:a.inspectPerson,paint:a.paint});const pane=node('div','cec-career-records');pane.append(operations.root,archives());return pane;};
 const archives=()=>{
  const p=projectDepartmentRecord(c),d=p.department,pane=node('div','campaign-career-department-pane cxr-record-archives');
  pane.append(node('h2','cxr-hq-kicker','Archives'));
  const organizations=organizationHistoricalIntel(c).length;
  const routeButton=(label:string,meta:string,run:()=>void)=>{
   const b=button('',run,'cxr-record-archive-link');
   const chevron=node('span','cxr-record-chevron','›');chevron.setAttribute('aria-hidden','true');
   b.append(node('strong','',label));if(meta)b.append(node('small','',meta));b.append(chevron);return b;
  };
  if(operationsCareer) pane.append(routeButton('Opposition records',organizations+' '+(organizations===1?'organization':'organizations'),()=>openOppositionRecords(root,c,openRecord)));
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
   }shown+=8;if(shown<p.archive.length)list.append(more);a.paint(list);}
   body.append(list,inspector);draw();
   if(archived.length){
    const compact=node('section','cxr-record-section');compact.append(node('h3','','Earlier service records'));
    let retained=0;const next=button('Show more earlier records',()=>drawArchived());
    function drawArchived(){next.remove();for(const person of archived.slice(retained,retained+8))compact.append(node('p','campaign-note',(person.serviceName??person.callsign)+' · '+person.status+' · '+person.missions+' operations'));retained+=8;if(retained<archived.length)compact.append(next);}
    body.append(compact);drawArchived();
   }
  });
  archive.addEventListener('toggle',()=>{if(route?.dialog.open)a.paint(route.body);});pane.append(archive);
  pane.append(routeButton('Personnel history','',()=>openPersonnelHistory(root,c,{openRecord,paint:a.paint})));
  if(!operationsCareer){
   const department=node('details','campaign-career-archive-route');
   department.append(node('summary','','Department record'));
   focusCampaignDetail(department,'Department record','page',body=>{
    const metrics=node('div','cxr-career-metrics');
    for(const [label,value] of [['Completed',d.successful+' / '+d.responses],['Documented reviews',d.reviewed],['Unreviewed',p.unreviewed],['Harm responses',d.harmResponses],['Recorded surrenders',d.surrenders],['Lifetime support',d.operatingSupport+' CR']] as const){
     const cell=node('div');cell.append(node('strong','',String(value)),node('small','',label));metrics.append(cell);
    }
    body.append(metrics);
    const honors=node('section','cxr-record-section');honors.append(node('h3','','Department recognition'));
    if(!p.recognitions.length)honors.append(node('p','campaign-note','No recognition earned yet.'));
    for(const r of p.recognitions)honors.append(node('strong','campaign-distinction',r.name),node('small','campaign-note',r.day===null?'Original award report not retained':'Earned day '+r.day));
    body.append(honors);
   });
   pane.append(department);
  }
  return pane;
 };
 const sections=[{id:'records',label:'Operations',content:records}];
 if(!operationsCareer||operationsForce(c))sections.push({id:'progression',label:'Command',content:progression});
 const initial=a.section==='progression'?'progression':'records';
 root.append(createCampaignSectionSwitcher('career-workspace',sections,initial,id=>{a.onSection(id);a.paint(root);}));
 return {root,openRecord};
}
