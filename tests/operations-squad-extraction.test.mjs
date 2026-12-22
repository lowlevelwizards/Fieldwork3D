import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,stepSession,missionText,debrief} from '../src/breach-game.ts';
import {installMissingPersonRecovery} from '../src/breach-missing-recovery.ts';
import {stage1ContactSite} from './fixtures/breach-stage1-contract-runner.mjs';
import {confirmableSquadDeparture,requestDepartureWithoutSquad,requestIndividualExtraction,deriveOperationOutcome} from '../src/breach-operation-outcomes.ts';
import {newOperationsCampaign,acceptContract,resolveOperation,standDownCampaignDay,readCampaign} from '../src/campaign-state.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {ExecutionNoticeFeed} from '../src/ui/execution-feedback.ts';
import {missionMilestoneForEvents} from '../src/breach-audio-event-cues.ts';
import {summarizeMissionPacing} from '../src/breach-mission-pacing.ts';

const tick=s=>stepSession(s,1/60);
const setAt=(a,p)=>{a.p={...p};a.priorP={...p};};
function active(kind='intel',slots=2,keepEnemy=false,encounter={}){
 const site={...stage1ContactSite(),spawn:stage1ContactSite().spawn.slice(0,slots),enemies:keepEnemy?[{x:235,y:225}]:[]};
 const s=newSession(0,undefined,'full-view','small',kind,site,encounter);
 const extra=new Set(team(s).slice(slots).map(a=>a.id));s.operators=s.operators.filter(a=>!extra.has(a.id));
 applyCampaignRosterToSession(s,newOperationsCampaign(272,'western'));
 assert.equal(s.squadExtractionRequired,true);
 s.phase='running';s.started=true;s.mission='extract';
 for(const a of team(s)){a.plan=[];a.firePolicy='hold';}
 return s;
}
test('an Intel courier can leave without ending Operations while another operator is mobile',()=>{
 const s=active(),[courier,partner]=team(s);
 setAt(courier,s.scenario.extract);s.intelCarrierId=courier.id;
 tick(s);assert.equal(s.phase,'running');
 assert.equal(requestIndividualExtraction(s,courier.id,true),true);
 tick(s);assert.equal(s.phase,'running');
 assert.equal(s.extractedOperators[0].id,courier.id);
 setAt(partner,{x:s.scenario.extract.x-16,y:s.scenario.extract.y});
 tick(s);assert.equal(s.phase,'won');
 assert.deepEqual(deriveOperationOutcome(s).leftBehindOperatorIds,[]);
});
test('intel handed off at the exit stays delivered if the courier goes back for someone',()=>{
 const s=active(),[courier,partner]=team(s);
 setAt(courier,s.scenario.extract);s.intelCarrierId=courier.id;
 tick(s);assert.equal(s.primaryIntelDelivered,true);assert.equal(s.phase,'running');
 assert.ok(summarizeMissionPacing(s.battleEvents).objectiveDeliveredAt!==null);
 assert.equal(summarizeMissionPacing(s.battleEvents).closeoutAt,null);
 setAt(courier,{x:s.scenario.extract.x-80,y:s.scenario.extract.y});
 setAt(partner,s.scenario.extract);courier.health=0;
 tick(s);assert.equal(s.phase,'running');
 assert.equal(requestDepartureWithoutSquad(s,[courier.id]),true);
 tick(s);assert.equal(s.phase,'won');
 assert.equal(deriveOperationOutcome(s).objectiveSecured,true);
});
test('a casualty left behind prevents an automatic ending and prevents retiring the last mobile operator',()=>{
 const s=active(),[courier,patient]=team(s);
 setAt(courier,s.scenario.extract);s.intelCarrierId=courier.id;
 patient.health=0;
 tick(s);assert.equal(s.phase,'running');
 assert.match(missionText(s),/RECOVER OPERATORS OR CONFIRM DEPARTURE/);
 assert.deepEqual(confirmableSquadDeparture(s).map(a=>a.id),[patient.id]);
 assert.equal(requestIndividualExtraction(s,courier.id,true),false);
 assert.equal(requestDepartureWithoutSquad(s,['not-the-patient']),false);
 assert.equal(requestDepartureWithoutSquad(s,[patient.id]),true);
 const off={x:s.scenario.extract.x-50,y:s.scenario.extract.y};
 setAt(courier,off);tick(s);
 assert.equal(s.phase,'running','an acknowledgement never teleports or closes away from the exit');
 setAt(courier,s.scenario.extract);tick(s);
 assert.equal(s.phase,'won');
 assert.deepEqual(deriveOperationOutcome(s).leftBehindOperatorIds,[patient.id]);
});
test('bringing the casualty out resolves the operation with no MIA warning',()=>{
 const s=active('hold'),[carrier,patient]=team(s);
 setAt(carrier,s.scenario.extract);setAt(patient,{x:carrier.p.x-13,y:carrier.p.y});
 patient.health=0;patient.downedAt=s.seconds;patient.carriedById=carrier.id;
 carrier.carryingId=patient.id;carrier.transportLatched=true;carrier.transportMode='drag';patient.transportMode='drag';
 tick(s);
 assert.equal(s.phase,'won');
 const outcome=deriveOperationOutcome(s);
 assert.deepEqual(outcome.evacuatedCasualtyIds,[patient.id]);
 assert.ok(s.extractedOperators.some(a=>a.id===patient.id),"transport actually transferred custody");
 assert.deepEqual(outcome.leftBehindOperatorIds,[]);
});
test('organized withdrawal applies the same acknowledgement gate without claiming an undelivered objective',()=>{
 const s=active(),[operator,patient]=team(s);
 setAt(operator,s.scenario.extract);
 s.intelCarrierId=patient.id;patient.health=0;
 s.withdrawalRequested=true;tick(s);assert.equal(s.phase,'running');
 assert.equal(requestDepartureWithoutSquad(s,[patient.id]),true);
 tick(s);
 assert.equal(deriveOperationOutcome(s).disposition,'withdrawn');
 assert.equal(deriveOperationOutcome(s).objectiveSecured,false);
});
test('a delivered captive transfers to support before the rest of the squad comes home',()=>{
 const s=active('capture',2,true),[escort,partner]=team(s),captive=enemies(s)[0];
 assert.ok(captive);
 s.captureTarget=captive.id;s.captureSecured=true;
 captive.surrendered=true;captive.restrained=true;captive.escortLeaderId=escort.id;
 setAt(escort,s.scenario.extract);setAt(captive,{x:escort.p.x-16,y:escort.p.y});
 tick(s);
 assert.equal(s.phase,'running');
 assert.deepEqual(s.extractedSuspects.map(a=>a.id),[captive.id]);
 assert.equal(s.operators.includes(captive),false);
 assert.ok(summarizeMissionPacing(s.battleEvents).objectiveDeliveredAt!==null);
 assert.equal(summarizeMissionPacing(s.battleEvents).closeoutAt,null);
 setAt(partner,{x:s.scenario.extract.x+15,y:s.scenario.extract.y});tick(s);
 assert.equal(s.phase,'won');
 assert.equal(debrief(s).interventionCounts.suspectsExtracted,1);
});
test('the live Operations rescue milestone asks for transport without claiming extraction',()=>{
 const s=active('rescue',2,false,{enableCivilians:true}),[rescuer]=team(s);
 const person=s.civilians.find(c=>c.rescueTarget);
 assert.ok(person);
 s.mission='secure';
 person.state='compliant';
 setAt(rescuer,person.p);
 const feed=new ExecutionNoticeFeed();
 const scope=()=>({session:s,actors:team(s),phase:s.phase,seconds:s.seconds,mission:s.mission});
 feed.update(s.events,s.phase,0,[],scope());
 const beforeAudio=s.semanticAudioEvents.length;
 tick(s);
 assert.equal(s.mission,'extract');
 assert.equal(s.phase,'running');
 assert.equal(deriveOperationOutcome(s).objectiveSecured,false);
 const milestone=feed.update(s.events,s.phase,100,[],scope());
 assert.equal(milestone?.label,'PERSON FOUND');
 assert.equal(milestone?.text,'Escort or carry them to extraction.');
 assert.equal(feed.update(s.events,s.phase,4500,[],scope())?.severity,'objective');
 assert.equal(missionMilestoneForEvents(s.semanticAudioEvents.slice(beforeAudio)),'objective');
});
test('recovering a missing veteran records custody, then waits for the rest of the squad',()=>{
 const s=active('rescue'),[carrier,partner]=team(s);
 s.started=false;s.phase='planning';
 assert.equal(installMissingPersonRecovery(s,'veteran-42'),true);
 s.started=true;s.phase='running';s.mission='extract';
 const patient=s.civilians.find(c=>c.rescueTarget);
 setAt(carrier,s.scenario.extract);setAt(patient,{x:carrier.p.x-12,y:carrier.p.y});
 carrier.carryingId=patient.id;carrier.transportLatched=true;carrier.transportMode='drag';
 patient.carriedById=carrier.id;patient.transportMode='drag';
 tick(s);
 assert.equal(s.phase,'running');
 assert.equal(s.civilians.includes(patient),false);
 assert.equal(s.missingRecoveryHandoff.operatorId,'veteran-42');
 assert.ok(s.events.includes('RESCUE PERSON EXTRACTED — ACCOUNT FOR SQUAD'));
 assert.ok(summarizeMissionPacing(s.battleEvents).objectiveDeliveredAt!==null);
 assert.equal(summarizeMissionPacing(s.battleEvents).closeoutAt,null);
 setAt(partner,{x:s.scenario.extract.x+17,y:s.scenario.extract.y});tick(s);
 assert.equal(s.phase,'won');
 assert.deepEqual(debrief(s).missingPersonRecovery,{operatorId:'veteran-42',carrierId:carrier.id});
});
test('the mission may proceed to a hold objective without sweeping every enemy on the map',()=>{
 const s=active('hold',2,true);
 s.mission='clear';tick(s);
 assert.equal(s.mission,'secure');
 assert.ok(enemies(s).some(a=>a.health>0));
});
function afterCritical(stabilized){
 const base=newOperationsCampaign(211,'western');
 const job=base.contracts.find(k=>k.status==='available');
 const campaign=acceptContract(base,job.id);const missing=campaign.squadIds[0];
 const result=resolveOperation(campaign,{id:'critical-'+stabilized,contractId:job.id,day:campaign.day,outcome:'failure',
  grade:'D',disposition:'withdrawn',elapsed:60,objective:false,participatingIds:campaign.squadIds,
  events:[],casualties:[missing],criticalIds:[missing],stabilizedIds:stabilized?[missing]:[],
  leftBehindIds:[missing],extractedIds:campaign.squadIds.slice(1)});
 return {result,missing,recovery:result.contracts.find(k=>k.recoveryOperatorId===missing)};
}
test('Operations critical recovery is time-limited, care buys a day, and expiry does not invent a death or retry',()=>{
 for(const stabilized of [false,true]){
  const {result,missing,recovery}=afterCritical(stabilized);
  assert.equal(recovery.recoveryWindow,'urgent');
  assert.equal(recovery.deadline,result.day+(stabilized?1:0));
  const loaded=readCampaign(JSON.stringify(result));assert.ok(loaded);
  let next=loaded;
  while(next.day<=recovery.deadline)next=standDownCampaignDay(next);
  assert.equal(next.contracts.some(k=>k.recoveryOperatorId===missing&&k.status==='available'),false);
  const operator=next.operators.find(o=>o.id===missing);
  assert.equal(operator.status,'lost');assert.equal(operator.confirmedDeathOperationId,undefined);
 }
});
test('failure of an urgent recovery does not offer another attempt',()=>{
 const {result,missing,recovery}=afterCritical(true);
 const onRecovery=acceptContract(result,recovery.id);
 assert.equal(onRecovery.activeContractId,recovery.id);
 const next=resolveOperation(onRecovery,{id:'urgent-failed',contractId:recovery.id,day:onRecovery.day,
  outcome:'failure',grade:'D',elapsed:60,objective:false,participatingIds:onRecovery.squadIds,
  events:[],casualties:[],extractedIds:onRecovery.squadIds});
 assert.equal(next.activeContractId,null);
 assert.equal(next.contracts.some(k=>k.recoveryOperatorId===missing&&k.status==='available'),false);
 assert.equal(next.operators.find(o=>o.id===missing).status,'lost');
});
