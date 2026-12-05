/** UT8.0 offline operation journeys. Controlled fixtures and generated route
 * probes are separate strata. Neither is a human playtest or browser journey.
 * No live gameplay instrumentation, hidden-state disclosure or new authority. */
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {newSession,team,planMove,toggling,stepSession,debrief,completeSceneHandover} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {generateSite} from '../src/breach-site.ts';
import {deployedTeam,requestSceneHandover,requestWithdrawal} from '../src/breach-operation-outcomes.ts';
import {executionStatus} from '../src/breach-execution-state.ts';
import {initialRoster,applyRosterIdentity,recordRosterMission} from '../src/breach-roster.ts';
import {newCampaign,acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {createCampaignRules,CAMPAIGN_TEMPLATE_IDS} from '../src/campaign-rules.ts';
import {setEquipmentChoice,setShieldIssue} from '../src/equipment-loadouts.ts';
import {FIELD_ITEM_IDS,fieldQuantity,initialFieldInventory} from '../src/equipment-field-inventory.ts';
import {carriedEquipmentSummary} from '../src/equipment-carried-burden.ts';
import {equipmentUseReceipts} from '../src/equipment-use-receipts.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {featureCensus} from './verification/ut8-feature-census.mjs';
import {actorWitness,newEvidence,TICK} from './verification/ut8-audit-evidence.mjs';
const pt=(x,y)=>({x,y});
const terminal=s=>s.phase==='won'||s.phase==='lost';
const field=a=>a.equipment?Object.fromEntries(FIELD_ITEM_IDS.map(id=>[id,fieldQuantity(a.equipment.fieldInventory??initialFieldInventory(a.equipment),id)])):null;
const equipment=a=>({id:a.id,field:field(a),medical:a.medicalSupplies?{...a.medicalSupplies}:null,
 mobility:a.loadMovementScale,burden:a.equipment?carriedEquipmentSummary(a.equipment,a.weaponConfiguration,{
 magazine:a.magazine,reserve:a.reserve,insertedMagazineId:a.insertedMagazineId,spareMagazines:a.spareMagazines??[],
 medicalSupplies:a.medicalSupplies,primaryGrounded:a.groundedPrimaryId!=null,shieldGrounded:a.shieldState?.mode==='grounded'}):null});
function runner(s){
 const evidence=newEvidence(),recorder=new MissionRecorder();
 const issued=deployedTeam(s).map(equipment);
 recorder.capture(s,true);
 const attempt=(label,actor,fn)=>{const accepted=fn();evidence.attempt(label,actor,accepted);return accepted;};
 const move=(a,p,label='move')=>attempt(label,a.id,()=>planMove(s,a.id,p));
 const go=()=>{if(s.phase==='planning'){toggling(s);evidence.attempt('GO','squad',s.phase==='running');}};
 const pause=()=>{if(s.phase==='running'){toggling(s);evidence.attempt('PAUSE','squad',s.phase==='planning');}};
 const run=(maxTicks,stop=()=>false)=>{
  go();
  for(let i=0;i<maxTicks&&s.phase==='running'&&!stop();i++){
   const before=deployedTeam(s).map(actorWitness);
   const statuses=team(s).map(a=>executionStatus(a,{phase:s.phase,doors:s.doors,peers:team(s)}));
   const start=performance.now();stepSession(s,TICK);const ms=performance.now()-start;
   evidence.sample({before,after:deployedTeam(s).map(actorWitness),statuses,ms,at:s.seconds,mission:s.mission,phase:s.phase});
   recorder.capture(s);
  }
 };
 const finish=()=>{
  recorder.capture(s,true);
  const own=deployedTeam(s),stats=terminal(s)?debrief(s):null;
  return {...evidence.finish(),phase:s.phase,mission:s.mission,terminal:terminal(s),
   pending:own.map(a=>({id:a.id,orders:a.plan.map(n=>({id:n.id,kind:n.kind})),health:a.health})),
   issued,remaining:own.map(equipment),receipts:equipmentUseReceipts(s.battleEvents,new Set(own.map(a=>a.id))),
   replay:{frames:recorder.frames.length,events:recorder.events.length},
   missionResult:stats?{outcome:stats.operationOutcome,grade:stats.grade,casualties:stats.casualties,
    civilianInjured:stats.civilianInjured,civilianDown:stats.civilianDown,interventions:stats.interventionCounts,
    handover:stats.handoverCompleted}:null};
 };
 return {move,attempt,go,pause,run,finish};
}
// Explicit empty fixture. Does not pretend to reproduce contested operations.
const quietSite=()=>({seed:8101,name:'UT8 clear journey fixture',layout:'corridor',
 rooms:[{id:'r',x:80,y:100,w:460,h:250,kind:'room',purpose:'floor',tone:1}],
 roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[],
 spawn:[pt(300,200),pt(300,235),pt(300,270),pt(300,305)],
 entrance:pt(290,200),objective:pt(330,200),extract:pt(530,200),
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
function quietSession(){
 const s=newSession(0,8101,'full-view','small','clear',quietSite(),{enableCivilians:false});
 return s;
}
export function controlledJourney(mode='quick',withdraw=false){
 const roster=initialRoster(),s=quietSession();
 let campaign=null,contract=null;
 try{
  if(mode!=='quick'){
   campaign=newCampaign(8101,createCampaignRules(mode));contract=campaign.contracts.find(c=>c.status==='available')??campaign.contracts[0];
   if(contract)campaign=acceptContract(campaign,contract.id);
  }
  // Shared roster issue path. Campaign settlement below is a domain-boundary
  // probe, NOT the browser's career-to-slot deployment or report adapter.
  applyRosterIdentity(s,roster);
  s.manualCloseout=mode==='dispatch';
  for(const a of team(s))a.firePolicy='hold';
  const a=team(s)[0],r=runner(s);
  if(withdraw){
   // A withdrawal after GO is an explicit request; no forced terminal state.
   r.run(1);r.pause();
   r.attempt('withdraw','squad',()=>requestWithdrawal(s));
   for(const [i,op] of team(s).entries())r.move(op,pt(510,185+i*20),'withdraw-exit');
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
    // Deliberately minimal domain report. No claim of live campaign adapter
    // parity: actual campaign issue/settlement belongs in later journey tests.
    const members=campaign.operators.filter(o=>campaign.squadIds.includes(o.id));
    const next=resolveOperation(campaign,{id:'ut8-'+mode,contractId:campaign.activeContractId,
     day:campaign.day,outcome:s.phase==='won'?'success':'failure',grade:stats.grade,elapsed:stats.time,
     participatingIds:members.map(o=>o.id),casualties:[],objective:stats.objective,events:[]});
    continuation={kind:'campaign-domain-probe',template:mode,contractAccepted:true,activeBefore:campaign.activeContractId,
     activeAfter:next.activeContractId??null,dayBefore:campaign.day,dayAfter:next.day,
     saveReadable:!!readCampaign(JSON.stringify(next)),fundsBefore:campaign.funds,fundsAfter:next.funds};
   }
  }
  return {stratum:'controlled-empty',mode,withdraw,seed:8101,report,continuation,
   limitations:['Empty authored fixture; no hostile or personnel contribution measured.','Campaign probe uses shared roster and a minimal domain settlement report, not the production UI adapter.']};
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
  // Explicit omniscient offline waypoint probe. This is NOT a player-visible
  // hint or a solved mission; record refusals and unresolved outcomes honestly.
  r.move(a,s.scenario.objective,'objective-probe');
  r.run(900,()=>s.mission==='extract'||a.plan.length===0);
  if(!terminal(s)){
   r.pause();
   if(s.mission==='extract')r.move(a,s.scenario.extract,'exit-probe');
   else if(a.health>0&&a.plan.length===0)r.move(a,s.scenario.objective,'retry-probe');
   r.run(900);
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
 return {schema:1,label:'UT8 source census and bounded fixed-clock evidence',census:featureCensus(),
  controlled:[...controlled,withdrawal],generated,
  coverage:{browser:'not run',physicalDevice:'not run',renderPerformance:'not measured',fullContestedJourneys:'not established',
   utilityOpportunityDenominators:'not established',campaignAdapterParity:'not established'}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(audit({quick:process.argv.includes('--quick')}),null,2));
