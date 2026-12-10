import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {readCampaign,acceptContract,resolveOperation,hireRecruit,campaignRecruitCandidates,recruitAndAssignDeploymentMember,campaignRecruitBlock,restoreDispatchReadiness,quoteCampaignSupplyPurchase} from '../src/campaign-state.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {newSession} from '../src/breach-game.ts';
import {team} from '../src/breach-session-selectors.ts';
test('CP1 explicit patrol creation, save and ownership are pistol-only',()=>{
 const c=newDispatchPatrolCareer(812);
 assert.equal(c.operators.length,2);assert.equal(c.squadIds.length,2);assert.equal(c.funds,300);
 assert.deepEqual(c.inventory.serializedWeapons,[]);assert.deepEqual(weaponOwnershipIssues(c),[]);
 assert.ok(c.operators.every(o=>o.loadout.slots.primary==='primary-none'&&o.weaponSerialId===null&&o.magazine===0&&o.reserve===0&&o.loadedMagazineId===''));
 const loaded=readCampaign(JSON.stringify(c));assert.ok(loaded);assert.deepEqual(loaded.inventory.serializedWeapons,[]);
 assert.ok(loaded.operators.every(o=>o.loadout.slots.primary==='primary-none'));
 assert.equal(quoteCampaignSupplyPurchase(c,'flash').ok,false);
 const ready=restoreDispatchReadiness(c);assert.equal(ready.supplies.flash,0);assert.ok(ready.operators.every(o=>o.reserve===0));
 const job=c.contracts.find(k=>k.status==='available');
 const s=newSession(0,job.seed,'floor-plan',job.scale,job.kind,undefined,{incidentId:job.dispatchCase.incidentId,archetype:job.dispatchCase.archetype,enableIncidentIntent:true,strictIncident:true,hostileLimit:2,careerBand:job.dispatchCase.careerBand},2);applyCampaignRosterToSession(s,c);
 assert.equal(team(s).length,2);assert.equal(team(s)[0].equipment.slots.primary,'primary-none');
 assert.equal(team(s)[0].secondarySwitch.active,'secondary');assert.equal(team(s)[0].weaponConfiguration,undefined);
 assert.equal(newDispatchPilotCampaign(812).operators.length,4);
});
test('CP2 recruitment expansion issues only standard patrol equipment',()=>{
 const c=newDispatchPatrolCareer(812);assert.match(campaignRecruitBlock(c),/Roster full/);
 const enhanced={...c,funds:500,dispatchDepartment:{...c.dispatchDepartment,responses:3,successful:3}};
 const hired=hireRecruit(enhanced);assert.equal(hired.operators.length,3);assert.equal(hired.funds,50);
 assert.equal(hired.operators.at(-1).loadout.slots.primary,'primary-none');assert.deepEqual(hired.inventory.serializedWeapons,[]);
});
test('CP1 settlement preserves the absence and advances milestone ledger',()=>{
 const c=newDispatchPatrolCareer(812),job=c.contracts.find(k=>k.status==='available'),active=acceptContract(c,job.id);
 const report={id:'patrol-first',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[]};
 const settled=resolveOperation(active,report);assert.equal(settled.dispatchDepartment.successful,1);
 assert.ok(settled.operators.every(o=>o.loadout.slots.primary==='primary-none'&&o.magazine===0&&o.reserve===0));
 assert.deepEqual(settled.inventory.serializedWeapons,[]);assert.ok(readCampaign(JSON.stringify(settled)));
});

test('CP2 shortlist is stable across days, distinct and selected atomically',()=>{
 const c=newDispatchPatrolCareer(812),enhanced={...c,funds:500,dispatchDepartment:{...c.dispatchDepartment,responses:3,successful:3}};
 const pool=campaignRecruitCandidates(enhanced);
 assert.equal(pool.length,3);assert.equal(new Set(pool.map(x=>x.callsign)).size,3);
 assert.deepEqual(campaignRecruitCandidates({...enhanced,day:enhanced.day+1}).map(x=>x.callsign),pool.map(x=>x.callsign));
 assert.equal(hireRecruit(enhanced,3),enhanced);assert.equal(hireRecruit(enhanced,-1),enhanced);
 const hired=recruitAndAssignDeploymentMember(enhanced,2);
 assert.equal(hired.operators.at(-1).callsign,pool[2].callsign);
 assert.equal(hired.squadIds.length,3);assert.equal(hired.funds,50);
 assert.deepEqual(hired.inventory.serializedWeapons,[]);
});
test('CP1 opening constraints are saved and reach procedural generation',()=>{
 const c=newDispatchPatrolCareer(812);
 for(const job of c.contracts.filter(k=>k.status==='available')){
  assert.equal(job.scale,'small');assert.equal(job.risk,1);assert.equal(job.dispatchCase.hostileLimit,2);
  const s=newSession(0,job.seed,'floor-plan',job.scale,job.kind,undefined,{risk:job.risk,incidentId:job.dispatchCase.incidentId,archetype:job.dispatchCase.archetype,enableIncidentIntent:true,strictIncident:true,hostileLimit:job.dispatchCase.hostileLimit,careerBand:job.dispatchCase.careerBand},2);
  assert.equal(team(s).length,2);assert.ok(s.operators.filter(a=>a.side==='red').length<=2);
 }
 const loaded=readCampaign(JSON.stringify(c));assert.ok(loaded);assert.deepEqual(loaded.contracts,c.contracts);
});

test('CP2 zero-fund replacement after permanent loss remains possible without minting a primary',()=>{
 const c=newDispatchPatrolCareer(812);
 const survivor=c.operators[1],lost={...c.operators[0],status:'lost',confirmedDeathOperationId:'loss-test',confirmedDeathDay:c.day};
 const depleted={...c,funds:0,operators:[lost,survivor],squadIds:[survivor.id]};
 assert.equal(campaignRecruitBlock(depleted),null);
 const recovered=recruitAndAssignDeploymentMember(depleted,1);
 assert.equal(recovered.funds,0);assert.equal(recovered.squadIds.length,2);
 assert.equal(recovered.operators.at(-1).loadout.slots.primary,'primary-none');
 assert.deepEqual(weaponOwnershipIssues(recovered),[]);assert.deepEqual(recovered.inventory.serializedWeapons,[]);
});
test('CP2 a failed response does not earn a milestone or revoke authorization',()=>{
 const c=newDispatchPatrolCareer(812),job=c.contracts.find(k=>k.status==='available');
 const ready={...c,dispatchDepartment:{...c.dispatchDepartment,responses:3,successful:3}};
 const active=acceptContract(ready,job.id);
 const failed=resolveOperation(active,{id:'patrol-failed',contractId:job.id,day:c.day,outcome:'failure',grade:'F',elapsed:30,objective:false,participatingIds:c.squadIds,casualties:[],events:[]});
 assert.equal(failed.dispatchDepartment.successful,3);
 assert.deepEqual(failed.history.at(-1).dispatchProgression.milestones,[]);
 assert.equal(resolveOperation(failed,failed.history.at(-1)),failed);
});
