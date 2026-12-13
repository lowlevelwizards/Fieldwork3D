import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPABILITIES,AUTHORIZATION_PRIORITY,authorizationRoadmap,initialAuthorizations,advanceAuthorizations,validAuthorizationState,validAuthorizationReceipt,projectAuthorizations} from '../src/dispatch-career-authorizations.ts';
const good={version:1,score:100,requestedDelta:9,seriousHarm:false,factors:[]};
function simulate(score,limit=100){
 let state=initialAuthorizations();const earnedAt={};
 for(let op=1;op<=limit;op++){
  const projected=projectAuthorizations(state,100);
  const next=advanceAuthorizations(state,{...good,score},{standing:100});
  assert.ok(validAuthorizationState(next.state));assert.ok(validAuthorizationReceipt(next.receipt));
  assert.ok(next.state.earned.length-state.earned.length<=1);
  if(next.receipt.earned){assert.equal(next.receipt.earned,projected.next.id);earnedAt[next.receipt.earned]=op;}
  state=next.state;
 }
 return {state,earnedAt};
}
test('priority covers every capability once without changing the canonical storage order',()=>{
 assert.equal(new Set(AUTHORIZATION_PRIORITY).size,CAPABILITIES.length);
 assert.deepEqual([...AUTHORIZATION_PRIORITY].sort(),CAPABILITIES.map(c=>c.id).sort());
 assert.deepEqual(authorizationRoadmap().map(c=>c.id),AUTHORIZATION_PRIORITY);
});
test('strong clean career reaches the moderated target windows, not an automatic day unlock',()=>{
 const {earnedAt,state}=simulate(100);
 const targets={'shotgun':[4,5],'team-3':[5,6],'smg':[12,14],'team-4':[15,17],'plate':[16,19],'carbine':[19,22],'rifle':[26,29],'night':[30,33]};
 for(const [id,[min,max]] of Object.entries(targets))assert.ok(earnedAt[id]>=min&&earnedAt[id]<=max,id+' earned at '+earnedAt[id]);
 assert.equal(state.earned.length,CAPABILITIES.length);
 const moderate=simulate(85).earnedAt;
 for(const id of Object.keys(targets))assert.ok(moderate[id]>earnedAt[id]);
});
test('existing career rights remain intact and progress is not refunded or fabricated',()=>{
 const old={version:1,earned:CAPABILITIES.slice(0,8).map(c=>c.id),credit:19,legacySuccessful:0};
 assert.ok(validAuthorizationState(old));
 const next=advanceAuthorizations(old,good,{standing:100});
 assert.equal(next.receipt.earned,'smg');
 assert.ok(old.earned.every(id=>next.state.earned.includes(id)));
 assert.ok(validAuthorizationState(next.state));
 assert.ok(validAuthorizationReceipt(next.receipt));
 assert.equal(next.state.credit,10);
 assert.equal(advanceAuthorizations(old,null,{standing:100}).receipt.earned,null);
 assert.equal(advanceAuthorizations(old,{...good,seriousHarm:true},{standing:100}).receipt.earned,null);
 assert.equal(advanceAuthorizations(old,good,{standing:20}).receipt.earned,null);
});

test('legacy migrated team rights do not require a restart or grant stock',()=>{
 const old={version:1,earned:CAPABILITIES.filter(c=>c.team===1||c.id==='shotgun').map(c=>c.id),credit:18,legacySuccessful:3};
 const roundtrip=JSON.parse(JSON.stringify(old));assert.ok(validAuthorizationState(roundtrip));
 const result=advanceAuthorizations(roundtrip,good,{standing:100});
 assert.ok(result.state.earned.includes('team-3'));assert.ok(result.state.earned.includes('shotgun'));
 assert.equal(result.state.legacySuccessful,3);assert.ok(validAuthorizationReceipt(result.receipt));
 assert.equal(result.state.earned.length,roundtrip.earned.length+1);
});
