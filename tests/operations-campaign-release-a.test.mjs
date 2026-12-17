import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,newCampaign,readCampaign,campaignSquadPresent,assignOperatorToSlot,removeDeploymentMember,hireRecruit,recruitAndAssignDeploymentMember,campaignRecruitCost,acceptContract,resolveOperation,standDownCampaignDay} from '../src/campaign-state.ts';
import {createCampaignRules,campaignEnemyContext} from '../src/campaign-rules.ts';
import {campaignMatchesSlot,campaignSlotKey,commitCampaignToSlot,loadCampaignSlot,loadActiveCampaign,activeCampaignStorageKey} from '../src/campaign-save-slots.ts';
import {campaignDeploymentCapacity,rosterCapacity,campaignDutyPolicy} from '../src/campaign-personnel-readiness.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {projectOperationsSummary} from '../src/ui/campaign/operations-summary.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {newSession,team} from '../src/breach-game.ts';
import {stage1ContactSite} from './fixtures/breach-stage1-contract-runner.mjs';
import {projectOperatorCondition} from '../src/ui/campaign/team-summary.ts';

function storage(){
 const values=new Map();
 return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
}
test('A1/A2: four isolated slots, no implicit migration of rules-only Operations',()=>{
 const s=storage(),legacy=newCampaign(1),custom=newCampaign(2,createCampaignRules('custom')),dispatch=newCampaign(3,createCampaignRules('dispatch')),ops=newOperationsCampaign(4);
 for(const [slot,c] of [['legacy',legacy],['sandbox',custom],['dispatch',dispatch],['operations',ops]])assert.equal(commitCampaignToSlot(c,slot,s),true,slot);
 assert.equal(new Set(['legacy','sandbox','dispatch','operations'].map(campaignSlotKey)).size,4);
 assert.equal(loadActiveCampaign(s).slot,'operations');
 assert.equal(activeCampaignStorageKey(s),campaignSlotKey('operations'));
 for(const [slot,c] of [['legacy',legacy],['sandbox',custom],['dispatch',dispatch],['operations',ops]])assert.equal(loadCampaignSlot(slot,s)?.id,c.id);
 const old=newCampaign(5,createCampaignRules('operations'));
 assert.equal(campaignMatchesSlot(old,'legacy'),true);
 assert.equal(campaignMatchesSlot(old,'operations'),false);
 assert.equal(commitCampaignToSlot(ops,'legacy',s),false);
 assert.equal(commitCampaignToSlot(dispatch,'operations',s),false);
 const original=s.getItem(campaignSlotKey('operations'));
 const broken={...s,setItem:(key,v)=>{if(key==='fieldwork3d.campaign-active-slot.v1')throw Error('blocked');s.setItem(key,v)}};
 assert.equal(commitCampaignToSlot(newOperationsCampaign(6),'operations',broken),false);
 assert.equal(s.getItem(campaignSlotKey('operations')),original);
 assert.equal(readCampaign(JSON.stringify({...ops,operationsProfile:{version:2,id:'light-infantry'}})),null);
 assert.equal(readCampaign(JSON.stringify({...ops,rules:createCampaignRules('custom')})),null);
});
test('A4/A6: deterministic coherent starter, finite reserve and actual ownership',()=>{
 const c=newOperationsCampaign(71);
 assert.deepEqual(newOperationsCampaign(71),c);
 assert.equal(c.operators.length,4);
 assert.equal(c.squadIds.length,4);
 assert.equal(new Set(c.operators.map(o=>o.weapon)).size,1);
 assert.equal(new Set(c.operators.map(o=>o.weaponSerialId)).size,4);
 assert.deepEqual(weaponOwnershipIssues(c),[]);
 assert.equal(c.inventory.serializedWeapons.length,4);
 assert.ok(c.supplies.ammo>0&&Number.isFinite(c.supplies.ammo));
 assert.equal(campaignDeploymentCapacity(c),4);
 assert.equal(rosterCapacity(c),8);
 assert.equal(c.contracts.filter(k=>k.status==='available').length,3);
 assert.equal(campaignEnemyContext('mission',c),'military');
 assert.equal(campaignEnemyContext('menu',c),undefined);
 assert.ok(readCampaign(JSON.stringify(c)));
});
test('A5: team can be reduced, swapped, reinforced; recovery advances without reward',()=>{
 let c=newOperationsCampaign(72);
 const first=c.squadIds[0],second=c.squadIds[1];
 c=assignOperatorToSlot(c,0,second);
 assert.deepEqual(c.squadIds.slice(0,2),[second,first]);
 while(c.squadIds.length>1)c=removeDeploymentMember(c,c.squadIds.at(-1));
 assert.ok(campaignSquadPresent(c));
 assert.equal(projectOperationsSummary(c).attention.some(a=>a.id==='squad'),false);
 assert.equal(removeDeploymentMember(c,c.squadIds[0]),c);
 const hired=hireRecruit(c);
 assert.equal(hired.operators.length,5);
 assert.equal(hired.funds,c.funds-campaignRecruitCost(c));
 assert.equal(hired.operators.at(-1).weapon,c.operators[0].weapon);
 assert.deepEqual(weaponOwnershipIssues(hired),[]);
 c=assignOperatorToSlot(hired,1,hired.operators.at(-1).id);
 assert.equal(c.squadIds.length,2);
 assert.ok(campaignSquadPresent(c));
 const damaged={...c,operators:c.operators.map(o=>o.id===c.squadIds[0]?{...o,recoveryDays:3,injuries:1}:o)};
 assert.equal(campaignSquadPresent(damaged),false);
 const next=standDownCampaignDay(damaged);
 assert.equal(next.day,damaged.day+1);
 assert.equal(next.funds,damaged.funds);
 assert.equal(next.history.length,0);
 assert.equal(next.operators.find(o=>o.id===c.squadIds[0]).recoveryDays,2);
 assert.ok(campaignSquadPresent(next));
 assert.ok(readCampaign(JSON.stringify(next)));
 assert.equal(readCampaign(JSON.stringify({...c,squadIds:[first,first]})),null);
});
test('A6/A8: every supported team size settles exactly once; failure can recover via replacement',()=>{
 for(let n=1;n<=4;n++){
  let c=newOperationsCampaign(100+n);
  while(c.squadIds.length>n)c=removeDeploymentMember(c,c.squadIds.at(-1));
  const job=c.contracts.find(k=>k.status==='available');
  c=acceptContract(c,job.id);
  assert.equal(c.activeContractId,job.id);
  assert.equal(standDownCampaignDay(c),c);
  assert.equal(removeDeploymentMember(c,c.squadIds[0]),c);
  const report={id:'a-'+n,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:80,participatingIds:c.squadIds,casualties:[],objective:true,events:[],extractedIds:c.squadIds};
  const next=resolveOperation(c,report);
  assert.equal(next.activeContractId,null);
  assert.equal(next.history.length,1);
  assert.equal(next.funds,c.funds+job.reward);
  assert.equal(resolveOperation(next,report),next);
  assert.ok(readCampaign(JSON.stringify(next)));
  assert.deepEqual(weaponOwnershipIssues(next),[]);
  if(n===4){
   const dead=resolveOperation(c,{...report,id:'dead',outcome:'failure',objective:false,casualties:c.squadIds,deceasedIds:c.squadIds,extractedIds:[]});
   assert.equal(dead.squadIds.length,0);
   assert.equal(campaignSquadPresent(dead),false);
   const broke={...dead,funds:0};
   const restored=recruitAndAssignDeploymentMember(broke);
   assert.equal(restored.squadIds.length,1);
   assert.ok(campaignSquadPresent(restored));
   assert.ok(readCampaign(JSON.stringify(restored)));
  }
 }
});

test('Operations assigns, briefs and launches restricted operators in existing saves without aftercare records',()=>{
 for(const days of [1,2,3]){
  let c=newOperationsCampaign(272,'western');
  const member=c.operators[0],id=member.id;
  c=removeDeploymentMember(c,id);
  c=readCampaign(JSON.stringify({...c,operators:c.operators.map(o=>o.id===id?{...o,injuries:2,recoveryDays:days}:o)}));
  assert.ok(c);
  const slotted=assignOperatorToSlot(c,0,id);
  assert.equal(slotted!==c,days<=2);
  const savedAssignment={...c,squadIds:[id,...c.squadIds]};
  const contract=savedAssignment.contracts.find(k=>k.status==='available');
  const summary=projectOperationsSummary(savedAssignment);
  assert.equal(campaignSquadPresent(savedAssignment),days<=2);
  assert.equal(summary.ready,days<=2?4:3);
  assert.equal(summary.attention.some(a=>a.id==='squad'),days>2);
  const accepted=acceptContract(savedAssignment,contract.id);
  assert.equal(accepted.activeContractId,days<=2?contract.id:null);
  if(days<=2){
   const site={...stage1ContactSite(),enemies:[]};
   const session=newSession(0,undefined,'full-view','small','intel',site);
   applyCampaignRosterToSession(session,accepted);
   const actor=team(session)[0];
   assert.equal(actor.name,member.callsign);
   assert.equal(actor.injuryStage,1);
   assert.equal(actor.health,3);
   assert.equal(projectOperatorCondition(accepted.operators[0],campaignDutyPolicy(accepted)).deployableDays,0);
   assert.equal(projectOperatorCondition(accepted.operators[0],campaignDutyPolicy(accepted)).label,'RESTRICTED · '+days+'D');
  }
 }
});

test('restricted-duty eligibility does not make a missing or retired operator deployable',()=>{
 const c=newOperationsCampaign(272,'eastern');
 for(const status of ['lost','retired']){
  const roster={...c,operators:c.operators.map((o,i)=>i===0?{...o,recoveryDays:1,status}:o)};
  assert.equal(campaignSquadPresent(roster),false);
 }
});
