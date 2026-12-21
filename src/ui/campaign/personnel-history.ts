import type {CampaignState,CampaignReport,CareerEvent} from '../../campaign-state.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {operationTitle} from './career-records-summary.ts';
import {operatorPortrait} from './team-assignment.ts';
import {openRecordsDialog} from './records-dialog.ts';

// Tactical telemetry stays in the operation report. These are personnel outcomes,
// including later transitions that must not overwrite the original mission.
const labels:Record<string,string>={
 'operator-deceased':'Deceased','operator-missing':'Missing','operator-recovered':'Recovered',
 'casualty-evacuated':'Evacuated','return-to-duty':'Returned to duty','lasting-injury':'Lasting injury',
 'medical-unavailable':'Unavailable','restricted-duty':'Restricted duty',wounded:'Wounded',
 'casualty-aftercare':'In aftercare','medical-follow-up':'Follow-up',distinction:'Distinction',
 'first-success':'First success','first-deployment':'First operation',extracted:'Extracted'
};
const priority=['operator-deceased','operator-missing','operator-recovered','casualty-evacuated','return-to-duty','lasting-injury','medical-unavailable','restricted-duty','wounded','casualty-aftercare','medical-follow-up','distinction','first-success','first-deployment','extracted'];
function personnelHistoryName(c:CampaignState,id:string){
 const person=c.operators.find(o=>o.id===id)??c.personnelArchive?.find(o=>o.id===id);
 return person?.serviceName??person?.callsign??'Personnel record unavailable';
}
export function retainedReportEvents(c:CampaignState,r:CampaignReport){
 return [...new Map([...r.events,...c.journal.filter(e=>e.operationId===r.id)].map(e=>[e.id,e])).values()];
}
export function projectPersonnelHistory(c:CampaignState,operatorId?:string){
 const reports=new Map(c.history.map(r=>[r.id,r]));
 const events=new Map<string,CareerEvent>();
 for(const r of c.history){
  for(const e of r.events)events.set(e.id,e.operationId?e:{...e,operationId:r.id});
  const fallback=(ids:string[]|undefined,kind:string,detail:string)=>{
   for(const id of ids??[]){const key='report:'+r.id+':'+id+':'+kind;events.set(key,{id:key,day:r.day,operatorId:id,operationId:r.id,kind,detail});}
  };
  fallback(r.leftBehindIds,'operator-missing','Left behind; fate unconfirmed.');
  fallback(r.deceasedIds,'operator-deceased','Death confirmed in this report.');
  fallback(r.evacuatedIds,'casualty-evacuated','Evacuated from the operation.');
  fallback(r.extractedIds,'extracted','Extracted from the operation.');
  if(r.missingRecoveredId)fallback([r.missingRecoveredId],'operator-recovered','Recovered from the field.');
 }
 for(const e of c.journal){const old=events.get(e.id);events.set(e.id,e.operationId||!old?.operationId?e:{...e,operationId:old.operationId});}
 const groups=new Map<string,{day:number;report?:CampaignReport;people:Map<string,CareerEvent[]>}>();
 for(const e of events.values()){
  if(!Object.hasOwn(labels,e.kind)||operatorId&&operatorId!==e.operatorId)continue;
  const groupId=e.day+'|'+(e.operationId??'');
  const group=groups.get(groupId)??{day:e.day,report:e.operationId?reports.get(e.operationId):undefined,people:new Map<string,CareerEvent[]>()};
  const entries=group.people.get(e.operatorId)??[];
  const redundant=entries.findIndex(ev=>ev.kind===e.kind&&(ev.id.startsWith('report:')||e.id.startsWith('report:')));
  if(redundant<0)entries.push(e);else if(!e.id.startsWith('report:'))entries[redundant]=e;
  group.people.set(e.operatorId,entries);groups.set(groupId,group);
 }
 return [...groups.values()].reverse().sort((a,b)=>b.day-a.day).map(group=>({...group,rows:[...group.people].map(([id,entries])=>({
  id,entries,headline:[...entries].sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind))[0]!.kind
 }))}));
}
export function createPersonnelHistory(c:CampaignState,a:{operatorId?:string;openRecord?:(id:string)=>void;paint?:(scope:HTMLElement)=>void}={}){
 const root=node('div','cxr-history-list'),selection=node('select','campaign-catalog-search');
 selection.setAttribute('aria-label','Filter by operator');
 const all=projectPersonnelHistory(c),ids=new Set(all.flatMap(g=>g.rows.map(p=>p.id)));
 if(a.operatorId)ids.add(a.operatorId);
 selection.append(new Option('All operators',''),...[...ids].sort((x,y)=>personnelHistoryName(c,x).localeCompare(personnelHistoryName(c,y))).map(id=>new Option(personnelHistoryName(c,id),id)));
 selection.value=a.operatorId??'';
 const content=node('div','cxr-history-list');root.append(selection,content);
 let page=0;const more=button('Show more',()=>{page++;draw(false);});
 function draw(reset:boolean){
  if(reset)content.replaceChildren();
  more.remove();
  const groups=selection.value?all.map(g=>({...g,rows:g.rows.filter(r=>r.id===selection.value)})).filter(g=>g.rows.length):all;
  if(!groups.length){content.append(node('p','campaign-note','No retained personnel milestones.'));return;}
  for(const g of groups.slice(page*8,(page+1)*8)){
   const section=node('section','cxr-history-group');section.append(node('small','cxr-hq-kicker','Day '+g.day),node('h3','',g.report?operationTitle(c,g.report):'Service update'));
   for(const p of g.rows){
    const name=personnelHistoryName(c,p.id),person=c.operators.find(o=>o.id===p.id),details=node('details','cxr-history-person');
    const summary=node('summary','');
    summary.append(person?operatorPortrait(c,person):node('span','cxr-history-initials',name.slice(0,2)),node('strong','',name));
    const badge=node('span','cxr-record-badge',labels[p.headline]);
    badge.dataset.outcome=['operator-missing','operator-deceased','wounded','medical-unavailable','lasting-injury'].includes(p.headline)?'failure':'success';
    summary.append(badge,node('span','cxr-record-chevron','›'));details.append(summary);
    for(const e of p.entries)details.append(node('p','campaign-note',e.detail));
    section.append(details);
   }
   if(g.report&&a.openRecord){const id=g.report.id;section.append(button('Open operation report',()=>a.openRecord?.(id),'cxr-hq-text-action'));}
   content.append(section);
  }
  if((page+1)*8<groups.length)content.append(more);
  a.paint?.(root);
 }
 selection.addEventListener('change',()=>{page=0;draw(true);});
 draw(true);return root;
}
export function openPersonnelHistory(host:HTMLElement,c:CampaignState,a:{operatorId?:string;back?:string;openRecord?:(id:string)=>void;paint?:(scope:HTMLElement)=>void}={}){
 const dialog=openRecordsDialog(host,'Personnel history',a.back??(a.operatorId?'Profile':'Records'),(body,close)=>{
  body.append(createPersonnelHistory(c,{...a,openRecord:a.openRecord?id=>{close();a.openRecord?.(id);}:undefined}));
 });
 a.paint?.(dialog);return dialog;
}
