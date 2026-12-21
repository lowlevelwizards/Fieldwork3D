import test from 'node:test';
import assert from 'node:assert/strict';
import {debrief,enemies,missionText,planCivilianInteraction,stepSession,team,toggling} from '../src/breach-game.ts';
import {newOperationsCampaign,createContracts,acceptContract,contractObjectiveIntel,investigationScope,readCampaign} from '../src/campaign-state.ts';
import {assignmentGeneration,contractEnvironment} from '../src/campaign-assignment-policy.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {campaignAmbientPersonality,campaignDeploymentSettings,campaignEnemyContext} from '../src/campaign-rules.ts';
import {prepareMissionEnvironment} from '../src/equipment-operation-environment.ts';
import {evidenceReach} from '../src/breach-environment-contact.ts';
import {bodyClear} from '../src/breach-navigation.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {setObjectiveIntelLevel,holdObjectiveBounds} from '../src/breach-objective-intel.ts';
import {requestSceneHandover,requestWithdrawal} from '../src/breach-operation-outcomes.ts';
import {HOLD_OBJECTIVE_SECONDS} from '../src/breach-operations.ts';
import {setCivilianState} from '../src/breach-civilian-types.ts';
import {operationsMissionBrief} from '../src/briefing/operations-mission-brief.ts';

const ids={intel:'ct-14-1-8f03bbf2',rescue:'ct-1-0-a4f7896c',hold:'ct-1-1-43c5316a'};
const intelPickupPoint=(s,evidence)=>{
 const p=evidence.surface?.p??evidence.p, world=sessionWorldGeometry(s);
 return [16,21,26,30].flatMap(radius=>Array.from({length:24},(_,i)=>({
  x:p.x+radius*Math.cos(i*Math.PI/12),y:p.y+radius*Math.sin(i*Math.PI/12)
 }))).find(q=>bodyClear(q,s.doors,undefined,world)&&evidenceReach(s,q,evidence));
};
const at=(a,p)=>{a.p={...p};a.priorP={...p};};
const step=(s,n=1,done=()=>false)=>{
 for(let i=0;i<n&&s.phase==='running'&&!done();i++)stepSession(s,1/30);
};
function deploy(kind){
 const fresh=newOperationsCampaign(1,'western');
 const tier={...fresh,day:14,operationsSuccessfulCount:12,command:{...fresh.command,tier:3}};
 const board=kind==='intel'?{...tier,contracts:createContracts(1,14,[],tier.regionalPressure,false,tier)}:fresh;
 const offer=board.contracts.find(c=>c.id===ids[kind]);
 assert.equal(offer.kind,kind);
 const campaign=readCampaign(JSON.stringify(acceptContract(board,offer.id)));
 assert.equal(campaign.activeContractId,offer.id);
 const job=campaign.contracts.find(c=>c.id===offer.id);
 const {intel,scale}=campaignDeploymentSettings(campaign,job);
 const controller=new BreachMissionController({
  preferences:()=>({mode:'mission',legacyStudy:false,civilianPreview:true,requestedCondition:null,
   selectedIntelMode:intel,requestedSiteScale:scale,selectedLightingMode:'day',deploymentSize:campaign.squadIds.length}),
  randomSeed:()=>{throw Error('Missing assignment seed');},
  refreshQuickRoster:()=>{},applyRoster:()=>{},
  applyCampaign:s=>applyCampaignRosterToSession(s,campaign),buildDossier:()=>undefined,
 });
 const force=campaignEnemyContext('mission',campaign);
 assert.equal(offer.kind,job.kind);
 const s=controller.create({variant:0,seed:job.seed,missionOverride:kind,risk:job.risk,
  forceContext:force,operationsOpposition:'eastern',oppositionScope:investigationScope(campaign,job),
  ambientPersonality:campaignAmbientPersonality('mission',campaign),...assignmentGeneration(job)});
 prepareMissionEnvironment(s,contractEnvironment(job,force));
 setObjectiveIntelLevel(s,contractObjectiveIntel(job));
 assert.equal(s.site.seed,offer.seed);
 assert.equal(s.missionType,kind);
 assert.equal(s.squadExtractionRequired,true);
 assert.equal(s.phase,'planning');
 const offered=operationsMissionBrief(offer.kind,contractObjectiveIntel(offer),false);
 assert.deepEqual(operationsMissionBrief(s.missionType,s.objectiveIntel.level,false),offered);
 return {s,offered};
}
// Place test actors at meaningful checkpoints rather than scripting traversal
// of entire generated properties. Gameplay still owns contacts, timers, custody,
// extraction and outcomes. Hostiles are alive but isolated to test no sweep.
function start(s){
 const blues=team(s), reds=enemies(s);
 assert.ok(reds.length>0);
 for(const a of blues)a.firePolicy='hold';
 reds.forEach((a,i)=>{at(a,{x:25+20*i,y:25});a.firePolicy='hold';});
 toggling(s);
 assert.equal(s.phase,'running');
 step(s);
 assert.equal(s.mission,'secure');
 assert.equal(s.battleEvents.some(e=>JSON.stringify(e).includes('HOSTILES SECURED')),false);
 return {blues,reds};
}
function exit(s,blues){blues.forEach((a,i)=>at(a,{x:s.scenario.extract.x-18+18*i,y:s.scenario.extract.y}));}
function success(s,reds){
 assert.equal(s.phase,'won');
 assert.equal(debrief(s).operationOutcome.objectiveSecured,true);
 assert.equal(debrief(s).operationOutcome.disposition,'completed');
 assert.ok(reds.some(a=>a.health>0));
}
test('Intel offer: physical pickup, interrupted carrier, real delivery, no sweep',()=>{
 const {s,offered}=deploy('intel');
 assert.match(offered.complication,/dropped package/);
 const {blues,reds}=start(s);
 const [lead,backup]=blues;
 const evidence=s.primaryIntel;
 assert.ok(evidence);
 const reach=intelPickupPoint(s,evidence);assert.ok(reach);
 at(lead,reach);
 step(s,24,()=>s.mission==='extract');
 assert.equal(evidence.collectedBy,lead.id);
 assert.equal(s.primaryIntelDelivered,undefined);
 at(backup,s.scenario.extract);step(s);
 assert.equal(s.primaryIntelDelivered,undefined,'another exit arrival cannot deliver the package');
 lead.health=0;step(s);
 assert.equal(s.mission,'secure');
 assert.equal(evidence.collectedBy,null);
 assert.deepEqual(evidence.p,lead.p);
 const pickup=intelPickupPoint(s,evidence);
 assert.ok(pickup,'a second carrier can physically reach the dropped package');
 at(backup,pickup);step(s,24,()=>s.mission==='extract');
 assert.equal(evidence.collectedBy,backup.id);
 // Restore the controlled casualty for the all-accounted-for success case.
 lead.health=100;exit(s,blues);step(s,6);
 assert.equal(s.primaryIntelDelivered,true);
 success(s,reds);
});
function secureRescue(s,lead,person){
 setCivilianState(person,'hiding',s.seconds);
 person.goal=null;person.nav=[];person.fear=.4;
 at(lead,{x:person.p.x-16,y:person.p.y});
 step(s,1);
 assert.equal(s.mission,'secure','arrival is not custody');
 toggling(s);
 assert.equal(planCivilianInteraction(s,lead.id,person.id,'secure'),true);
 toggling(s);
 step(s,100,()=>s.mission==='extract');
 assert.equal(s.mission,'extract');
 assert.equal(person.following,null);
}
test('Rescue offer: real contact, escort order and physical handoff before debrief',()=>{
 const {s,offered}=deploy('rescue');
 assert.match(offered.complication,/forfeits/);
 const {blues,reds}=start(s), lead=blues[0];
 const person=s.civilians.find(c=>c.rescueTarget);assert.ok(person);
 secureRescue(s,lead,person);
 toggling(s);assert.equal(planCivilianInteraction(s,lead.id,person.id,'follow'),true);
 toggling(s);step(s,100,()=>person.following===lead.id);
 assert.equal(person.following,lead.id);
 assert.equal(requestSceneHandover(s),false);
 exit(s,blues);
 at(person,{x:s.scenario.extract.x-30,y:s.scenario.extract.y});
 step(s,8);
 assert.equal(s.extractedCivilians.filter(c=>c.rescueTarget).length,1);
 success(s,reds);
});
test('Rescue offer: leave without the person only by withdrawal; no successful primary',()=>{
 const {s}=deploy('rescue'),{blues}=start(s);
 const person=s.civilians.find(c=>c.rescueTarget);assert.ok(person);
 secureRescue(s,blues[0],person);
 exit(s,blues);step(s,2);
 assert.equal(s.phase,'running');
 assert.equal(requestWithdrawal(s),true);step(s,2);
 assert.equal(s.phase,'lost');
 assert.match(missionText(s),/RESCUE NOT COMPLETED/);
 assert.equal(debrief(s).operationOutcome.objectiveSecured,false);
 assert.equal(debrief(s).operationOutcome.disposition,'withdrawn');
});
test('Hold offer: defined area, contest and leave decay, no sweep or on-site closeout',()=>{
 const {s,offered}=deploy('hold'),{blues,reds}=start(s);
 assert.match(offered.objective,new RegExp(String(HOLD_OBJECTIVE_SECONDS)));
 const obj=s.scenario.objective;
 const bounds=holdObjectiveBounds(s.site,obj);assert.ok(bounds);
 const [holder]=blues;
 at(holder,obj);step(s,24);
 assert.ok(s.holdTime>0);
 const prior=s.holdTime;
 at(reds[0],{x:bounds.maxX-8,y:bounds.maxY-8});
 step(s,3);assert.ok(s.holdTime<prior,'active opposition in the marked area interrupts progress');
 at(reds[0],{x:25,y:25});
 const interrupted=s.holdTime;
 exit(s,blues);step(s,3);assert.ok(s.holdTime<interrupted,'vacating erodes progress');
 at(holder,obj);
 step(s,Math.ceil(HOLD_OBJECTIVE_SECONDS*30)+12,()=>s.mission==='extract');
 assert.equal(s.mission,'extract');assert.equal(s.phase,'running');
 assert.equal(requestSceneHandover(s),false);
 exit(s,blues);step(s,4);success(s,reds);
});
test('Overview distinguishes authorized objective certainty without claiming actual enemy or room detail',()=>{
 for(const kind of Object.keys(ids)){
  const lines=['unknown','approximate','confirmed'].map(level=>operationsMissionBrief(kind,level));
  assert.equal(new Set(lines.map(m=>m.objective)).size,1);
  assert.equal(new Set(lines.map(m=>m.unknown)).size,3);
  assert.ok(lines.every(m=>m.unknown.includes('positions are not confirmed')));
 }
 assert.match(operationsMissionBrief('rescue','unknown',true).objective,/missing operator/);
});
