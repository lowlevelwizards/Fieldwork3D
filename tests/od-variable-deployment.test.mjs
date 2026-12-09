import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,deploymentPlacements} from '../src/breach-game.ts';
import {captureReplayManifest} from '../src/breach-replay-manifest.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
test('OD9 generated deployment has actual distinct slots, safe staging and recorded identities',()=>{
 for(let n=1;n<=8;n++){
  const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite(),{},n);
  const own=team(s);assert.equal(own.length,n);assert.equal(new Set(own.map(a=>a.id)).size,n);
  const placements=deploymentPlacements(s,'FRONT');assert.equal(placements.length,n);
  for(const a of own){assert.ok(sessionWorldGeometry(s).passable(a.p,8));for(const b of own)if(a!==b)assert.ok(Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y)>=19.99);}
  assert.equal(captureReplayManifest(s).actors.filter(a=>a.side==='blue').length,n);
 }
});

import {planGroupOrder,groupMembers} from '../src/breach-group-orders.ts';
import {recommendedDeploymentStrength,deploymentFlashReservation} from '../src/campaign-deployment-readiness.ts';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
test('OD-A group authoring scopes are explicit and preserve other plans',()=>{
 const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite(),{},8);
 assert.equal(groupMembers(s,'alpha').length,4);assert.equal(groupMembers(s,'bravo').length,4);
 assert.equal(planGroupOrder(s,'bravo','wait'),true);
 assert.ok(groupMembers(s,'alpha').every(a=>a.plan.length===0));
 assert.ok(groupMembers(s,'bravo').every(a=>a.plan.at(-1).kind==='wait'));
 assert.equal(planGroupOrder(s,'alpha','sync'),true);
 const codes=groupMembers(s,'alpha').map(a=>a.plan.at(-1).syncCode);
 assert.equal(new Set(codes).size,1);assert.ok(groupMembers(s,'bravo').every(a=>a.plan.length===1));
 s.phase='running';assert.equal(planGroupOrder(s,'all','reload'),false);
});
test('OD-A disclosed strength recommendation is advisory and stock shortfall is explicit',()=>{
 assert.equal(recommendedDeploymentStrength({scale:'small',risk:1,kind:'clear'}),2);
 assert.equal(recommendedDeploymentStrength({scale:'expanded',risk:3,kind:'rescue'}),7);
 const c=newDispatchPilotCampaign(503);
 const q=deploymentFlashReservation({...c,supplies:{...c.supplies,flash:0}});
 assert.equal(q.shortfall,q.requested);assert.equal(q.available,0);
});

import {acceptContract,assignOperatorToSlot,hireRecruit,removeDeploymentMember,resolveOperation,readCampaign,tacticalSlotOperator,campaignSquadPresent} from '../src/campaign-state.ts';
import {captureMissionStart,restoreMissionStartingTeam,siteForMissionRestart} from '../src/breach-mission-restart.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {deployedTeam,requestIndividualExtraction,commitIndividualExtractions,deriveOperationOutcome} from '../src/breach-operation-outcomes.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {DEPLOYMENT_SLOTS} from '../src/breach-deployment-slots.ts';
test('OD-A 1–8 deployment, restart, replay, extraction, settlement and saved career parity',()=>{
 let full={...newDispatchPilotCampaign(503),funds:4000};
 for(let i=0;i<4;i++)full=hireRecruit(full);
 for(const o of full.operators.filter(o=>!full.squadIds.includes(o.id)))full=assignOperatorToSlot(full,full.squadIds.length,o.id);
 assert.equal(full.squadIds.length,8);
 for(let n=1;n<=8;n++){
  let c=structuredClone(full);
  while(c.squadIds.length>n)c=removeDeploymentMember(c,c.squadIds.at(-1));
  assert.ok(campaignSquadPresent(c));
  const job=c.contracts.find(k=>k.status==='available');
  c=acceptContract(c,job.id);
  const s=newSession(0,78220,'floor-plan','standard','clear',undefined,{},n);
  applyCampaignRosterToSession(s,c);
  assert.deepEqual(team(s).map(a=>a.id),DEPLOYMENT_SLOTS.slice(0,n));
  assert.deepEqual(team(s).map(a=>a.name),c.squadIds.map(id=>c.operators.find(o=>o.id===id).callsign));
  const start=captureMissionStart(s,'standard');
  const again=newSession(start.variant,start.seed,start.intelMode,start.scale,start.missionType,siteForMissionRestart(start),{},n);
  restoreMissionStartingTeam(again,start);
  assert.deepEqual(team(again).map(a=>[a.id,a.name,a.p]),team(s).map(a=>[a.id,a.name,a.p]));
  const recorder=new MissionRecorder();recorder.capture(s,true);
  const controller=new BreachMissionController({preferences:()=>({legacyStudy:false,civilianPreview:false,requestedCondition:null,selectedIntelMode:'floor-plan',requestedSiteScale:'standard',selectedLightingMode:'day',mode:'mission'}),randomSeed:()=>78220,refreshQuickRoster:()=>{},applyRoster:()=>{},applyCampaign:()=>{},buildDossier:()=>undefined});
  const replay=controller.createReplaySession(recorder,s);
  assert.deepEqual(team(replay).map(a=>[a.id,a.name]),team(s).map(a=>[a.id,a.name]));
  const departed=team(s).at(-1);departed.p={...s.scenario.extract};departed.plan=[];departed.path=[];
  s.started=true;s.phase='planning';assert.equal(requestIndividualExtraction(s,departed.id),true);
  s.phase='running';assert.equal(commitIndividualExtractions(s).length,1);
  assert.equal(team(s).length,n-1);assert.equal(deployedTeam(s).length,n);
  assert.equal(captureReplayManifest(s).actors.filter(a=>a.side==='blue').length,n);
  const ids=deployedTeam(s).map(a=>tacticalSlotOperator(c,a.id).id);
  const report={id:'od-a-'+n,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:80,participatingIds:ids,casualties:[],objective:true,events:[],extractedIds:[ids.at(-1)],handedOverIds:ids.slice(0,-1)};
  const settled=resolveOperation(c,report);
  assert.deepEqual(settled.history.at(-1).participatingIds,ids);
  assert.ok(readCampaign(JSON.stringify(settled)),'save must accept '+n+' operator settlement');
  assert.equal(resolveOperation(settled,report),settled);
  const allHandover={...report,id:'od-a-all-'+n,extractedIds:[],handedOverIds:ids};
  assert.ok(readCampaign(JSON.stringify(resolveOperation(c,allHandover))));
  const allDeceased={...report,id:'od-a-dead-'+n,outcome:'failure',objective:false,casualties:ids,deceasedIds:ids,handedOverIds:[],extractedIds:[]};
  assert.ok(readCampaign(JSON.stringify(resolveOperation(c,allDeceased))));
 }
});
