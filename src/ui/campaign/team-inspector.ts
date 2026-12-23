import {campaignDutyPolicy} from '../../campaign-personnel-readiness.ts';
import type {CampaignState,CampaignOperator} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';
import {SKILL_NAMES} from '../../campaign-state.ts';
import {personnelProfile,personnelCompetencies,personnelMedicalCompetency} from '../../campaign-personnel.ts';
import {effectiveDispatchSetup} from '../../dispatch-campaign-setup.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {createCampaignSectionSwitcher} from './section-switcher.ts';
import {createCampaignQuickKit,type QuickKitFocus} from './quick-kit.ts';
import {projectOperatorCondition,projectCareerTeam} from './team-summary.ts';
import {createPersonnelRecord} from './personnel-record.ts';
import {operatorPortrait} from './team-assignment.ts';

export type TeamInspectorActions={
 handlers:CampaignHandlers;paint:(scope?:HTMLElement)=>void;openRecord:(id:string)=>void;openLoadout:(id:string)=>void;
 sections:Map<string,string>;quickKitFocus?:QuickKitFocus;
};
export function createCareerOperatorInspector(c:CampaignState,p:CampaignOperator,a:TeamInspectorActions){
 const dispatch=c.rules?.template==='dispatch';
 const h=a.handlers,condition=projectOperatorCondition(p,campaignDutyPolicy(c)),team=projectCareerTeam(c),slot=c.squadIds.indexOf(p.id);
 const personal=personnelProfile(p),competencies=personnelCompetencies(p);
 const card=node('article','campaign-person cxr-team-inspector');card.dataset.operatorId=p.id;
 const identity=node('header','cxr-team-identity');
 const copy=node('div','cxr-team-copy');
 copy.append(node('h2','cxr-team-name',p.serviceName??p.callsign),
  node('small','',p.background+' · '+personal.experience),
  node('span','cxr-team-trait',p.trait));
 const status=node('span','cxr-team-status',condition.label);status.dataset.duty=condition.duty;
 copy.append(status,node('small','',slot>=0?'Deployment slot '+(slot+1):dispatch?'Department reserve':'Unit reserve'));
 if(condition.duty==='unavailable'&&condition.deployableDays!==null)copy.append(node('small','','Eligible in '+condition.deployableDays+' day'+(condition.deployableDays===1?'':'s')));
 const studio=button('Edit appearance in Studio',()=>h.openStudio(p.id),'cxr-team-appearance');studio.disabled=team.locked;
 studio.setAttribute('aria-label','Edit '+p.callsign+' appearance in Operator Studio');
 const fullPortrait=operatorPortrait(c,p,true),compactPortrait=operatorPortrait(c,p);
 compactPortrait.classList.add('qe-identity-portrait');identity.append(fullPortrait,compactPortrait,copy);card.append(identity);
 const updateIdentity=(section:string)=>{
  const isLoadout=section==='loadout';card.dataset.inspectorSection=section;
  fullPortrait.hidden=isLoadout;compactPortrait.hidden=!isLoadout;
 };
 updateIdentity(a.sections.get(p.id)==='loadout'?'loadout':'personnel');
 function loadout(){
  const pane=node('div','campaign-inspector-loadout');
  pane.append(createCampaignQuickKit(c,p,{...h,paintAssets:a.paint,focusTarget:a.quickKitFocus}));
  const actions=node('div','campaign-person-actions cxr-team-actions');
  const full=button('Open Studio ›',()=>a.openLoadout(p.id));full.disabled=team.locked;full.setAttribute('aria-label','Open '+p.callsign+' loadout');
  actions.append(full);pane.append(actions);return pane;
 }
 function personnel(){
  const pane=node('div','campaign-inspector-personnel');
  const care=node('section','cxr-team-care');
  care.append(node('h3','','Duty & recovery'));
  if(condition.duty==='fit'&&!condition.recoveryDays){care.replaceChildren(node('p','cec-fit-status','Fit for duty · No active recovery'));}else{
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
  }else if(dispatch&&p.aftercare?.followUpUsed&&p.recoveryDays)care.append(node('p','campaign-note','Follow-up completed; remaining recovery advances with duty days.'));
  if(!dispatch&&p.recoveryDays>0){
   const treat=button('Treat · 1 medical kit · up to 2 days',()=>h.treat(p.id),'campaign-primary');
   treat.setAttribute('aria-label','Treat '+p.callsign);
   treat.disabled=team.locked||c.supplies.medical<1;
   if(treat.disabled)treat.title=team.locked?'Finish the current deployment before treatment':'Buy medical kits in Supply to treat this operator';
   care.append(treat);
  }
  }
  pane.append(care);
  const assignment=node('section','campaign-inspector-section');
  assignment.append(node('h3','','Deployment assignment'));
  if(slot>=0){
   assignment.hidden=true;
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
  pane.append(studio,skills,createPersonnelRecord(c,p,{record:a.openRecord,replay:h.openCampaignReplay,compact:true,paint:a.paint}));return pane;
 }

 const inspector=createCampaignSectionSwitcher('operator-'+p.id,[{id:'personnel',label:'Profile',content:personnel},{id:'loadout',label:'Loadout',content:loadout}],a.sections.get(p.id)==='loadout'?'loadout':'personnel',section=>{a.sections.set(p.id,section);updateIdentity(section);a.paint();});
 card.append(inspector);return card;
}
