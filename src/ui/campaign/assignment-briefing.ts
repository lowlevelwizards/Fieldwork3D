import {campaignSquadPresent,contractObjectiveIntel,contractThreatIntel,type CampaignState,type Contract} from '../../campaign-state.ts';
import {isDispatchPilot} from '../../dispatch-campaign-eligibility.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {dispatchCaseDossier} from '../../dispatch-case-dossier.ts';
import {graphLocationLabel} from '../../dispatch-campaign-graph.ts';
import {campaignEnvironment,operationEnvironmentLabel} from '../../equipment-operation-environment.ts';
import {campaignEnemyContext} from '../../campaign-rules.ts';
import {campaignDeploymentCapacity,personnelReadiness,canDeployPersonnel,readinessLabel} from '../../campaign-personnel-readiness.ts';
import {recommendedDeploymentStrength,deploymentFlashReservation} from '../../campaign-deployment-readiness.ts';
import {operatorLightFitted} from '../../equipment-weapon-light-operations.ts';
import {nvgMounted} from '../../equipment-night-vision.ts';
import {calendarProjection,responseIsDeferred,responseTiming,responseIsActionable} from '../../dispatch-response-calendar.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {campaignQuickWeaponLabel} from './quick-kit.ts';
import {createCaseIntelligence} from './case-intelligence.ts';
type BriefingActions={prepare:(tab:'personnel'|'logistics',operatorId?:string)=>void;accept:()=>void;recon:()=>void;research?:()=>void;recall?:()=>void;defer?:()=>void;transfer?:()=>void;opened:(dismiss:()=>void,overlay:HTMLElement)=>void;closed:()=>void};

/** Read-only briefing and modal lifecycle. Transactions and navigation are injected by the screen. */
export function openAssignmentBriefing(contract:Contract,campaign:CampaignState,returnLabel:string,a:BriefingActions){
  const view=campaignIncidentView(campaign,contract);
  const dossier=dispatchCaseDossier(campaign,contract);
  const prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const overlay=node('div','campaign-preflight-backdrop');
  const panel=node('section','campaign-preflight fw-sheet');
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  const heading=node('h2','',view.title);
  heading.id='campaign-preflight-title';
  panel.setAttribute('aria-labelledby',heading.id);
  const dispatch=isDispatchPilot(campaign),career=!!campaign.dispatchCareerProfile;
  panel.append(node('div','campaign-eyebrow',dispatch?'DISPATCH / ASSIGNMENT BRIEFING':view.category+' / PREDEPLOYMENT REVIEW'),heading);
  if(dispatch)panel.classList.add('campaign-preflight-compact','campaign-hierarchy-briefing');
  if(career)panel.classList.add('cxr-briefing');

  const info=node('div','campaign-preflight-fields');
  const primaryInfo=node('div','campaign-preflight-primary');
  const add=(label:string,value:string,primary=false)=>{
   const section=node('div','campaign-preflight-field');
   if(dispatch&&primary)section.dataset.briefingRole=label.startsWith('SITUATION')?'situation':label==='OBJECTIVE'?'objective':'intelligence';
   section.append(node('span','',label),node('p','',value));
   (primary?primaryInfo:info).append(section);
  };
  if(dossier){
   add('SITUATION · REPORTED',dossier.lead,true);
   add('OBJECTIVE',dossier.objective,true);
   add('INTELLIGENCE',dossier.intelligence,true);
   // Context is distinct from the reported lead; repeated objective/scale prose is not.
   if(dossier.context&&dossier.context!==dossier.lead)add('CONTEXT',dossier.context);
  }else add('OBJECTIVE',view.description,true);
  const conditions=campaignEnvironment(contract.seed,campaignEnemyContext('mission',campaign),contract.dispatchCase?.careerBand);
  add('CONDITIONS',operationEnvironmentLabel(conditions)+'. Interior lighting may vary.',true);
  const graphLocation=graphLocationLabel(contract);
  if(!dispatch){
   if(graphLocation)add('REPORTED LOCATION',graphLocation);
   add('ASSIGNMENT',contract.kind.replace(/-/g,' ').toUpperCase());
   add('LOCATION',contract.region);
   add('RISK',['','LOW','MODERATE','HIGH'][contract.risk]);
   add('REWARD / DEADLINE',contract.reward+' CR · DAY '+contract.deadline);
  }
  if(contract.recoveryOperatorId){
   const patient=campaign.operators.find(o=>o.id===contract.recoveryOperatorId);
   add('MISSING OPERATOR',
    (patient?.callsign??'UNKNOWN')+
    ' · MUST DRAG OR CARRY TO EXTRACTION · MEDICAL FATE UNCONFIRMED');
  }
  add('OBJECTIVE WHEREABOUTS',({
   unknown:'Unknown · team must search the building',
   approximate:'Approximate section · several possible rooms',
   confirmed:'Confirmed objective room · exact marker authorized'
  } as const)[contractObjectiveIntel(contract)]);
  add('THREAT REPORT',({low:'Unconfirmed affiliation',medium:'Possible affiliation',high:'Affiliation, experience and issued equipment assessment'} as const)[contractThreatIntel(contract)]);
  if(!dossier)add('INTELLIGENCE',{
   unknown:'Site layout and threats are unknown until discovered',
   scouted:'Exterior intelligence available; interior remains uncertain',
   'floor-plan':'Floor plan known; hostile positions remain unknown'
  }[contract.intel]);
  if(dossier){
   if(contract.followUpOf){
    add('RELATED RESPONSE HISTORY',dossier.related.length?
     dossier.related.map(row=>row.title+' · '+
      (row.outcome==='unknown'?'RECORD UNAVAILABLE':
       row.outcome==='unrecorded'?'OUTCOME UNRECORDED':
       row.outcome.toUpperCase()+(row.grade?' · '+row.grade:'')))
      .join(' / '):'Earlier link unavailable');
   }
   // The primary intelligence already describes the reporting limits.
  }
  const caseFacts=node('div','campaign-preflight-keyfacts');
  for(const [label,value] of [
   ['AREA',dispatch?(graphLocation?.split(' · ')[0]??contract.region):contract.region],
   ['RISK',['','LOW','MODERATE','HIGH'][contract.risk]],
   ['REWARD',contract.reward+' CR'],
   ['DEADLINE','DAY '+contract.deadline]
  ] as const){
   const fact=node('div','campaign-preflight-keyfact');
   if(dispatch){fact.dataset.fact=label.toLowerCase();
    if(label==='RISK')fact.dataset.level=String(contract.risk);
    if(label==='DEADLINE'&&contract.deadline-campaign.day<=1)fact.dataset.urgent='true';}
   fact.append(node('small','',label),node('strong','',value));
   caseFacts.append(fact);
  }
  if(dispatch){
   if(contract.dispatchCase)panel.append(node('p','campaign-briefing-site',contract.dispatchCase.archetype.replace(/-/g,' ')+' · '+({small:'Compact site',standard:'Standard site',expanded:'Large site'} as const)[contract.scale]));
   panel.append(caseFacts,primaryInfo);
  }else panel.append(primaryInfo,caseFacts);
  const extra=node('details','campaign-preflight-extra');
  extra.append(node('summary','',dispatch?'ADDITIONAL INTELLIGENCE':'CASE INTELLIGENCE & TERMS'),info);
  panel.append(extra);
  if(dispatch)extra.classList.add('campaign-inline-briefing-intel');
  if(career){
   extra.append(createCaseIntelligence(campaign,contract,{recon:()=>{dismiss();a.recon();},research:a.research?()=>{dismiss();a.research?.();}:undefined}));
  }
  const roster=node('div','campaign-preflight-roster');
  roster.append(node('h3','',dispatch?'RESPONSE TEAM · '+campaign.squadIds.length+'/'+campaignDeploymentCapacity(campaign):'ASSIGNED OPERATORS'));
  const assigned=campaign.squadIds.map(id=>campaign.operators.find(o=>o.id===id))
   .filter((o):o is NonNullable<typeof o>=>!!o);
  for(const member of assigned){
   const person=button('',()=>fix('personnel',member.id),'campaign-preflight-member');
   person.setAttribute('aria-label','Prepare '+member.callsign);
   person.dataset.readiness=member.status==='lost'||member.status==='retired'?'unavailable':personnelReadiness(member,dispatch)==='restricted'?'restricted':member.recoveryDays>0?'recovering':'ready';
   if(dispatch){const avatar=node('div','campaign-preflight-avatar',member.callsign.slice(0,2));avatar.dataset.campaignPortrait=member.id;person.append(avatar);}
   person.append(node('strong','',member.callsign),node('span','',
    campaignQuickWeaponLabel(campaign,member)+' · '+(member.status==='lost'?
     (member.confirmedDeathOperationId?'DECEASED':'MISSING · FATE UNCONFIRMED'):member.status==='retired'?
     'RETIRED':readinessLabel(member,dispatch))));

   roster.append(person);
  }
  if(!assigned.length)roster.append(node('p','campaign-note','NO SQUAD ASSIGNED'));
  if(conditions.mode!=='day'||conditions.power!=='supplied'){
   const ready=assigned.filter(a=>canDeployPersonnel(a,dispatch));
   const lamps=ready.filter(a=>operatorLightFitted({health:1,weaponLightOn:false,weaponConfiguration:a.weaponConfiguration,equipment:a.loadout})).length;
   const optics=ready.filter(a=>nvgMounted({equipment:a.loadout,wardrobe:a.wardrobe})).length;
   const summary=node('p','campaign-note','ILLUMINATION READY · '+lamps+'/'+ready.length+' lights · '+optics+'/'+ready.length+' mounted NVGs');
   roster.append(summary);
  }
  panel.append(roster);
  if(dispatch&&!campaign.activeContractId&&!career)panel.append(button('ADJUST TEAM · '+campaign.squadIds.length+'/'+campaignDeploymentCapacity(campaign),()=>fix('personnel'),'campaign-preflight-adjust-team'));
  if(dispatch)panel.append(node('p','campaign-note campaign-preflight-commit-note',
   'Accept to open on-site planning. Execution starts only when you press GO.'));
  const fix=(tab:'personnel'|'logistics',operatorId?:string)=>{dismiss();a.prepare(tab,operatorId);};
  if(dispatch){
   const prep=node('div','campaign-preflight-fix-actions');
   if(career)prep.append(button('Prepare team',()=>fix('personnel')),button('Review supplies · '+campaign.supplies.ammo+' rds / '+campaign.supplies.medical+' med',()=>fix('logistics')));
   else if(campaign.supplies.ammo>=60&&campaign.supplies.medical>0)
    prep.append(button('SUPPLY · '+campaign.supplies.ammo+' RDS / '+campaign.supplies.medical+' MED',()=>fix('logistics')));
   if(prep.childElementCount)panel.append(prep);
  }
  const cautions:string[]=[];
  if(dispatch){
   if(responseIsDeferred(contract,campaign.day))cautions.push('Scheduled for day '+contract.deferredUntil+'. Recall before deploying today.');
   if(responseTiming(contract)==='immediate')cautions.push('Emergency response · must be accepted today or transferred. Missing the window reduces department standing.');
   else if(contract.deadline===campaign.day)cautions.push('Final response day · another operation or a calendar advance closes this window.');
   if(contract.rescheduled)cautions.push('Reopened follow-up · previously recovered evidence remains valid; no new field outcome is presumed.');
   const competing=calendarProjection(campaign).expiring.filter(k=>k.id!==contract.id);
   if(competing.length)cautions.push('Completing this operation advances the day. '+competing.length+' other response window(s) will close'+(competing.some(k=>responseTiming(k)!=='planned')?' · department standing may decrease.':'.'));
   const recommended=recommendedDeploymentStrength(contract);
   roster.insertBefore(node('p','campaign-note','RECOMMENDED · '+recommended+' OPERATORS · '+assigned.length+' ASSIGNED'),roster.children[1]??null);
   if(assigned.length<recommended)cautions.push('Below recommended team strength ('+recommended+'). Deployment is your choice.');
   const flash=deploymentFlashReservation(campaign);
   if(flash.shortfall)cautions.push('Requested flashbangs exceed current HQ stock by '+flash.shortfall+'. Actual issue is capped by available stock at deployment.');
  }
  if(!dispatch&&assigned.length<4)cautions.push('Only '+assigned.length+' of 4 squad slots filled');
  const restricted=assigned.filter(p=>personnelReadiness(p,dispatch)==='restricted');
  if(restricted.length)cautions.push(restricted.map(p=>p.callsign).join(', ')+' · restricted duty. Temporary limitations reduce field capability; lasting limitations affect handling.');
  if(assigned.some(p=>!canDeployPersonnel(p,dispatch)))cautions.push('Assigned operator unavailable for field duty');
  if(!campaignSquadPresent(campaign))cautions.push(
   dispatch?'Assigned operators must be fit or cleared for restricted duty. Replace or remove unavailable personnel.':'Four ready operators required. Replace missing, retired or recovering personnel.');
  if(campaign.supplies.ammo<60)cautions.push('Low ammunition stock for future resupply');
  if(campaign.supplies.medical===0)cautions.push('No spare medical kits in stock');
  if(cautions.length){
   const warnings=node('div','campaign-preflight-warning');
   warnings.append(node('strong','','READINESS ADVISORIES'));
   for(const warning of cautions)warnings.append(node('p','',warning));
   const repairActions=node('div','campaign-preflight-fix-actions');
   const needsSquad=!campaignSquadPresent(campaign)||
     assigned.some(p=>personnelReadiness(p,dispatch)!=='fit');
   const needsSupply=campaign.supplies.ammo<60||campaign.supplies.medical===0;
   if(!career&&needsSquad)repairActions.append(button('REVIEW SQUAD',()=>fix('personnel')));
   if(!career&&needsSupply)repairActions.append(button('CHECK LOGISTICS',()=>fix('logistics')));
   warnings.append(repairActions);
   // A warning must be seen before the full squad roster on a phone; retain
   // the existing squad details immediately afterwards for an informed choice.
   panel.insertBefore(warnings,roster);
  }
  const actions=node('div','campaign-preflight-actions');
  const cancel=button(returnLabel,()=>dismiss());
  const deploy=button(career?'ACCEPT ASSIGNMENT':'ACCEPT & DEPLOY',()=>{
   dismiss();
   a.accept();
  },'campaign-primary');
  deploy.disabled=!!campaign.activeContractId||!campaignSquadPresent(campaign)||!responseIsActionable(contract,campaign.day);
  if(deploy.disabled)deploy.title=responseIsDeferred(contract,campaign.day)?'Recall this scheduled response before deploying today':dispatch?'Assign deployable operators; remove or replace unavailable members':'Assign four ready operators; missing, retired, and recovering personnel cannot deploy';
  let dismissed=false;
  const dismiss=()=>{
   if(dismissed)return;dismissed=true;
   overlay.remove();
   a.closed();
   if(prior?.isConnected)prior.focus({preventScroll:true});
  };
  overlay.addEventListener('click',e=>{
   if(e.target===overlay)dismiss();
  });
  overlay.addEventListener('keydown',e=>{
   if(e.target instanceof HTMLElement&&e.target.closest('dialog[open]'))return;
   if(e.key==='Escape'){e.preventDefault();dismiss();return;}
   if(e.key!=='Tab')return;
   // The sheet may include case intelligence and squad/supply repair actions.
   // Trap the actual visible controls, not just Cancel and Deploy, so keyboard
   // navigation cannot escape a modal with extra interactive content.
   const focusable=Array.from(panel.querySelectorAll<HTMLElement>(
    'button:not(:disabled),summary,a[href],select:not(:disabled),[tabindex]:not([tabindex="-1"])'
   )).filter(el=>el.getClientRects().length>0);
   const first=focusable[0],last=focusable[focusable.length-1];
   if(!first||!last)return;
   const active=document.activeElement;
   if(e.shiftKey&&(active===first||!panel.contains(active))){
    e.preventDefault();last.focus({preventScroll:true});
   }else if(!e.shiftKey&&(active===last||!panel.contains(active))){
    e.preventDefault();first.focus({preventScroll:true});
   }
  });
  actions.append(cancel,deploy);
  if(dispatch&&!campaign.activeContractId&&contract.status==='available'){
   const schedule=node('details','campaign-response-actions');schedule.append(node('summary','','RESPONSE OPTIONS'));
   const controls=node('div','campaign-preflight-fix-actions');
   if(responseIsDeferred(contract,campaign.day)&&a.recall)controls.append(button('RECALL FOR TODAY',()=>{dismiss();a.recall?.();}));
   else if(a.defer&&responseTiming(contract)!=='immediate'&&contract.deadline>campaign.day)controls.append(button('DEFER TO TOMORROW',()=>{dismiss();a.defer?.();}));
   if(a.transfer&&!contract.recoveryOperatorId)controls.append(button('TRANSFER TO ANOTHER UNIT',()=>{dismiss();a.transfer?.();}));
   if(controls.childElementCount){schedule.append(controls,node('p','campaign-note','Deferring never extends the deadline. Transfer closes your assignment without reward or a field outcome.'));panel.append(schedule);}
  }
  if(dispatch){
   const header=node('header','campaign-preflight-header');
   header.append(panel.firstElementChild!,heading);
   const body=node('div','campaign-preflight-body');
   while(panel.firstChild)body.append(panel.firstChild);
   if(career){
    // Same briefing fields and handlers, ordered by decision rather than legacy append order.
    const prep=body.querySelector('.campaign-preflight-fix-actions:not(.campaign-preflight-warning *)');
    if(prep)body.insertBefore(prep,roster.nextSibling);
    body.append(extra);
   }
   panel.append(header,body,actions);
   overlay.classList.add('campaign-preflight-fullscreen');
  }else panel.append(actions);
  overlay.append(panel);
  document.body.append(overlay);
  a.opened(dismiss,overlay);
  cancel.focus({preventScroll:true});
}
