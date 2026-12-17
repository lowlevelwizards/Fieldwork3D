import {commandReceiptLabel,commandProgress,commandConfidenceLabel} from '../../career-command-policy.ts';
import {operationsSuccessful,operationsProgressLabel} from '../../operations-content-policy.ts';
import {operationsForce,OPERATIONS_FORCES} from '../../operations-campaign-profile.ts';
import {operationalLinkLabel} from '../../operations-continuity.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {incidentFundingLabel} from '../../dispatch-career-economy.ts';
import {projectOperationsSummary} from './operations-summary.ts';
import {projectAuthorizations} from '../../dispatch-career-authorizations.ts';
import type {CampaignState,Contract} from '../../campaign-state.ts';
import {responseWindowView} from '../../dispatch-response-calendar.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {projectHeadquarters} from './headquarters-summary.ts';
import {createDutyCalendar,createOperationReturn,type HeadquartersDetailActions} from './headquarters-details.ts';
import {campaignNavIcon} from './section-switcher.ts';

export type HeadquartersActions=HeadquartersDetailActions&{
 team:()=>void;recruit:()=>void;supply:()=>void;cases:()=>void;career:()=>void;
 resume:()=>void;recoveryBreak?:()=>void;
 management:()=>HTMLElement;
};
function createHeadquartersLayout(){
 const root=node('section','campaign-section campaign-overview cxr-hq');
 const primary=node('section','cxr-hq-decision');
 primary.setAttribute('aria-label','Current decision');
 const links=node('div','cxr-hq-links');
 const support=node('div','cxr-hq-support');
 function row(label:string,detail:string,run:()=>void,glyph?:string){
  const b=button('',run,'cxr-hq-row');
  if(glyph)b.append(campaignNavIcon(glyph));
  const copy=node('span','cxr-hq-row-copy');copy.append(node('strong','',label));
  if(detail)copy.append(node('small','',detail));
  b.append(copy,node('span','cxr-hq-chevron','›'));return b;
 }
 const action=(label:string,run:()=>void)=>{
  const b=button(label,run,'campaign-primary campaign-overview-primary-action');primary.append(b);
 };
 const heading=(label:string,title:string,detail?:string)=>{
  primary.append(node('div','cxr-hq-kicker',label),node('h2','cxr-hq-title',title));
  if(detail)primary.append(node('p','cxr-hq-description',detail));
 };
 return {root,primary,links,support,row,action,heading};
}
export function createOperationsCommandSummary(c:CampaignState){
 const conventional=operationsForce(c);
 const commandSummary=node('div','campaign-overview-command');
 if(conventional){
  commandSummary.append(node('p','campaign-note',OPERATIONS_FORCES[conventional].label.toUpperCase()+' · '+(c.command?'TIER '+c.command.tier+' · '+commandProgress(c.command,operationsSuccessful(c)).current.label:operationsProgressLabel(c))));
  if(c.command){
   const p=commandProgress(c.command,operationsSuccessful(c)),progress=node('details','campaign-command-progress');
   progress.append(node('summary','','COMMAND · '+commandConfidenceLabel(p.confidence).toUpperCase()+' · '+p.confidence+'/100'));
   if(p.next)progress.append(node('p','campaign-note','NEXT AUTHORIZATION · '+p.next.label),
    node('p','campaign-note','MERIT '+p.merit+'/'+p.next.merit+' · SERVICE '+p.successful+'/'+p.next.successful+' · CONFIDENCE '+p.confidence+'/'+p.next.standing),
    node('p','campaign-note',p.next.deployment+' FIELD / '+p.next.roster+' ROSTER CAPACITY'));
   else progress.append(node('p','campaign-note','All equipment tiers authorized.'));
   if(p.underReview)progress.append(node('p','campaign-note','New authorizations paused. Earn confidence through successful operations; existing capabilities retained.'));
   const latest=c.history.at(-1)?.commandReceipt;
   if(latest)progress.append(node('p','campaign-note',commandReceiptLabel(latest)));
   commandSummary.append(progress);
  }
 }
 return commandSummary.childElementCount?commandSummary:null;
}
export function createOperationsHeadquarters(c:CampaignState,actions:HeadquartersActions){
 const {root,primary,links,support,row,action,heading}=createHeadquartersLayout();
 const operations=projectOperationsSummary(c);
 const accepted=c.contracts.find(k=>k.id===c.activeContractId&&k.status==='accepted');
 const lead=operations.leadCase;
 const readiness=operations.attention.filter(a=>a.destination==='personnel');
 const team=operations.ready+' / '+c.squadIds.length+' deployable';
 const orderDetail=(job:Contract)=>job.region+' · '+incidentFundingLabel(c,job)+' · Due day '+job.deadline;
 root.dataset.decision=accepted?'resume':readiness.length?'prepare':lead?'assignment':'standby';
 if(accepted){
  heading('Committed order',campaignIncidentView(c,accepted).title,accepted.region+' · Return to mission planning');
  action('Continue deployment',actions.resume);
 }else if(readiness.length){
  heading('Team needs attention',team,readiness.map(a=>a.label).join(' · '));
  primary.dataset.state='attention';
  action('Prepare team',actions.team);
  if(lead)links.append(row('Review order · '+campaignIncidentView(c,lead).title,orderDetail(lead),()=>actions.review(lead),'contracts'));
 }else if(lead){
  heading('Next order',campaignIncidentView(c,lead).title,orderDetail(lead));
  if(lead.continuity)primary.append(node('p','cxr-hq-description',operationalLinkLabel(lead.continuity)));
  action('Review order',()=>actions.review(lead));
 }else{
  heading('On standby','No open orders','Prepare the team, check supplies, or advance to the next day.');
  if(actions.standDown)action('Stand down · advance one day',actions.standDown);
  else action('Prepare team',actions.team);
 }
 if(root.dataset.decision!=='prepare')links.append(row('Deployment team · '+team,readiness.map(a=>a.label).join(' · '),actions.team,'personnel'));
 if(!accepted&&operations.cases.length)links.append(row('All orders · '+operations.cases.length,'Browse the order board',actions.cases,'contracts'));
 const reserves=operations.attention.filter(a=>a.destination==='logistics');
 const supply=row(reserves.length?'Supply needs attention':'HQ supplies',c.supplies.ammo+' rounds · '+c.supplies.medical+' medical packs',actions.supply,'logistics');
 if(reserves.length)supply.dataset.state='attention';
 links.append(supply);
 const command=createOperationsCommandSummary(c);
 if(command) support.append(command);
 if(c.history.length&&!accepted){
  const report=c.history.at(-1)!;
  links.append(row('Latest operation · Day '+report.day,report.outcome+' · Grade '+report.grade,()=>actions.record(report.id),'chronicle'));
 }
 support.append(actions.management());
 root.append(primary,links,support);return root;
}
export function createCareerHeadquarters(c:CampaignState,actions:HeadquartersActions){
 const p=projectHeadquarters(c);if(!p)throw Error('Department Career HQ requires a valid career');
 const {root,primary,links,support,row,action,heading}=createHeadquartersLayout();
 root.dataset.decision=p.action;
 const calendar=createDutyCalendar(c,actions,true,p.calendar);
 const openCalendar=()=>{calendar.open=true;};
 const teamText=p.operations.ready+' / '+c.squadIds.length+' deployable';
 const readiness=p.blockers.length||!p.assigned.length?'attention':p.restricted.length?'restricted':'ready';
 const teamCondition=p.blockers.length?p.blockers.length+' unavailable':!p.assigned.length?'No operators assigned':p.restricted.length?p.restricted.length+' on restricted duty':'Ready for assignment';
 const leadText=p.lead?[responseWindowView(p.lead,c.day).label,responseWindowView(p.lead,c.day).window,p.lead.region].join(' · '):'';
 const review=(job:Contract)=>()=>actions.review(job);
 if(p.action==='resume'&&p.accepted){
  heading('Committed assignment',p.leadTitle!,'Return to mission planning');
  action('Continue deployment',actions.resume);
 }else if(p.action==='prepare'){
  heading('Team needs attention',teamText,teamCondition);
  primary.dataset.state='attention';
  // Individual conditions appear here once, with direct access to the operator.
  const unavailable=node('div','cxr-hq-blockers');
  for(const o of p.blockers.slice(0,3))unavailable.append(row(o.name,o.label,()=>actions.personnel(o.id)));
  if(p.blockers.length>3)unavailable.append(node('p','cxr-hq-description','+'+(p.blockers.length-3)+' more unavailable'));
  if(unavailable.childElementCount)primary.append(unavailable);
  const care=p.continuity;
  const returnInfo=care.nextReturn;
  if(returnInfo)primary.append(node('p','cxr-hq-description',returnInfo.name+' deployable in '+returnInfo.days+' day'+(returnInfo.days===1?'':'s')+' without treatment.'));
  action('Prepare team',actions.team);
  const options=node('div','cxr-hq-options');
  const alternatives=[care.canReduceTeam?'A smaller ready team can continue.':'',care.reserves?care.reserves+' ready reserve'+(care.reserves===1?'':'s')+' available.':''].filter(Boolean);
  if(alternatives.length)options.append(node('p','cxr-hq-description',alternatives.join(' ')));
  if(!care.recruitBlock)options.append(button('Recruit · '+(care.recruitCost?care.recruitCost+' CR':'No charge'),actions.recruit,'cxr-hq-text-action'));
  if(care.canRecoveryBreak&&actions.recoveryBreak)options.append(button('Review recovery break',actions.recoveryBreak,'cxr-hq-text-action'));
  if(options.childElementCount)primary.append(options);
  if(p.lead)links.append(row(p.leadTitle!,leadText,review(p.lead),'contracts'));
 }else if(p.action==='assignment'&&p.lead){
  if(p.timing==='immediate'||p.timing==='urgent'||p.lead.deadline<=c.day){heading(p.timing==='immediate'?'Emergency response':'Time-sensitive response',p.leadTitle!,leadText);primary.dataset.state='attention';action('Review assignment',review(p.lead));}else{heading('On duty',p.operations.cases.length+' assignment'+(p.operations.cases.length===1?'':'s')+' available',p.lead.deadline===c.day+1?'A response window closes tomorrow.':undefined);action('Review assignments',actions.cases);}
 }else if(p.action==='calendar'){
  heading('Scheduled responses','On standby',p.calendar.deferred.length+' scheduled for later duty days');
  action('Review duty calendar',openCalendar);
 }else{
  heading('On duty','No open assignments','Review your department or advance the duty calendar.');
  action('Review duty calendar',openCalendar);
 }
 if(p.action!=='prepare'){
  const team=row('Deployment team · '+teamText,teamCondition,actions.team,'personnel');
  team.dataset.state=readiness;links.append(team);
 }
 // Other opportunities are compact, separate from the current decision.
 if(p.operations.cases.length&&p.action!=='resume'&&(p.action!=='assignment'||p.timing==='immediate'||p.timing==='urgent'||(p.lead?.deadline??Infinity)<=c.day))links.append(row('All assignments · '+p.operations.cases.length,'Browse available and scheduled cases',actions.cases,'contracts'));
 if(p.supplyAlerts.length){
  const supply=row('Supply needs attention',p.supplyAlerts.map(x=>x.id==='ammo'?'Low ammunition':'No medical reserve').join(' · '),actions.supply,'logistics');
  supply.dataset.state='attention';links.append(supply);
 }
 if(p.returned&&!p.accepted){
  links.append(createOperationReturn(c,p.returned,p.operations.cases,actions,true));

 }
 const progress=node('section','campaign-cp-progress cxr-hq-progress');
 progress.setAttribute('aria-label','Department career progression');
 const line=node('div','cxr-hq-progress-heading');line.append(node('h2','',p.progress.chapter.label),node('span','',p.progress.successful+' successful operation'+(p.progress.successful===1?'':'s')));if(!c.dispatchAuthorizations)progress.append(line);
 if(c.dispatchAuthorizations){const a=projectAuthorizations(c.dispatchAuthorizations,c.dispatchDepartment!.standing);progress.append(node('strong','','Department development'),node('small','campaign-note',p.progress.chapter.deployment+' deployment slots · '+p.progress.chapter.roster+' base roster slots'));if(a.next){const meter=node('progress','campaign-cp-meter');meter.max=a.cost;meter.value=Math.min(a.credit,a.cost);meter.setAttribute('aria-label','Progress toward '+a.next.label);progress.append(meter,node('small','cxr-hq-next-unlock','NEXT AUTHORIZATION · '+a.next.label+' · '+Math.min(a.credit,a.cost)+'/'+a.cost));if(c.dispatchDepartment!.standing<a.next.standing)progress.append(node('small','campaign-note','Standing '+c.dispatchDepartment!.standing+' / '+a.next.standing+' required'));}else progress.append(node('small','','All capabilities authorized'));}
 else if(p.chapterGoal!==null&&p.chapterSpan!==null){
  const meter=node('progress','campaign-cp-meter');meter.max=p.chapterSpan;meter.value=p.chapterValue;
  meter.setAttribute('aria-label','Progress toward '+p.progress.next!.label);
  progress.append(meter,node('small','',p.progress.successful+' / '+p.chapterGoal+' successes · '+p.progress.next!.label));
 }
 if(!c.dispatchAuthorizations&&p.progress.upcoming){
  const remaining=p.progress.upcoming.successful-p.progress.successful;
  progress.append(node('small','cxr-hq-next-unlock','NEXT UNLOCK · '+p.progress.upcoming.label+' · '+remaining+' success'+(remaining===1?'':'es')+' remaining'));
 }else if(!c.dispatchAuthorizations)progress.append(node('small','','All career milestones authorized'));
 // No duplicated full roadmap, unlock cards or grants on HQ.
 progress.append(row('View career roadmap','',actions.career,'chronicle'));
 support.append(progress,calendar,actions.management());
 root.append(primary,links,support);return root;
}
