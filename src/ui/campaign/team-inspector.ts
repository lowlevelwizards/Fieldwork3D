import type {CampaignState,CampaignOperator} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';
import {SKILL_NAMES} from '../../campaign-state.ts';
import {personnelProfile,personnelCompetencies,personnelMedicalCompetency,personnelStatus} from '../../campaign-personnel.ts';
import {sharedService} from '../../campaign-history.ts';
import {historicalDispatchIncident} from '../../dispatch-incident-context.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {effectiveDispatchSetup} from '../../dispatch-campaign-setup.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {createCampaignSectionSwitcher} from './section-switcher.ts';
import {createCampaignQuickKit} from './quick-kit.ts';
import {projectOperatorCondition,projectCareerTeam} from './team-summary.ts';
import {operatorPortrait} from './team-assignment.ts';

export type TeamInspectorActions={
 handlers:CampaignHandlers;paint:(scope?:HTMLElement)=>void;openLoadout:(id:string)=>void;changeSlot:(slot:number)=>void;
 sections:Map<string,string>;kitSections:Map<string,string>;
};
export function createCareerOperatorInspector(c:CampaignState,p:CampaignOperator,a:TeamInspectorActions){
 const h=a.handlers,condition=projectOperatorCondition(p),team=projectCareerTeam(c),slot=c.squadIds.indexOf(p.id);
 const personal=personnelProfile(p),competencies=personnelCompetencies(p);
 const card=node('article','campaign-person cxr-team-inspector');card.dataset.operatorId=p.id;
 const identity=node('header','cxr-team-identity');
 const copy=node('div','cxr-team-copy');
 copy.append(node('h2','cxr-team-name',p.serviceName??p.callsign),
  node('small','',p.background+' · '+personal.experience),
  node('span','cxr-team-trait',p.trait+' · '+p.missions+' operation'+(p.missions===1?'':'s')));
 const status=node('span','cxr-team-status',condition.label);status.dataset.duty=condition.duty;
 copy.append(status,node('small','',slot>=0?'Deployment slot '+(slot+1):'Department reserve'));
 if(condition.duty==='unavailable'&&condition.deployableDays!==null)copy.append(node('small','','Eligible in '+condition.deployableDays+' day'+(condition.deployableDays===1?'':'s')));
 const studio=button('Edit appearance',()=>h.openStudio(p.id),'cxr-team-appearance');studio.disabled=team.locked;
 studio.setAttribute('aria-label','Edit '+p.callsign+' appearance in Operator Studio');copy.append(studio);
 identity.append(operatorPortrait(c,p,true),copy);card.append(identity);
 function loadout(){
  const pane=node('div','campaign-inspector-loadout');
  pane.append(createCampaignQuickKit(c,p,{...h,paintAssets:a.paint,initialOptionsSection:a.kitSections.get(p.id),onOptionsSection:id=>a.kitSections.set(p.id,id)}));
  const actions=node('div','campaign-person-actions cxr-team-actions');
  const full=button('Open Operator Studio',()=>a.openLoadout(p.id));full.disabled=team.locked;full.setAttribute('aria-label','Open '+p.callsign+' loadout');
  actions.append(full);pane.append(actions);return pane;
 }
 function personnel(){
  const pane=node('div','campaign-inspector-personnel');
  const care=node('section','cxr-team-care');
  care.append(node('h3','','Duty & recovery'));
  if(condition.category&&condition.category!=='fit')care.append(node('p','campaign-note',condition.category.replaceAll('-',' ')));
  const timeline=node('div','cxr-team-timeline');
  const metric=(title:string,detail:string)=>{const cell=node('div','cxr-team-copy');cell.append(node('strong','',title),node('small','',detail));timeline.append(cell);};
  metric(condition.deployableDays===null?'Unavailable':condition.deployableDays===0?'Deployable now':'Day '+(c.day+condition.deployableDays), 'Field eligibility');
  metric(condition.recoveryDays===null?'Not applicable':condition.recoveryDays===0?'Complete':'Day '+(c.day+condition.recoveryDays),'Recovery complete');
  care.append(timeline);
  if(condition.recoveryDays!==null&&condition.recoveryDays>0){
   const remaining=condition.recoveryDays,total=Math.max(remaining,p.aftercare?.initialDays??remaining);
   const progress=node('progress','');progress.max=total;progress.value=total-remaining;progress.setAttribute('aria-label','Recovery progress');care.append(progress,node('small','campaign-note',remaining+' of '+total+' recovery days remaining'));
  }
  if(condition.lasting)care.append(node('p','campaign-note','Lasting injury · restricted duty after recovery; 8% handling reduction in the field.'));
  else if(condition.duty==='restricted'&&p.recoveryDays)care.append(node('p','campaign-note','Restricted duty: reduced movement, aim and health, with slower reloads.'));
  else if(condition.fullDutyDays!==null&&condition.fullDutyDays>0)care.append(node('p','campaign-note','Full duty expected on day '+(c.day+condition.fullDutyDays)+'.'));
  if(condition.followUp){
   const price=effectiveDispatchSetup(c).economy==='unlimited'?0:90;
   const treat=button('Follow-up care · '+(price?price+' CR':'No charge')+' · −1 day',()=>h.treat(p.id),'campaign-primary');
   treat.disabled=team.locked||c.funds<price;care.append(treat);
  }else if(p.aftercare?.followUpUsed&&p.recoveryDays)care.append(node('p','campaign-note','Follow-up completed; remaining recovery advances with duty days.'));
  pane.append(care);
  const assignment=node('section','campaign-inspector-section');
  assignment.append(node('h3','','Deployment assignment'));
  if(slot>=0){
   const change=button('Change slot '+(slot+1),()=>a.changeSlot(slot));change.disabled=team.locked;assignment.append(change);
   if(h.removeDeploymentMember&&c.squadIds.length>1){
    const remove=button('Remove from team',()=>h.removeDeploymentMember?.(p.id));remove.disabled=team.locked;assignment.append(remove,node('p','campaign-note','Returns to the roster; equipment and service record stay with the operator.'));
   }
  }else{
   const add=button('Add to team',()=>h.assignSlot(c.squadIds.length,p.id));add.disabled=team.locked||condition.duty==='unavailable'||c.squadIds.length>=team.capacity;assignment.append(add);
   if(c.operators.filter(o=>o.status==='available'||o.status==='reserve').length>1){
    const retire=button('Retire from service',()=>h.retire(p.id));retire.disabled=team.locked;retire.setAttribute('aria-label','Retire '+p.callsign);assignment.append(retire);
   }
  }
  if(team.locked)assignment.append(node('p','campaign-note','Assignment locked during committed deployment.'));
  pane.append(assignment);
  const skills=node('section','campaign-skill-glance');
  skills.setAttribute('aria-label','Operator skills');skills.append(node('h3','','Skills'),node('p','campaign-note','Strength · '+competencies[0]!.label+' · '+competencies[0]!.level));
  for(const skill of SKILL_NAMES){
   const value=Math.round(p.skills[skill]*100),metric=node('div','campaign-skill-metric');
   const line=node('div','campaign-skill');line.append(node('span','',skill.replace(/([A-Z])/g,' $1')),node('span','',String(value)));
   const bar=node('div','campaign-skill-track');const fill=node('div','campaign-skill-fill');fill.style.width=value+'%';bar.append(fill);metric.append(line,bar);skills.append(metric);
  }
  const medical=personnelMedicalCompetency(p);
  skills.append(node('p','campaign-note',medical.level+' · '+medical.episodes+' credited treatments'+(medical.proficiency?' · '+Math.round(medical.proficiency*12)+'% faster application':'')));
  pane.append(skills);return pane;
 }
 function record(){
  const pane=node('div','campaign-inspector-record');
  pane.append(node('h3','','Service record'),node('p','campaign-note','Joined day '+p.joinedDay+' · '+p.successful+' completed responses'),node('p','campaign-note',personal.disposition+' · '+personal.experience));
  for(const distinction of p.distinctions.slice(-4))pane.append(node('p','campaign-distinction','✦ '+distinction));
  const reports=c.history.filter(r=>r.participatingIds.includes(p.id)).slice(-8).reverse();
  for(const report of reports){
   const job=c.contracts.find(k=>k.id===report.contractId);
   const title=historicalDispatchIncident(c,report)?.title??(job?campaignIncidentView(c,job).title:'Recorded response');
   const row=node('div','cxr-team-record-row');const copy=node('div','cxr-team-copy');
   copy.append(node('strong','',title),node('small','','Day '+report.day+' · '+report.outcome+' · '+report.grade));
   row.append(copy);
   if(report.replayId&&h.openCampaignReplay)row.append(button('Watch',()=>h.openCampaignReplay?.(report.replayId!)));
   pane.append(row);
  }
  if(!reports.length)pane.append(node('p','campaign-note','No recorded operations yet.'));
  for(const friend of sharedService(c,p.id).slice(0,2)){
   const person=c.operators.find(o=>o.id===friend.id);
   pane.append(node('p','campaign-note',(person?.serviceName??person?.callsign??friend.id)+' · '+friend.count+' shared operations'+(friend.rescues?' · '+friend.rescues+' verified recovery events':'')+(person?' · '+personnelStatus(person):'')));
  }
  const log=node('details','campaign-inline-service');log.dataset.campaignDetail='operator-service:'+p.id;
  log.append(node('summary','','Detailed service events'));
  log.addEventListener('toggle',()=>{if(!log.open||log.childElementCount>1)return;for(const e of c.journal.filter(e=>e.operatorId===p.id).slice(-12).reverse())log.append(node('p','campaign-note','Day '+e.day+' · '+e.detail));if(log.childElementCount===1)log.append(node('p','campaign-note','No recorded events.'));});
  pane.append(log);return pane;
 }
 const inspector=createCampaignSectionSwitcher('operator-'+p.id,[{id:'loadout',label:'Loadout',content:loadout},{id:'personnel',label:'Personnel',content:personnel},{id:'record',label:'Service record',content:record}],a.sections.get(p.id)??(condition.duty==='unavailable'?'personnel':'loadout'),section=>{a.sections.set(p.id,section);a.paint();});
 card.append(inspector);return card;
}
