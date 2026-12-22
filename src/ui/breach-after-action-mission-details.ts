import {commandRewardChanges} from '../operations-command-rewards.ts';
import {commandCapacity} from '../career-command-policy.ts';
/** After Action V4-5 — structured, authoritative mission summary.
 * Scores and mission outcomes come from debrief(Session), never inferred from
 * partial replay film or prose. Recorded pacing is clearly observational.
 */
import {conductLabel} from '../dispatch-operational-assessment.ts';
import type {debrief,Session} from '../breach-game.ts';
import type {CampaignState} from '../campaign-state.ts';
import type {DispatchIncidentContext} from '../dispatch-incident-context.ts';
import type {CampaignMode} from '../breach-app-mode.ts';
import type {MissionRecorder} from '../breach-replay.ts';
import {summarizeMissionPacing} from '../breach-mission-pacing.ts';
import {timelineTime} from '../breach-after-action-timeline.ts';
type Stats=ReturnType<typeof debrief>;
const make=(tag:string,cls='',text?:string)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;
 if(text!==undefined)el.textContent=text;return el;
};
const field=(label:string,value:string)=>{
 const card=make('div','fw-v5-mission-field');
 card.append(make('dt','',label),make('dd','',value));return card;
};
const metric=(n:number|null,suffix='')=>
 n===null?'—':String(Math.round(n*10)/10)+suffix;
const section=(title:string,items:readonly [string,string][])=>{
 const root=make('section','fw-v5-mission-section');
 root.append(make('h3','',title));
 const grid=make('dl','fw-v5-mission-grid');
 for(const [label,value] of items)grid.append(field(label,value));
 root.append(grid);return root;
};
export function renderStructuredMissionDetails(input:{
 name:string;stats:Stats;recorder:MissionRecorder;
 campaign:CampaignState|null;campaignMode:CampaignMode;
 incident?:DispatchIncidentContext|null;
 operationsLogged:number;phase:Session['phase'];
}):HTMLElement{
 const {name,stats,recorder,campaign,campaignMode,
  incident,operationsLogged,phase}=input;
 const root=make('article','fw-v5-mission-details');
 const disposition=stats.operationOutcome.disposition;
 root.append(make('div','fw-v5-mission-heading',
   (phase==='won'?'MISSION COMPLETE':disposition==='withdrawn'?
     'SQUAD WITHDRAWN':'MISSION FAILED')+
   ' · '+name.toUpperCase()));
 if(incident)root.append(section('DISPATCH INCIDENT',[
  ['ASSIGNMENT',incident.title],
  ['REGION',incident.region],['RISK',String(incident.risk)],
  ['CAMPAIGN DAY',String(incident.day)]
 ]));
 root.append(section('OPERATION ASSESSMENT',[
   ['GRADE',stats.grade],['SCORE',String(stats.score)],
   ['TIME',timelineTime(stats.time)],
   ['OBJECTIVE',stats.objective?'SECURED':'NOT COMPLETED'],
   ['MOBILE OPERATORS',String(stats.survived)+' / '+stats.squad.length],
   ['CASUALTIES',String(stats.casualties)],
   ['CONFIRMED DECEASED',String(stats.deceasedCasualties.length)],
   ...(stats.handoverCompleted?[['HANDED OVER ON SITE',String(stats.handedOverPersonnel)] as [string,string]]:[]),
   ['EXTRACTED',String(stats.operationOutcome.extractedOperatorIds.length)],
   ['EVACUATED CASUALTIES',String(stats.operationOutcome.evacuatedCasualtyIds.length)],
   ['LEFT BEHIND',String(stats.operationOutcome.leftBehindOperatorIds.length)]
 ]));
 const settled=campaignMode==='mission'&&campaign&&!campaign.activeContractId?campaign.history.at(-1):undefined;
 if(settled?.continuationOrder)root.append(section('OPERATION CONTINUITY',[['NEW ORDER',settled.continuationOrder.title],['SOURCE',settled.continuationOrder.link.relation==='evidence'?'Recovered '+settled.continuationOrder.link.receiptKind:'Completed objective']]));
 if(settled?.commandReceipt&&campaign?.command){
  const r=settled.commandReceipt,signed=(n:number)=>(n>0?'+':'')+n;
  root.append(section('COMMAND CONSEQUENCES',[
   ['ASSESSMENT',r.verified?settled.grade+' · '+settled.operationScore+'/100':'Unscored legacy result'],
   ['CONFIDENCE',r.before.confidence+' → '+r.after.confidence+' ('+signed(r.after.confidence-r.before.confidence)+')'],
   ['MERIT',signed(r.after.merit-r.before.merit)+' · '+r.after.merit+' total'],
   ['BASE ALLOCATION',r.allocation+' CR'],
   ['COMPLETION PAYOUT',r.completion+' CR · '+r.payoutPercent+'%'],
   ['RECOVERY SUPPORT',r.recoverySupport+' CR'],
   ['NET PAYOUT',r.net+' CR'],
   ...(r.seriousHarm?[['CONDUCT','Serious documented harm · advancement suspended'] as [string,string]]:[]),
   ...commandRewardChanges(r.before.catalog,r.after.catalog).map(reward=>['NEW AUTHORIZATION',reward.label+' · available to buy or equip'] as [string,string]),
   ...(r.after.tier>r.before.tier?[['COMMAND CAPACITY',commandCapacity(r.after).label+' · '+commandCapacity(r.after).deployment+' field / '+commandCapacity(r.after).roster+' roster'] as [string,string]]:[])
  ]));
 }
 if(settled?.dispatchConduct&&incident?.contractId===settled.contractId){
  const a=settled.dispatchConduct;
  const graded=settled.operationScore!==undefined;
  const signed=(n:number)=>(n>0?'+':'')+n;
  const funding=settled.dispatchFunding;
  root.append(section(graded?'GRADE CONSEQUENCES':'DEPARTMENT CONDUCT REVIEW',[
   ['ASSESSMENT',graded?settled.grade+' · '+settled.operationScore+'/100'+(a.seriousHarm?' · Serious documented harm':''):String(a.score)+'/100 · '+(a.seriousHarm?'Serious documented harm':'Operational review')],
   ['STANDING CHANGE',settled.dispatchCareer?signed(settled.dispatchCareer.standingDelta):'Not recorded'],
   ...(funding?[['BASE ALLOCATION',funding.allocation+' CR'],[graded?'GRADE BONUS':'CONDUCT SUPPORT','+'+funding.conductSupport+' CR'],['OPERATING OVERHEAD','−'+funding.overhead+' CR'],['NET PAYOUT',signed(funding.net)+' CR']] as [string,string][]:[]),
   ...(settled.dispatchAuthorization?[['AUTHORIZATION POINTS',signed(settled.dispatchAuthorization.change)] as [string,string]]:[]),
   ...a.factors.map(f=>[conductLabel(f.id), graded?f.detail:(f.score===null?'Not assessed':String(f.score)+'/100')+' · '+f.detail] as [string,string])
  ]));
 }
 if(stats.interventionCounts){
  const counts=stats.interventionCounts;
  root.append(section('INTERVENTIONS & RECOVERY',[
   ['SUSPECTS DECEASED',String(stats.suspectCloseout.deceased)],
   ['SUSPECTS INCAPACITATED',String(stats.suspectCloseout.incapacitated)],
   ['WEAPONS SECURED',String(counts.weaponsSecured)],
   ['SUSPECTS RESTRAINED',String(counts.suspectsRestrained)],
   ['SUSPECTS EXTRACTED',String(counts.suspectsExtracted)],
   ['PERSONS STABILIZED',String(counts.personsStabilized)],
   ['CASUALTIES EVACUATED',String(counts.casualtiesEvacuated)],
   ['INTELLIGENCE RECOVERED',String(counts.intelligenceRecovered)]
  ]));
 }
 if(stats.personnelCustody&&Object.values(stats.personnelCustody).some(n=>n>0)){
  const custody=stats.personnelCustody;
  root.append(section('PERSONNEL CUSTODY · FINAL STATE',[
   ['SUSPECTS FOLLOWING',String(custody.suspectEscorted)],
   ['FOLLOWING · UNRESTRAINED',String(custody.suspectEscortedUnrestrained)],
   ['SUSPECTS SEARCHED',String(custody.suspectSearched)],
   ['CIVILIANS FOLLOWING · RESTRAINED',String(custody.civilianEscortedRestrained)],
   ['CIVILIANS IN PHYSICAL TRANSPORT',String(custody.civilianTransported)]
  ]));
 }
 if(stats.equipmentUse?.length)root.append(section('EQUIPMENT USE · RECORDED',stats.equipmentUse.map(a=>[a.id.toUpperCase(),a.kind.toUpperCase()+' · '+a.quantity])));
 if(stats.shieldProtection?.length)root.append(section('SHIELD CONDITION · CLOSEOUT',stats.shieldProtection.map(a=>[a.name.toUpperCase(),a.model.toUpperCase()+' · '+a.condition+' CONDITION · '+a.mode.toUpperCase()])));
 if(stats.handoverCompleted)root.append(section('SUSPECT CONDITION AT HANDOVER',[
   ['DECEASED',String(stats.suspectCloseout.deceased)],
   ['SURRENDERED, NOT RESTRAINED',String(stats.suspectCloseout.unsecuredSurrenders)],
   ['CRITICAL',String(stats.suspectCloseout.critical)],
   ['UNRESOLVED THREATS AT HANDOVER',String(stats.handoverUnresolvedThreats??0)],
    ...(stats.handoverCare?.length?[
      ['MEDICAL RESPONSE',String(stats.handoverCare.filter(r=>r.custody!=='civilian'&&(r.outcome==='medical-care'||r.outcome==='emergency-care')).length)],
      ['DIED BEFORE SUPPORT CARE',String(stats.handoverCare.filter(r=>r.custody!=='civilian'&&r.outcome==='died-before-care').length)]
    ] as [string,string][]:[])
 ]));
 if(stats.optionalIntel.total>0)root.append(section('OPTIONAL INTELLIGENCE',[
   ['DISCOVERED',String(stats.optionalIntel.discovered)+' / '+stats.optionalIntel.total],
   ['COLLECTED · FINAL',String(stats.optionalIntel.collected)],
   [stats.handoverCompleted?'RECOVERED BY SUPPORT / TEAM':'PHYSICALLY RECOVERED',String(stats.optionalIntel.recovered)],
   ['CAMPAIGN CREDIT',campaignMode==='mission'?
     String(stats.optionalIntel.recovered)+' RECOVERED EVIDENCE ITEMS':
     'QUICK PLAY · SCORE ONLY']
 ]));
 if(stats.missingPersonRecovery)root.append(section('MISSING OPERATOR RECOVERY',[
   ['CAREER ID',stats.missingPersonRecovery.operatorId],
   ['RECOVERED BY',stats.squad.find(a=>a.id===stats.missingPersonRecovery!.carrierId)?.name??
     stats.missingPersonRecovery.carrierId],
   ['TRANSPORT','PHYSICAL CUSTODY VERIFIED'],
   ['MEDICAL', 'POST-EVACUATION TREATMENT REQUIRED']
 ]));
 if(stats.scoreComponents?.length){
  const breakdown=make('section','fw-v5-mission-section fw-v5-score-breakdown');
  breakdown.append(make('h3','','SCORE EXPLANATION'));
  const ledger=make('dl','fw-v5-score-ledger');
  for(const component of stats.scoreComponents){
   const row=make('div','fw-v5-score-line');
   const capped=component.label==='OUTCOME LIMIT'||component.label==='SCORE FLOOR'||component.label==='SCORE LIMIT';
   row.append(make('dt','',component.label==='SCORE LIMIT'&&component.amount<0?'SCORE CAPPED AT 100':component.label),
     make('dd','',capped?
       String(stats.score-component.amount)+' → '+stats.score:
       (component.amount>0?'+':'')+component.amount));
   ledger.append(row);
  }
  const total=make('div','fw-v5-score-line fw-v5-score-total');
  total.append(make('dt','','FINAL SCORE'),
    make('dd','',String(stats.score)+' · '+stats.grade));
  ledger.append(total);breakdown.append(ledger);
  breakdown.append(make('p','fw-v5-mission-note',
    'Suspect deaths, accuracy, elapsed time and pauses are informational, not bonus objectives. Optional accomplishments are capped at +10 points; no penalty for an undiscovered optional opportunity.'));
  root.append(breakdown);
 }
 if(incident){
  const review=stats.forceReview;
  root.append(section('DISPATCH FORCE & CONTACT REVIEW',[
   ['EVIDENCE',review.status==='civilian-harm-documented'?
     'BLUE-ATTRIBUTED CIVILIAN HARM RECORDED':
     'NO BLUE-ATTRIBUTED CIVILIAN HARM IN RETAINED EVIDENCE'],
   ['CIVILIANS INJURED BY SQUAD',String(review.blueCivilianInjured)],
   ['CIVILIANS INCAPACITATED BY SQUAD',String(review.blueCivilianDown)],
    ['SQUAD ROUNDS NEAR CIVILIANS',String(review.blueCivilianNearMisses??0)],
   ['OTHER-SIDE CIVILIAN INJURIES',String(review.redCivilianInjured)],
   ['OTHER-SIDE CIVILIAN INCAPACITATIONS',String(review.redCivilianDown)],
   ['SUSPECT CHALLENGES',String(review.challenges)],
   ['RECORDED REFUSALS',String(review.refusals)],
   ['RECORDED SURRENDERS',String(review.surrenders)]
  ]));
  // Incident entries are derived from physics and simulation event IDs;
  // no unseen threat geometry, legal conclusion or guessed evidence.
  if(review.harm.length){
   const harm=make('section','fw-v5-mission-section');
   harm.append(make('h3','','DOCUMENTED CIVILIAN IMPACTS'));
   const rows=make('dl','fw-v5-mission-grid');
   for(const hit of review.harm.slice(0,12)){
    const officer=stats.squad.find(o=>o.id===hit.actorId);
    rows.append(field('SHOT '+hit.shotId+' · '+timelineTime(hit.at),
     (hit.sourceSide==='blue'?'SQUAD · '+(officer?.name??hit.actorId):
      'OTHER SIDE · '+hit.actorId)+' / '+hit.victimId+
      ' / '+hit.severity.toUpperCase()));
   }
   harm.append(rows);
   if(review.harm.length>12)harm.append(make('p','fw-v5-mission-note',
    'Showing 12 of '+review.harm.length+' retained impact records.'));
   root.append(harm);
  }
  root.append(make('p','fw-v5-mission-note',
   'Evidence review, not a legal ruling. Civilian-harm deductions above are '+
   'the existing score penalty; no second penalty is applied.'));
  root.append(make('p','fw-v5-mission-note',
   'A lack of recorded civilian harm does not establish that every use of force was justified.'));
 }
 root.append(section('FIRE & TEMPO',[
   ['SHOTS',String(stats.shots)],['HITS',String(stats.hits)],
   ['ACCURACY',stats.shots>0?stats.accuracy+'%':'—'],
   ['PAUSES',String(stats.pauses)]
 ]));
 const pace=summarizeMissionPacing(recorder.events);
 root.append(section('RECORDED MISSION PACING',[
   ['FIRST VISUAL CONTACT',pace.firstContactAt===null?'—':
     timelineTime(pace.firstContactAt)],
   ['FIRST GUNFIRE',pace.firstShotAt===null?'—':
     timelineTime(pace.firstShotAt)],
   ['OBJECTIVE LOCATED / SECURED',pace.objectiveAt===null?'—':
     timelineTime(pace.objectiveAt)],
   ...(pace.objectiveDeliveredAt===null?[]:[['OBJECTIVE DELIVERED',
     timelineTime(pace.objectiveDeliveredAt)] as [string,string]]),
   [pace.closeoutKind==='handover'?'HANDOVER':pace.closeoutKind==='withdrawal'?'WITHDRAWAL':'EXTRACTION COMPLETE',
    pace.closeoutAt===null?'—':timelineTime(pace.closeoutAt)],
   ['CONTACT → OBJECTIVE',metric(pace.contactToObjective,'s')],
   ['OBJECTIVE → CLOSEOUT',metric(pace.objectiveAt===null||pace.closeoutAt===null?
    null:Math.max(0,pace.closeoutAt-pace.objectiveAt),'s')],
   ['GUNFIRE AFTER OBJECTIVE',pace.postObjectiveShotEvents===null?'—':
    pace.postObjectiveShotEvents?'RECORDED':'NONE RECORDED']
 ]));
 // Final observed mission outcome is separate from the force/harm review.
 // SECURED WITHOUT RESTRAINT, physically restrained and actively escorted
 // must not collapse into one generic "safe" count.
 const civilianContact=stats.civilianContact;
 if(Object.values(civilianContact).some(n=>n>0)||stats.civilianExtracted)
  root.append(section('CIVILIAN ENCOUNTERS · CLOSEOUT',[
   ['FRIGHTENED / HIDING',String(civilianContact.frightened)],
   ['SECURED · UNRESTRAINED',String(civilianContact.secured)],
   ['RESTRAINED WITH FLEX CUFFS',String(civilianContact.restrained)],
   ['ESCORTED',String(civilianContact.escorted)],
    ['EXTRACTED',String(stats.civilianExtracted??0)],
    ['CONFIRMED DECEASED',String(stats.civilianDeceased)],
    ['DIED BEFORE SUPPORT CARE',String(stats.handoverCare.filter(r=>r.custody==='civilian'&&r.outcome==='died-before-care').length)]
  ]));
 if(stats.type==='capture')root.append(section('CAPTURE TARGET · MEDICAL OUTCOME',[
   ['VITAL STATUS',stats.captureVitals.replaceAll('-',' ').toUpperCase()],
   ['CAPTURE OUTCOME',stats.captureOutcome.replaceAll('-',' ').toUpperCase()],
   ...(stats.captureDisposition?[['DISPOSITION',stats.captureDisposition.replaceAll('-',' ').toUpperCase()] as [string,string]]:[]),
   ['SECURED AT SCENE',stats.captureSecured?'YES':'NO'],
   ['DEATH RECORDED',stats.captureDeathAt!==null?
     timelineTime(stats.captureDeathAt):'NO CONFIRMED FATALITY']
 ]));
 const rescue=stats.rescueStatus;
 if(rescue!=='none'||(stats.rescueDisposition&&stats.rescueDisposition!=='none'))root.append(section('CIVILIAN RESCUE',[
   ...(stats.rescueDisposition&&stats.rescueDisposition!=='none'?[['DISPOSITION',stats.rescueDisposition.replaceAll('-',' ').toUpperCase()] as [string,string]]:[]),
   [stats.rescueDisposition&&rescue!=='not-extracted'?'CONDITION':'RESULT',rescue==='none'?'UNRECORDED':rescue.replaceAll('-',' ').toUpperCase()]
 ]));
 root.append(section('OPERATOR OUTCOMES',
   stats.squad.map(a=>[a.name.toUpperCase(),
     a.condition==='deceased'?'DECEASED':a.condition==='critical'?'CRITICAL':
     a.condition==='stabilized'?'STABILIZED · STILL INCAPACITATED':
     a.survived?(a.injury>=2?'HEAVILY WOUNDED':
       a.injury>0?'WOUNDED':'ACTIVE'):'INCAPACITATED'])));
 if(campaignMode==='mission'){
   const history=campaign?.history??[];
   const recent=history.at(-1);
   const gains=recent?.gains?.flatMap(person=>{
     const member=campaign?.operators.find(op=>op.id===person.id);
     const text=Object.entries(person.gains).filter(([,v])=>(v??0)>0)
       .map(([skill,v])=>skill.replace(/([A-Z])/g,' $1')+
         ' +'+((v??0)*100).toFixed(1)+'%');
     return text.length?[[
       (member?.callsign??person.id).toUpperCase(),text.join(' · ')
     ] as [string,string]]:[];
   })??[];
   root.append(section('CAMPAIGN CONTINUITY',[
     ['OPERATIONS LOGGED',String(operationsLogged)],
     ...(gains.length?gains:
       [['CAREER DEVELOPMENT','NO RECORDED GAINS'] as [string,string]])
   ]));
 }else root.append(make('p','fw-v5-mission-note',
   'QUICK PLAY · NO CAMPAIGN PROGRESSION'));
 if(!recorder.completeness.complete)root.append(make('p',
   'fw-v5-mission-warning',
   'REPLAY INCOMPLETE · authoritative mission result remains valid; '+
   'missing event evidence is not reconstructed'));
 root.append(make('p','fw-v5-mission-note',
   'Pacing is derived from recorded events; — means no verified timestamp.'));
 return root;
}
