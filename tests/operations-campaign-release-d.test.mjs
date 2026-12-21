import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,readCampaign,acceptContract,resolveOperation,standDownCampaignDay,hireRecruit,assignOperatorToSlot,removeDeploymentMember,purchaseAmmo,purchaseMedical,buyCatalogWeapon} from '../src/campaign-state.ts';
import {operationsTier,operationsSuccessful,operationsAuthorization} from '../src/operations-content-policy.ts';
import {campaignDeploymentCapacity,rosterCapacity} from '../src/campaign-personnel-readiness.ts';
import {COMMAND_PROFILES,initialCommandState,settleCommand,validCommandReceipt,commandCapacity} from '../src/career-command-policy.ts';
import {assessOperation,OPERATION_KINDS} from '../src/breach-operations.ts';
import {operationGrade,GRADE_CONSEQUENCES} from '../src/breach-operation-grade.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {newSession,team} from '../src/breach-game.ts';
const report=(c,k,score=85,success=true,extra={})=>({id:'d-'+k.id,contractId:k.id,day:c.day,outcome:success?'success':'failure',grade:operationGrade(score),operationScore:score,elapsed:100,participatingIds:[...c.squadIds],casualties:[],objective:success,events:[],extractedIds:[...c.squadIds],commandEvidence:{version:1,playerCivilianDown:0,restrainedPersonImpacts:0},...extra});
const available=c=>c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day&&!k.recoveryOperatorId);
const resolve=(c,score=85,success=true,extra={})=>{
 const k=available(c);assert.ok(k,'viable order day '+c.day);
 const accepted=acceptContract(c,k.id);assert.equal(accepted.activeContractId,k.id);
 const r=report(accepted,k,score,success,extra);
 const next=resolveOperation(accepted,r);
 assert.equal(next.activeContractId,null);assert.equal(resolveOperation(next,r),next);
 const receipt=next.history.at(-1).commandReceipt;
 assert.ok(validCommandReceipt(receipt,next.history.at(-1)));
 assert.equal(next.funds-c.funds,receipt.net);
 return next;
};
test('D2: detachment assessment uses shared score engine with meaningful exceptional and casualty limits',()=>{
 for(const kind of OPERATION_KINDS){
  const base={assessmentVersion:2,performanceProfile:'detachment',outcome:'success',kind,elapsed:100,casualties:0,teamSize:4,shots:3,hits:2,objective:true};
  const clean=assessOperation(base,true);assert.ok(clean.score<=93&&clean.score>=80,kind);
  assert.equal(clean.scoreComponents.reduce((n,c)=>n+c.amount,0),clean.score);
  const injury=assessOperation({...base,casualties:1,evacuatedCasualties:1});assert.ok(injury.score<=89);
  const harm=assessOperation({...base,civilianPlayerDown:1,civilianTotal:1});assert.ok(harm.score<=54);
  const failure=assessOperation({...base,outcome:'failure',objective:false,disposition:'withdrawn'});assert.ok(failure.score<=69);
  const exceptional=assessOperation({...base,recoveredIntel:1,evidenceAvailable:1,surrenderedTotal:2,unsecuredSurrenders:0});assert.ok(exceptional.score>=clean.score);
  const noFarm=assessOperation({...base,careEpisodes:4,promptCareEpisodes:4});assert.ok(noFarm.score<=93);
 }
});
test('D2–D4: grade maps to verified command effects and actual funding; no fake merit or duplicate rewards',()=>{
 for(const [score,grade] of [[98,'S'],[93,'A'],[85,'B'],[75,'C'],[60,'D'],[50,'F']]){
  const c=newOperationsCampaign(512,'western'),k=available(c),r=report(c,k,score);
  const settled=settleCommand(c.command,0,k,r);
  assert.equal(settled.receipt.net,Math.round(k.reward*COMMAND_PROFILES.operations.payout[grade]/100));
  assert.equal(settled.receipt.confidenceDelta,GRADE_CONSEQUENCES[grade].standing);
  assert.equal(settled.receipt.meritDelta,GRADE_CONSEQUENCES[grade].merit);
  const next=resolve(c,score);assert.deepEqual(next.command,settled.state);
 }
 let c=newOperationsCampaign(513,'eastern');
 c=resolve(c,50,false);assert.equal(c.history.at(-1).commandReceipt.net,0);
 const k=available(c),r=report(c,k,60,false,{disposition:'withdrawn',casualties:[c.squadIds[0]],evacuatedIds:[c.squadIds[0]]});
 const withdrawal=settleCommand(c.command,operationsSuccessful(c),k,r);assert.equal(withdrawal.receipt.recoverySupport,Math.round(k.reward*.2));
 const forgedCount=settleCommand(c.command,0,k,{...r,casualties:[],evacuatedIds:[],intelRecovered:5});assert.equal(forgedCount.receipt.net,0);
 const harm=settleCommand(c.command,0,k,report(c,k,50,true,{commandEvidence:{version:1,playerCivilianDown:1,restrainedPersonImpacts:0}}));assert.equal(harm.receipt.confidenceDelta,-16);assert.equal(harm.receipt.meritDelta,-12);
 const legacy=report(c,k);delete legacy.operationScore;
 const unscored=settleCommand(c.command,0,k,legacy);assert.equal(unscored.receipt.verified,false);assert.equal(unscored.receipt.meritDelta,0);assert.equal(unscored.receipt.net,k.reward);
 assert.equal(standDownCampaignDay(c).command,c.command);
});
test('D3–D5: B-grade service cadence, sequential authorization, larger roster and equipment gates',()=>{
 let c=newOperationsCampaign(515,'western');
 for(let i=1;i<=39;i++){
  c=resolve(c);
  assert.equal(operationsTier(c),[0,4,9,17,27,39].filter(x=>i>=x).length);
  assert.equal(campaignDeploymentCapacity(c),commandCapacity(c.command).deployment);
  if(i===9)assert.equal(operationsAuthorization(c,'weapon-preset','ar-m4a1').allowed,false,'Command capacity no longer authorizes a chapter of gear');
 }
 assert.equal(campaignDeploymentCapacity(c),8);assert.equal(rosterCapacity(c),12);
 for(let i=0;i<4;i++){
  const next=hireRecruit(c);assert.equal(next.operators.length,c.operators.length+1);c=next;
  c=assignOperatorToSlot(c,c.squadIds.length,c.operators.at(-1).id);
 }
 assert.equal(c.squadIds.length,8);assert.deepEqual(weaponOwnershipIssues(c),[]);
 assert.ok(readCampaign(JSON.stringify(c)));
 const failed=resolve(c,40,false);
 assert.equal(failed.command.tier,6);assert.equal(campaignDeploymentCapacity(failed),8);
 assert.ok(readCampaign(JSON.stringify(failed)));
 const stood=standDownCampaignDay(failed);assert.deepEqual(stood.command,failed.command);
});
test('D4: prior conventional saves grandfather earned access without historical rewards; invalid receipts fail closed',()=>{
 let old=newOperationsCampaign(516,'eastern');delete old.command;
 old={...old,day:20,operationsSuccessfulCount:17};
 const migrated=readCampaign(JSON.stringify(old));assert.ok(migrated);
 assert.equal(migrated.command.tier,4);assert.equal(migrated.command.confidence,50);assert.equal(migrated.funds,old.funds);
 assert.equal(migrated.command.merit,119);assert.deepEqual(migrated.history,old.history);
 let c=resolve(standDownCampaignDay(migrated),93);
 assert.ok(readCampaign(JSON.stringify(c)));
 const corrupted=structuredClone(c);corrupted.history.at(-1).commandReceipt.net+=1;
 assert.equal(readCampaign(JSON.stringify(corrupted)),null);
 assert.equal(readCampaign(JSON.stringify({...c,command:{...c.command,confidence:101}})),null);
 const rotated={...c,history:[]};assert.equal(readCampaign(JSON.stringify(rotated)).command.tier,c.command.tier);
});
test('D7: 64-operation paired career simulations for strong, typical, struggling and mixed performance',()=>{
 const policies={strong:i=>[93,true],typical:i=>[85,true],struggling:i=>i%5===0?[48,false]:[75,true],mixed:i=>i%7===0?[48,false]:i%3===0?[75,true]:[93,true]};
 for(const force of ['western','eastern'])for(const [name,policy] of Object.entries(policies)){
  let c=newOperationsCampaign(617,force);
  for(let i=0;i<64;i++){
   const [score,success]=policy(i),prior=c;
   c=resolve(c,score,success);
   assert.ok(c.command.tier>=prior.command.tier&&c.command.tier<=prior.command.tier+1);
   assert.ok(c.command.confidence>=0&&c.command.confidence<=100&&c.command.merit>=0&&c.funds>=0);
   if(i%7===0){c=purchaseAmmo(c);c=purchaseMedical(c);}
   if(i%12===0){const before=c;c=standDownCampaignDay(c);assert.equal(c.funds,before.funds);assert.deepEqual(c.command,before.command);}
   if(i%8===0){const saved=readCampaign(JSON.stringify(c));assert.ok(saved,force+' '+name+' '+i);c=saved;}
   assert.ok(c.contracts.some(k=>k.status==='available'&&k.deadline>=c.day));
   assert.deepEqual(weaponOwnershipIssues(c),[]);
  }
  if(name==='strong'||name==='typical')assert.equal(c.command.tier,6);
  if(name==='struggling')assert.ok(c.command.tier<6);
 }
});
test('D5: existing deployment engine stages every authorized team size up to eight',()=>{
 for(let count=4;count<=8;count++){
  const s=newSession(0,32331,'floor-plan','standard','clear',undefined,{forceContext:'military',operationsOpposition:'eastern',hostileLimit:4},count);
  assert.equal(team(s).length,count);
  assert.equal(new Set(team(s).map(x=>x.id)).size,count);
  assert.equal(new Set(team(s).map(x=>x.p.x+':'+x.p.y)).size,count);
 }
});
