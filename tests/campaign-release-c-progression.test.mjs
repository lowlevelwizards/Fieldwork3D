import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {calendarProjection,reconcileDispatchCaseBoard,responseIsQueued} from '../src/dispatch-response-calendar.ts';
import {authorizationReceiptIds,validAuthorizationReceipt} from '../src/dispatch-career-authorizations.ts';
const evidence={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};

test('a clean funded patrol campaign reaches early tactical capabilities without stock grants or save resets',()=>{
 for(const seed of [812,814,921]){
  let c=newDispatchPatrolCareer(seed,false),nonRoutine=0;const earnedAt={};
  for(let i=1;i<=15;i++){
   const board=calendarProjection(c);
   assert.ok(board.open.length<=4);
   assert.ok(board.emergency.length<=1);
   const job=board.actionable.find(k=>k.dispatchCase?.pressure&&k.dispatchCase.careerBand>0)??board.actionable[0];
   assert.ok(job,'available work at '+seed+'/'+i);
   if((job.dispatchCase?.careerBand??0)>0)nonRoutine++;
   const active=acceptContract(c,job.id);
   assert.equal(active.activeContractId,job.id);
   const report={id:'release-c-'+seed+'-'+i,contractId:job.id,day:c.day,outcome:'success',grade:'A',elapsed:60,objective:true,participatingIds:c.squadIds,casualties:[],events:[],dispatchConductEvidence:evidence};
   const next=resolveOperation(active,report);
   assert.equal(resolveOperation(next,report),next);
   assert.equal(next.inventory.serializedWeapons.length,0);
   const receipt=next.history.at(-1).dispatchAuthorization;
   assert.ok(validAuthorizationReceipt(receipt));
   for(const id of authorizationReceiptIds(receipt))earnedAt[id]=i;
   assert.ok(next.dispatchAuthorizations.earned.length-c.dispatchAuthorizations.earned.length<=2);
   for(const old of c.contracts){const retained=next.contracts.find(k=>k.id===old.id);if(retained)assert.deepEqual(retained.dispatchCase,old.dispatchCase);}
   c=readCampaign(JSON.stringify(next));assert.ok(c,'save round trip '+seed+'/'+i);
  }
  assert.ok(earnedAt.shotgun<=5,JSON.stringify(earnedAt));
  assert.ok(earnedAt['team-3']<=6,JSON.stringify(earnedAt));
  assert.ok(earnedAt.smg<=10,JSON.stringify(earnedAt));
  assert.ok(earnedAt.carbine<=15,JSON.stringify(earnedAt));
  assert.ok(nonRoutine>=4,'non-routine opportunities '+nonRoutine);
 }
});
test('assigned windows survive board reconciliation and a free second slot supports varied work',()=>{
 const c=newDispatchPatrolCareer(812,false),base=c.contracts[0];
 const old={...base,id:'carried-routine',graph:undefined,dispatchCase:{...base.dispatchCase,careerBand:0},responseTiming:'planned',offeredDay:4,deadline:8};
 const varied={...old,id:'queued-varied',dispatchCase:{...old.dispatchCase,careerBand:2},offeredDay:5,deadline:8,dispatchQueueDays:3};
 const next=reconcileDispatchCaseBoard({...c,day:5,contracts:[old,varied]});
 const board=calendarProjection(next);
 assert.ok(board.actionable.some(k=>k.id===old.id&&k.deadline===8&&!responseIsQueued(k)));
 assert.ok(board.actionable.some(k=>k.id===varied.id&&!responseIsQueued(k)));
});
