import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,readCampaign,acceptContract,resolveOperation,standDownCampaignDay,purchaseFlash} from '../src/campaign-state.ts';
import {operationsAuthorization} from '../src/operations-content-policy.ts';
import {commandRewardChanges} from '../src/operations-command-rewards.ts';
const allows=(c,kind,id)=>operationsAuthorization(c,kind,id)?.allowed;
function play(c,i,score=85){
 const job=c.contracts.find(row=>row.status==='available'&&row.deadline>=c.day&&!row.recoveryOperatorId);
 assert.ok(job,'available operation');
 const committed=acceptContract(c,job.id);
 assert.equal(committed.activeContractId,job.id);
 const report={id:'trickle-'+i,contractId:job.id,day:c.day,outcome:'success',objective:true,operationScore:score,
  grade:score===75?'C':'B',elapsed:100,participatingIds:[...c.squadIds],casualties:[],events:[],extractedIds:[...c.squadIds]};
 const next=resolveOperation(committed,report);
 assert.equal(resolveOperation(next,report),next,'cannot double-settle a reward');
 return next;
}
test('both Operations forces authorize one distinct early reward per successful mission, not a stock issue',()=>{
 for(const force of ['western','eastern'])for(const score of [75,85]){
  let c=newOperationsCampaign(515,force);
  const expected=['web-light','field-trousers','flash','carrier',force==='western'?'camo-west':'camo-east','sling','optic','smoke','frag','door-wedge'];
  assert.equal(allows(c,'field','flashbang'),false);
  for(const [i,reward] of expected.entries()){
   c=play(c,i,score);
   const last=c.history.at(-1);
   const changes=commandRewardChanges(last.commandReceipt.before.catalog,last.commandReceipt.after.catalog);
   assert.deepEqual(changes.map(x=>x.id),[reward]);
   assert.ok(changes[0].items.every(([kind,id])=>allows(c,kind,id)));
   assert.equal(last.routineAllocation?.sample,undefined);
   assert.equal(allows(c,'equipment','tactical-flash'),i>=2);
   assert.equal(allows(c,'field','flashbang'),i>=2);
   assert.equal(allows(c,'equipment','armor-carrier'),i>=3);
   assert.equal(allows(c,'field','frag'),i>=8);
   c=readCampaign(JSON.stringify(c));
   assert.ok(c,'valid saved operation '+(i+1)+' for '+force);
  }
 }
});
test('established saves keep tier entitlements, receive no migration receipt, and only one subsequent unlock',()=>{
 for(const force of ['western','eastern']){
  const seed=newOperationsCampaign(515,force);
  let c={...seed,day:11,operationsSuccessfulCount:9,command:{version:1,profile:'operations',tier:3,merit:66,confidence:78}};
  c=readCampaign(JSON.stringify(c));assert.ok(c);
  assert.equal(c.command.catalog,undefined);assert.equal(c.history.length,0);
  assert.equal(allows(c,'equipment','armor-carrier'),true);
  assert.equal(allows(c,'weapon-preset',force==='western'?'ar-m4a1':'ak-ak74m'),true);
  const stood=standDownCampaignDay(c);assert.equal(stood.command.catalog,undefined);
  const next=play(stood,20);
  assert.equal(next.command.catalog.baseline,3);
  const last=next.history.at(-1);
  assert.equal(commandRewardChanges(last.commandReceipt.before.catalog,last.commandReceipt.after.catalog).length,1);
  assert.equal(last.routineAllocation?.sample,undefined);
  assert.equal(allows(next,'equipment','armor-carrier'),true);
  assert.ok(readCampaign(JSON.stringify(next)));
 }
});

import {commandUnlockOperator,commandUnlockPurpose,commandUnlockTarget,latestCommandUnlocks} from '../src/ui/campaign/command-unlocks.ts';
test('new authorization explains capability and uses actual campaign fit and stock',()=>{
 let c=play(newOperationsCampaign(515,'western'),1);
 const reward=latestCommandUnlocks(c)[0];
 const person=()=>c.operators.find(o=>o.id===c.squadIds[0]);
 const light=commandUnlockTarget(reward);
 assert.match(commandUnlockPurpose(reward),/without occupying a hand/);
 const raw=JSON.stringify(c);
 const slot=commandUnlockOperator(c,person(),light,'unified');
 assert.equal(slot.focus,'light');
 assert.equal(slot.enabled,true);
 assert.match(slot.label,/Replaces/);
 assert.equal(JSON.stringify(c),raw,'Review must not perform a purchase or issue');
 c=play(c,2);
 assert.equal(commandUnlockTarget(latestCommandUnlocks(c)[0]),undefined);
 c=play(c,3);
 const flash=commandUnlockTarget(latestCommandUnlocks(c)[0]);
 assert.equal(commandUnlockOperator(c,person(),flash,'unified').enabled,false);
 c=purchaseFlash(c);
 const issue=commandUnlockOperator(c,person(),flash,'unified');
 assert.equal(issue.enabled,true);
 assert.equal(issue.focus,'field:flashbang');
 const noReward={...c,history:[...c.history,{id:'without-reward'}]};
 assert.deepEqual(latestCommandUnlocks(noReward),[]);
 assert.equal(latestCommandUnlocks(noReward,true)[0].id,'flash');
 const locked={...c,activeContractId:'running'};
 assert.equal(commandUnlockOperator(locked,person(),flash,'unified').enabled,false);
});
