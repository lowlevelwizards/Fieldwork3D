import {liveAudioCuesForEvent} from '../src/breach-audio-event-cues.ts';
/** UT8.0 offline operation journeys. Controlled fixtures and generated route
 * probes are separate strata. Neither is a human playtest or browser journey.
 * No live gameplay instrumentation, hidden-state disclosure or new authority. */
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {newSession,team,enemies,planMove,toggling,stepSession,debrief,completeSceneHandover,planCivilianInteraction,planSuspectRestraint,planSuspectEscort,planInformationMarker} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {generateSite} from '../src/breach-site.ts';
import {deployedTeam,requestSceneHandover,requestWithdrawal} from '../src/breach-operation-outcomes.ts';
import {executionStatus} from '../src/breach-execution-state.ts';
import {initialRoster,applyRosterIdentity,recordRosterMission} from '../src/breach-roster.ts';
import {newCampaign,acceptContract,resolveOperation,readCampaign,tacticalSlotOperator} from '../src/campaign-state.ts';
import {createCampaignRules,CAMPAIGN_TEMPLATE_IDS} from '../src/campaign-rules.ts';
import {setEquipmentChoice,setShieldIssue} from '../src/equipment-loadouts.ts';
import {FIELD_ITEM_IDS,fieldQuantity,initialFieldInventory} from '../src/equipment-field-inventory.ts';
import {carriedEquipmentSummary} from '../src/equipment-carried-burden.ts';
import {equipmentUseReceipts} from '../src/equipment-use-receipts.ts';
import {applyDeploymentInventory,limitDeployedFlashIssue} from '../src/equipment-deployment-snapshot.ts';
import {allocateFlashSupply} from '../src/equipment-supply.ts';
import {captureMissionFieldInventory} from '../src/equipment-mission-field-reconciliation.ts';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {lightingFixtures} from './verification/ut8-lighting-fixtures.mjs';
import {utilityFixtures,pairedUtilityFixtures} from './verification/ut8-utility-fixtures.mjs';
import {compareLoadoutProbes} from './verification/ut8-loadout-comparisons.mjs';
import {featureCensus} from './verification/ut8-feature-census.mjs';
import {actorWitness,newEvidence,TICK} from './verification/ut8-audit-evidence.mjs';
const pt=(x,y)=>({x,y});
const terminal=s=>s.phase==='won'||s.phase==='lost';
const field=a=>a.equipment?Object.fromEntries(FIELD_ITEM_IDS.map(id=>[id,fieldQuantity(a.equipment.fieldInventory??initialFieldInventory(a.equipment),id)])):null;
const equipment=a=>({id:a.id,field:field(a),medical:a.medicalSupplies?{...a.medicalSupplies}:null,
 mobility:a.loadMovementScale,burden:a.equipment?carriedEquipmentSummary(a.equipment,a.weaponConfiguration,{
 magazine:a.magazine,reserve:a.reserve,insertedMagazineId:a.insertedMagazineId,spareMagazines:a.spareMagazines??[],
 medicalSupplies:a.medicalSupplies,primaryGrounded:a.groundedPrimaryId!=null,shieldGrounded:a.shieldState?.mode==='grounded'}):null});
export function runner(s){
 const evidence=newEvidence(),recorder=new MissionRecorder();
 const issued=deployedTeam(s).map(equipment);
 let ticks=0;
 evidence.stage(s.seconds,s.mission,s.phase);
 recorder.capture(s,true);
 const attempt=(label,actor,fn)=>{const accepted=fn();evidence.attempt(label,actor,accepted,s.seconds,s.mission);return accepted;};
 const move=(a,p,label='move')=>attempt(label,a.id,()=>planMove(s,a.id,p));
 const go=()=>{if(s.phase==='planning'){toggling(s);evidence.attempt('GO','squad',s.phase==='running',s.seconds,s.mission);evidence.stage(s.seconds,s.mission,s.phase);}};
 const pause=()=>{if(s.phase==='running'){toggling(s);evidence.attempt('PAUSE','squad',s.phase==='planning',s.seconds,s.mission);evidence.stage(s.seconds,s.mission,s.phase);}};
 const run=(maxTicks,stop=()=>false)=>{
  go();
  for(let i=0;i<maxTicks&&s.phase==='running'&&!stop();i++){
   const before=deployedTeam(s).map(actorWitness);
   const statuses=team(s).map(a=>executionStatus(a,{phase:s.phase,doors:s.doors,peers:team(s)}));
   const start=performance.now();stepSession(s,TICK);ticks++;const ms=performance.now()-start;
   evidence.sample({before,after:deployedTeam(s).map(actorWitness),statuses,ms,at:s.seconds,mission:s.mission,phase:s.phase});
   recorder.capture(s);
  }
 };
 const finish=()=>{
  recorder.capture(s,true);
  const own=deployedTeam(s),stats=terminal(s)?debrief(s):null;
  evidence.stage(s.seconds,s.mission,s.phase);
  const outcome=stats?.operationOutcome;
  const accountability=outcome?{extracted:outcome.extractedOperatorIds,evacuated:outcome.evacuatedCasualtyIds,leftBehind:outcome.leftBehindOperatorIds,livingLeftBehind:own.filter(a=>a.health>0&&outcome.leftBehindOperatorIds.includes(a.id)).map(a=>a.id),handedOver:stats.handoverCompleted?own.filter(a=>a.deathAt==null).map(a=>a.id):[],deceased:own.filter(a=>a.deathAt!=null).map(a=>a.id)}:null;
  return {...evidence.finish(),phase:s.phase,mission:s.mission,terminal:terminal(s),
   accountability,pending:own.map(a=>({id:a.id,orders:a.plan.map(n=>({id:n.id,kind:n.kind})),health:a.health})),
   issued,remaining:own.map(equipment),receipts:equipmentUseReceipts(s.battleEvents,new Set(own.map(a=>a.id))),
   replay:{frames:recorder.frames.length,events:recorder.events.length},
   audioEvidence:{scope:'retained semantic event buffer; cue mapping only, not playback or audibility',events:s.semanticAudioEvents.map(e=>({id:e.id,text:e.text,cues:liveAudioCuesForEvent(e.text).map(c=>c.id)}))},
   missionResult:stats?{outcome:stats.operationOutcome,grade:stats.grade,casualties:stats.casualties,
    civilianInjured:stats.civilianInjured,civilianDown:stats.civilianDown,interventions:stats.interventionCounts,
    handover:stats.handoverCompleted}:null};
 };
 return {move,attempt,go,pause,run,finish,get ticks(){return ticks;}};
}
// Explicit empty fixture. Does not pretend to reproduce contested operations.
const quietSite=(withdraw=false)=>({seed:8101,name:'UT8 clear journey fixture',layout:'corridor',
 rooms:[{id:'r',x:80,y:100,w:460,h:250,kind:'room',purpose:'floor',tone:1}],
 roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[],
 spawn:[pt(300,200),pt(300,235),pt(300,270),pt(300,305)],
 entrance:pt(290,200),objective:withdraw?pt(100,200):pt(330,200),extract:pt(530,200),
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
function quietSession(withdraw=false){
 const s=newSession(0,8101,'full-view','small','clear',quietSite(withdraw),{enableCivilians:false});
 return s;
}
export function controlledJourney(mode='quick',withdraw=false){
 const roster=initialRoster(),s=quietSession(withdraw);
 let campaign=null,contract=null;
 try{
  if(mode!=='quick'){
   campaign=newCampaign(8101,createCampaignRules(mode));contract=campaign.contracts.find(c=>c.status==='available')??campaign.contracts[0];
   if(contract)campaign=acceptContract(campaign,contract.id);
  }
  // Use the actual deployment inventory authority, not invented stock.
  // The browser's complete campaign orchestration remains a separate gate.
  if(campaign){
   for(const op of team(s)){
    const member=tacticalSlotOperator(campaign,op.id);
    if(member)applyDeploymentInventory(op,member);
   }
   const squad=team(s),requested=squad.map(a=>a.flashCharges);
   const issued=allocateFlashSupply(requested,campaign.supplies.flash,requested.reduce((n,q)=>n+q,0));
   squad.forEach((a,i)=>limitDeployedFlashIssue(a,issued[i]));
   s.flashRemaining=issued.reduce((n,q)=>n+q,0);
  }else applyRosterIdentity(s,roster);
  s.manualCloseout=mode==='dispatch';
  for(const a of team(s))a.firePolicy='hold';
  const a=team(s)[0],r=runner(s);
  if(withdraw){
   // A withdrawal after GO is an explicit request; no forced terminal state.
   r.run(1);r.pause();
   r.attempt('withdraw','squad',()=>requestWithdrawal(s));
   for(const [i,op] of team(s).entries())r.move(op,[pt(505,185),pt(505,215),pt(535,185),pt(535,215)][i],'withdraw-exit');
   r.run(1800);
  }else{
   r.move(a,pt(330,200),'objective');
   r.run(600,()=>s.mission==='extract');
   if(s.mission==='extract'&&!terminal(s)){
    r.pause();
    if(s.manualCloseout){
     r.attempt('handover-request','squad',()=>requestSceneHandover(s));
     r.attempt('handover-confirm','squad',()=>completeSceneHandover(s,true));
    }else{
     r.move(a,s.scenario.extract,'exit');r.run(1800);
    }
   }
  }
  const report=r.finish();
  let continuation=null;
  if(terminal(s)){
   if(mode==='quick'){
    const next=recordRosterMission(s,roster);
    continuation={kind:'roster',members:next.members.length};
   }else if(campaign?.activeContractId&&contract){
    const stats=debrief(s);
    // Actual deployed inventory keyed by career identity. This is a domain
    // adapter probe, not an assertion of complete UI report parity.
    const pairs=deployedTeam(s).flatMap(a=>{const m=tacticalSlotOperator(campaign,a.id);return m?[[a,m.id]]:[];});
    const career=id=>pairs.find(([a])=>a.id===id)?.[1]??id;
    const next=resolveOperation(campaign,{id:'ut8-'+mode,contractId:campaign.activeContractId,
     day:campaign.day,outcome:s.phase==='won'?'success':'failure',grade:stats.grade,elapsed:stats.time,
     participatingIds:pairs.map(([,id])=>id),casualties:pairs.filter(([a])=>a.health<=0).map(([,id])=>id),
     objective:stats.objective,events:[],disposition:stats.operationOutcome.disposition,
     extractedIds:stats.operationOutcome.extractedOperatorIds.map(career),
     leftBehindIds:stats.operationOutcome.leftBehindOperatorIds.map(career),
     ...(s.handoverCompleted?{handedOverIds:pairs.filter(([a])=>a.deathAt==null).map(([,id])=>id)}:{}),
     fieldRemaining:Object.fromEntries(pairs.flatMap(([a,id])=>{const remaining=captureMissionFieldInventory(a.equipment);return remaining?[[id,remaining]]:[];})),
     medicalRemaining:Object.fromEntries(pairs.map(([a,id])=>[id,{...a.medicalSupplies}])),
     flashUsed:report.receipts.filter(x=>x.id==='flashbang'&&x.kind==='spent').reduce((n,x)=>n+x.quantity,0)});
    continuation={kind:'campaign-domain-probe',template:mode,contractAccepted:true,activeBefore:campaign.activeContractId,
     activeAfter:next.activeContractId??null,dayBefore:campaign.day,dayAfter:next.day,
     saveReadable:!!readCampaign(JSON.stringify(next)),fundsBefore:campaign.funds,fundsAfter:next.funds,
     careerDisposition:pairs.map(([a,id])=>{const op=next.operators.find(o=>o.id===id);return {slot:a.id,id,status:op?.status??null,missing:!!op?.missingSinceOperationId,confirmedDeath:!!op?.confirmedDeathOperationId};})};
   }
  }
  return {stratum:'controlled-empty',mode,withdraw,seed:8101,report,continuation,
   limitations:['Empty authored fixture; no hostile or personnel contribution measured.','Campaign probe uses career-mapped deployment inventory and domain settlement, not the complete production UI adapter.']};
 }finally{activateSite(null);}
}
export function personnelProbe(){
 const s=newSession(0,8101,'full-view','small','hold',quietSite(true),{enableCivilians:true});
 try{
  applyRosterIdentity(s,initialRoster());
  for(const a of team(s))a.firePolicy='hold';
  const a=team(s)[0];
  const c=createCivilian({id:'civ:ut8',role:'visitor',persona:'steady',activity:'idle',
   position:pt(315,200),heading:0,roomId:'r',appearanceSeed:5});
  c.state='compliant';s.civilians=[c];
  const r=runner(s);
  r.attempt('restrain-civilian',a.id,()=>planCivilianInteraction(s,a.id,c.id,'restrain'));
  r.run(180,()=>c.restrained||a.plan.length===0);
  r.pause();
  r.attempt('follow-civilian',a.id,()=>planCivilianInteraction(s,a.id,c.id,'follow'));
  r.run(180,()=>a.plan.length===0);
  return {stratum:'controlled-personnel',seed:8101,report:r.finish(),
   observed:{restrained:!!c.restrained,following:c.following??null,
    events:s.battleEvents.filter(e=>e.meta?.targetId===c.id).map(e=>({kind:e.kind,action:e.meta?.action,t:e.t}))},
   limitations:['Authored compliant civilian fixture; no live discovery or contested encounter.']};
 }finally{activateSite(null);}
}
// Controlled mission journeys have authored initial conditions, but all
// action, objective and extraction transitions must be earned through GO.
export function objectiveJourney(kind){
 const site=quietSite(false);
 if(kind==='capture')site.enemies=[pt(315,200)];
 if(kind==='hold')site.objective=pt(420,200);
 const s=newSession(0,8101,'full-view','small',kind,site,{enableCivilians:kind==='rescue'});
 try{
  applyRosterIdentity(s,initialRoster());
  for(const a of team(s))a.firePolicy='hold';
  const a=team(s)[0];
  let subject=null,firstExitWitness=null;
  if(kind==='rescue'){
   subject=createCivilian({id:'civ:ut8:rescue',role:'visitor',persona:'steady',activity:'idle',
    position:pt(315,200),heading:0,roomId:'r',appearanceSeed:8,isRescueTarget:true});
   subject.state='routine';s.civilians=[subject];s.rescue={p:{...subject.p},following:null,trail:[]};
  }
  if(kind==='capture'){
   subject=enemies(s).find(x=>x.id===s.captureTarget)??enemies(s)[0];
   if(!subject)throw Error('capture fixture missing subject');
   subject.surrendered=true;subject.restrained=false;subject.nav=[];
   s.captureTarget=subject.id;
  }
  const r=runner(s);
  if(kind==='hold')r.move(a,site.objective,'hold-position');
  if(kind==='rescue')r.attempt('secure-rescue',a.id,()=>planCivilianInteraction(s,a.id,subject.id,'secure'));
  if(kind==='capture')r.attempt('restrain-capture',a.id,()=>planSuspectRestraint(s,a.id,subject.id));
  r.run(1200,()=>s.mission==='extract');
  if(s.mission==='extract'&&!terminal(s)){
   r.pause();
   if(kind==='rescue')r.attempt('escort-rescue',a.id,()=>planCivilianInteraction(s,a.id,subject.id,'follow'));
   if(kind==='capture')r.attempt('escort-capture',a.id,()=>planSuspectEscort(s,a.id,subject.id,'escort'));
   r.move(a,s.scenario.extract,'exit');
   r.run(900);
   const exitWitness=()=>({phase:s.phase,leader:{...a.p},subject:subject?{...subject.p}:null,
    leaderDistance:Math.hypot(a.p.x-s.scenario.extract.x,a.p.y-s.scenario.extract.y),
    subjectDistance:subject?Math.hypot(subject.p.x-s.scenario.extract.x,subject.p.y-s.scenario.extract.y):null});
   firstExitWitness=exitWitness();
   // A follower may settle just outside the exit zone after its leader
   // reaches the center. Exercise one explicit corrective movement inside
   // the fixture's exit area, never snap the follower or alter the gate.
   if(kind==='capture'&&!terminal(s)&&a.health>0&&subject?.escortLeaderId===a.id&&!a.plan.length){
    r.pause();r.move(a,pt(s.scenario.extract.x+24,s.scenario.extract.y),'escort-exit-adjustment');
    r.run(900);
   }else if(!terminal(s))r.run(900);
  }
  return {stratum:'controlled-objective',kind,seed:8101,report:r.finish(),
   observed:{subject:subject?.id??null,restrained:subject?.restrained??null,following:subject?.following??subject?.escortLeaderId??null,
    holdTime:s.holdTime,firstExitWitness,finalLeader:{...a.p},finalSubject:subject?{...subject.p}:null,exit:{...s.scenario.extract},events:s.battleEvents.filter(e=>e.meta?.action).map(e=>({action:e.meta.action,t:e.t,targetId:e.meta.targetId}))},
   limitations:['Authored compliant/surrendered initial subjects; no contested discovery or surrender outcome.']};
 }finally{activateSite(null);}
}
export function markerProbe(){
 const s=newSession(0,8101,'full-view','small','hold',quietSite(true),{enableCivilians:false});
 try{
  let roster=initialRoster();
  roster={...roster,members:roster.members.map((op,i)=>i?op:{...op,loadout:{...op.loadout,fieldInventory:{version:1,stacks:[{itemId:'chem-light',quantity:1,location:'rig'}]}}})};
  applyRosterIdentity(s,roster);
  const a=team(s)[0],r=runner(s);
  const initial=field(a)['chem-light'];
  r.attempt('mark-location',a.id,()=>planInformationMarker(s,a.id));
  r.run(240,()=>a.plan.length===0);
  r.pause();
  const remaining=field(a)['chem-light'];
  r.attempt('depleted-marker',a.id,()=>planInformationMarker(s,a.id));
  return {stratum:'controlled-utility',kind:'chem-light',seed:8101,report:r.finish(),
   observed:{initial,remaining,markers:s.intel.information?.markers?.length??0},limitations:['One controlled opportunity; no evidence of comparative player benefit.']};
 }finally{activateSite(null);}
}
export const MATRIX=[
 {seed:11,mission:'clear',archetype:'house'},
 {seed:12,mission:'intel',archetype:'retail'},
 {seed:13,mission:'rescue',archetype:'clinic'},
 {seed:14,mission:'hold',archetype:'motel'},
 {seed:15,mission:'capture',archetype:'garage'}
];
export function generatedProbe(spec,profile='standard'){
 const site=generateSite(spec.seed,'small',undefined,{mission:spec.mission,enableCivilians:true},{archetype:spec.archetype});
 const s=newSession(0,spec.seed,'full-view','small',spec.mission,site,{enableCivilians:true});
 try{
  let roster=initialRoster();
  roster={...roster,members:roster.members.map((op,i)=>{
   if(i)return op;
   let kit=op.loadout;
   if(profile==='light'){kit=setEquipmentChoice(kit,'armor','armor-none');kit=setEquipmentChoice(kit,'backpack','backpack-none');}
   if(profile==='loaded')kit=setEquipmentChoice(kit,'armor','armor-carrier');
   if(profile==='shield')kit=setShieldIssue(setEquipmentChoice(kit,'armor','armor-carrier'),'heavy');
   return {...op,loadout:kit};
  })};
  applyRosterIdentity(s,roster);
  const a=team(s)[0],r=runner(s);
  // Offline full-view waypoint probe. React to actual mission stage changes
  // throughout one bounded budget; never force objective/custody or terminal state.
  const decisions=new Set();
  const budget=3600;
  while(!terminal(s)&&r.ticks<budget&&a.health>0){
   const stage=s.mission;
   const label=stage==='extract'?'exit-probe':'objective-probe';
   const key=stage+':'+a.id;
   if(!decisions.has(key)&&(!a.plan.length||stage==='extract')){
    r.pause();decisions.add(key);
    r.move(a,stage==='extract'?s.scenario.extract:s.scenario.objective,label);
   }
   // A new mission stage triggers another planning opportunity even if
   // the previous MOVE has finished or the hold timer completed late.
   r.run(Math.min(180,budget-r.ticks),()=>s.mission!==stage||a.health<=0);
   if(!terminal(s)&&s.mission!==stage)r.pause();
  }
  return {stratum:'generated-bounded-route',...spec,actualArchetype:site.archetype,profile,report:r.finish(),
   limitations:['Full-view offline objective waypoint, not representative human play.','Bounded route probe; no forced mission completion, no scripted combat or personnel solution.']};
 }finally{activateSite(null);}
}
export function audit({quick=false}={}){
 const controlled=['quick',...CAMPAIGN_TEMPLATE_IDS].map(mode=>controlledJourney(mode));
 const withdrawal=controlledJourney('quick',true);
 const generated=(quick?MATRIX.slice(0,1):MATRIX).flatMap(spec=>
  (quick?['standard']:['light','standard','loaded','shield']).map(profile=>generatedProbe(spec,profile)));
 return {schema:4,label:'UT8 source census and bounded fixed-clock evidence',census:featureCensus(),
  controlled:[...controlled,withdrawal],personnel:personnelProbe(),objectives:['hold','rescue','capture'].map(objectiveJourney),utilities:[markerProbe(),...utilityFixtures(runner)],lighting:lightingFixtures(runner),pairedUtility:pairedUtilityFixtures(runner),generated,loadoutComparisons:compareLoadoutProbes(generated),
  coverage:{browser:'not run',physicalDevice:'not run',renderPerformance:'not measured',fullContestedJourneys:'not established',
   utilityOpportunityDenominators:'controlled fixture opportunities only; operational rates not established',campaignAdapterParity:'not established'}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(audit({quick:process.argv.includes('--quick')}),null,2));
