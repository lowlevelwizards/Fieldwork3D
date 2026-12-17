import {campaignDutyPolicy} from '../../campaign-personnel-readiness.ts';
import {SQUAD_IDENTIFICATION_COLORS,campaignRecruitCandidates,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {personnelProfile} from '../../campaign-personnel.ts';
import {readinessLabel} from '../../campaign-personnel-readiness.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {careerAssignmentChoices,projectCareerTeam,projectOperatorCondition} from './team-summary.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';

export function operatorPortrait(c:CampaignState,p:CampaignOperator,full=false){
 const host=node('div',full?'campaign-selected-model cxr-team-model':'campaign-uxr-slot-avatar',p.callsign.slice(0,2));
 host.dataset.campaignPortrait=p.id;
 if(full)host.dataset.campaignPortraitFrame='full';
 host.style.setProperty('--uxr-operator-color',p.squadColor??SQUAD_IDENTIFICATION_COLORS[Math.max(0,c.operators.indexOf(p))%SQUAD_IDENTIFICATION_COLORS.length]);
 host.setAttribute('aria-hidden','true');return host;
}
function recruitChoices(c:CampaignState,run:(choice:number)=>void,close:()=>void,assign?:(choice:number)=>void){
 const p=projectCareerTeam(c),root=node('div','cxr-team-recruitment');
 root.append(node('h3','','Recruit personnel'));
 if(p.recruitBlock){root.append(node('p','campaign-note',p.recruitBlock));return root;}
 for(const [i,candidate] of campaignRecruitCandidates(c).entries()){
  const row=node('div','cxr-team-candidate');
  const copy=node('div','cxr-team-copy');copy.append(node('strong','',candidate.serviceName??candidate.callsign),node('small','',candidate.background+' · '+personnelProfile(candidate).disposition));
  const actions=node('div','cxr-team-recruit-actions');
  const price=(p.recruitCost?p.recruitCost+' CR':'No charge')+(c.logistics?' · standard issue included':'');
  actions.append(button('Recruit · '+price,()=>{close();run(i);}));
  if(assign)actions.append(button('Recruit & assign · '+price,()=>{close();assign(i);}));
  row.append(copy,actions);root.append(row);
 }
 return root;
}
export function createCareerAssignmentPicker(c:CampaignState,handlers:CampaignHandlers,openRecruitment:()=>void){
 const dialog=node('dialog','campaign-focused-detail campaign-slot-dialog');
 dialog.setAttribute('aria-label','Change assignment');
 const close=()=>{if(dialog.open)dialog.close();};
 let origin:HTMLElement|null=null;
 dialog.addEventListener('close',()=>{if(origin?.isConnected)origin.focus({preventScroll:true});});
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 function open(slot:number){
  const p=projectCareerTeam(c);
  if(p.locked||slot<0||slot>c.squadIds.length||slot>=p.capacity)return;
  origin=document.activeElement instanceof HTMLElement?document.activeElement:null;
  dialog.replaceChildren();
  const head=node('header');head.append(node('h2','',slot===c.squadIds.length?'Add operator':'Change slot '+(slot+1)),button('BACK',close,'campaign-detail-back'));
  const body=node('div','campaign-focused-body campaign-uxr-picker-options');
  const choices=careerAssignmentChoices(c,slot);
  if(!choices.some(choice=>choice.enabled))body.append(node('p','campaign-note','No personnel currently eligible for this assignment.'));
  for(const choice of choices){
   const o=choice.operator,assigned=c.squadIds.includes(o.id);
   const b=button(o.callsign+' · '+readinessLabel(o,true)+(assigned?' · Assigned':''),()=>{close();handlers.assignSlot(slot,o.id);},'campaign-uxr-picker-choice');
   b.disabled=!choice.enabled;b.setAttribute('aria-label','Assign '+o.callsign+' to slot '+(slot+1));body.append(b);
  }
  if(slot===c.squadIds.length)body.append(button('Review recruitment',()=>{close();openRecruitment();},'cxr-team-recruit-link'));
  else if(slot<c.squadIds.length&&c.squadIds.length>1&&handlers.removeDeploymentMember){
   body.append(node('p','campaign-note','Return this operator to the department roster; their issued equipment and record are retained.'),button('Remove from team',()=>{close();handlers.removeDeploymentMember?.(c.squadIds[slot]);}));
  }
  dialog.append(head,body);if(!dialog.open)dialog.showModal();
  head.querySelector('button')?.focus({preventScroll:true});
 }
 return {dialog,open};
}
export function createCareerRosterRoute(c:CampaignState,handlers:CampaignHandlers,select:(id:string)=>void,paint:()=>void,inline=false){
 const p=projectCareerTeam(c),detail=node('details','campaign-personnel-reserve-route cxr-team-roster-route');
 detail.dataset.campaignDetail='recruitment';
 const summary=node('summary','');const copy=node('span','cxr-team-copy');
 copy.append(node('strong','','Department roster · '+p.active.length+'/'+p.rosterCapacity),node('small','',p.reserves.length+' reserve'+(p.reserves.length===1?'':'s')+' · '+p.readyReserves+' deployable'+(!p.recruitBlock?' · Recruitment available':'')));
 summary.append(copy);detail.append(summary);
 const reserves=node('section','cec-reserves');
 if(inline){reserves.append(node('h3','','Reserve personnel · '+p.reserves.length));for(const o of p.reserves){const b=button('',()=>select(o.id),'cxr-team-roster-member');b.dataset.operatorId=o.id;const copy=node('span','cxr-team-copy');copy.append(node('strong','',o.serviceName??o.callsign),node('small','',projectOperatorCondition(o,campaignDutyPolicy(c)).label));b.append(operatorPortrait(c,o),copy,node('span','','›'));reserves.append(b);}summary.replaceChildren(node('span','','Recruitment · '+p.active.length+'/'+p.rosterCapacity+' roster places'));}
 const route=focusCampaignDetail(detail,inline?'Recruitment':'Department roster & recruitment',inline?'sheet':'page',body=>{
  if(!inline){body.append(node('h3','','Reserve & recovery'),node('p','campaign-note',p.ready+' of '+c.squadIds.length+' assigned deployable · '+p.capacity+' maximum field team'));
  if(!p.reserves.length)body.append(node('p','campaign-note','No reserve personnel. Assigned operators are available on the Team page.'));
  for(const o of p.reserves){
   const b=button('',()=>{route?.close();select(o.id);},'cxr-team-roster-member');
   b.dataset.operatorId=o.id;b.setAttribute('aria-label','Inspect '+o.callsign+' · '+(c.squadIds.includes(o.id)?'assigned':'reserve'));
   const copy=node('span','cxr-team-copy');
   copy.append(node('strong','',o.serviceName??o.callsign),node('small','',(c.squadIds.includes(o.id)?'Assigned':'Reserve')+' · '+projectOperatorCondition(o,campaignDutyPolicy(c)).label));
   b.append(operatorPortrait(c,o),copy,node('span','','›'));body.append(b);
  }
  }
  if(p.active.length<p.rosterCapacity)body.append(node('p','campaign-note',(p.rosterCapacity-p.active.length)+' open roster place'+(p.rosterCapacity-p.active.length===1?'':'s')));
  body.append(recruitChoices(c,handlers.recruit,()=>route?.close(),c.squadIds.length<p.capacity&&!p.locked?handlers.recruitAndAssign:undefined));
 });
 detail.addEventListener('toggle',()=>{if(detail.open)paint();});if(inline)detail.dataset.inlineRoster='true';return Object.assign(detail,{reserveOverview:reserves});
}
