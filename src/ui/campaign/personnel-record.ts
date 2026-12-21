import type {CampaignState,CampaignOperator} from '../../campaign-state.ts';
import {openPersonnelHistory} from './personnel-history.ts';
import {personnelProfile} from '../../campaign-personnel.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {projectPersonnelRecord,operationTitle,operationOutcome} from './career-records-summary.ts';
export function createPersonnelRecord(c:CampaignState,p:CampaignOperator,a:{record?:(id:string)=>void;replay?:(id:string)=>void;compact?:boolean;paint?:(scope?:HTMLElement)=>void}={}){
 const r=projectPersonnelRecord(c,p),profile=personnelProfile(p),root=node('section','cxr-personnel-record');
 root.append(node('h3','','Service record'),node('p','campaign-note',a.compact?'Joined day '+p.joinedDay:p.background+' · '+profile.experience+' · Joined day '+p.joinedDay));
 const metrics=node('div','cxr-career-metrics');
 for(const [label,value] of [['Operations',p.missions],['Completed',p.successful],['Injuries',p.injuries]] as const){const cell=node('div');cell.append(node('strong','',String(value)),node('small','',label));metrics.append(cell);}
 root.append(metrics);
 if(a.compact)root.append(button('Personnel history',()=>openPersonnelHistory(root,c,{operatorId:p.id,openRecord:a.record,paint:a.paint}),'cec-record-link'));
 if(p.distinctions.length){const awards=node('section','cxr-record-section');awards.append(node('h3','','Distinctions'));for(const label of p.distinctions)awards.append(node('p','campaign-distinction',label));root.append(awards);}
 const operations=node('section','cxr-record-section');operations.append(node('h3','','Retained operations'));
 let shown=0;const more=button('Show more',()=>draw());
 function draw(){more.remove();const end=Math.min(shown+6,r.operations.length);for(;shown<end;shown++){
  const report=r.operations[shown],row=a.record?button('',()=>a.record?.(report.id),'cxr-team-record-row cec-record-link'):node('div','cxr-team-record-row'),copy=node('div','cxr-team-copy');
  copy.append(node('strong','',operationTitle(c,report)),node('small','','Day '+report.day+' · '+operationOutcome(report)+' · '+report.grade));row.append(copy);
  if(a.record)row.append(node('span','','›'));
  else if(report.replayId&&a.replay)row.append(button('Watch',()=>a.replay?.(report.replayId!)));
  operations.append(row);
 }if(shown<r.operations.length)operations.append(more);}
 if(!r.operations.length)operations.append(node('p','campaign-note','No retained operation records.'));
 draw();root.append(operations);
 if(r.links.length){const links=node('section','cxr-record-section');links.append(node('h3','','Shared service'));for(const link of r.links.slice(0,6)){const colleague=c.operators.find(o=>o.id===link.id);links.append(node('p','campaign-note',(colleague?.serviceName??colleague?.callsign??'Personnel record unavailable')+' · '+link.count+' shared operations'+(link.rescues?' · '+link.rescues+' verified recoveries':'')));}root.append(links);}
 if(a.compact)return root;
 const events=node('details','campaign-inline-service');events.dataset.campaignDetail='operator-service:'+p.id;events.append(node('summary','','Detailed service events'));
 events.addEventListener('toggle',()=>{if(!events.open||events.childElementCount>1)return;const list=node('div','cxr-record-section');let n=0;const next=button('Show more events',()=>append());function append(){next.remove();for(const e of r.events.slice(n,n+12))list.append(node('p','campaign-note','Day '+e.day+' · '+e.detail));n+=12;if(n<r.events.length)list.append(next);}append();if(!r.events.length)list.append(node('p','campaign-note','No recorded events.'));events.append(list);});root.append(events);
 return root;
}
