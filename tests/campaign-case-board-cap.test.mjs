import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,standDownCampaignDay} from '../src/campaign-state.ts';
import {calendarProjection,reconcileDispatchCaseBoard,responseIsQueued,transferResponse} from '../src/dispatch-response-calendar.ts';
const assertBoard=c=>{const p=calendarProjection(c);assert.ok(p.open.length<=3+Number(p.emergency.length>0));assert.ok(p.emergency.length<=1);assert.ok(p.open.filter(k=>k.responseTiming!=='immediate').length<=3);};
test('overbooked board keeps three regular and one emergency; pending not deployable or expired',()=>{
 const c=newDispatchPatrolCareer(722);const base=c.contracts[0];
 const extra=Array.from({length:5},(_,i)=>({...base,id:'extra-'+i,graph:undefined,narrative:undefined,responseTiming:i===0?'immediate':'planned',offeredDay:c.day,deadline:c.day+(i===0?0:3)}));
 const next=reconcileDispatchCaseBoard({...c,contracts:[...c.contracts,...extra]});assertBoard(next);
 const q=next.contracts.find(responseIsQueued);assert.ok(q);assert.equal(acceptContract(next,q.id),next);assert.equal(transferResponse(next,q.id),next);
 const reopened=standDownCampaignDay(next);assertBoard(reopened);assert.ok(reopened.contracts.some(k=>k.id===q.id&&k.status==='available'));
});
test('seeded patrol boards stay bounded and retain available work across settlements',()=>{
 for(const seed of [812,814,921]){let c=newDispatchPatrolCareer(seed);for(let i=0;i<25;i++){
  assertBoard(c);const job=calendarProjection(c).actionable[0];assert.ok(job);
  const active=acceptContract(c,job.id);assert.equal(active.activeContractId,job.id);
  const r={id:'board-'+seed+'-'+i,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:40,participatingIds:c.squadIds,casualties:[],objective:true,events:[]};
  const done=resolveOperation(active,r);assertBoard(done);assert.equal(resolveOperation(done,r),done);c=readCampaign(JSON.stringify(done));assert.ok(c);
 }}
});
