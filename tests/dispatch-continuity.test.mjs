import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {dispatchContinuity,recordedOperationTitle} from '../src/briefing/dispatch-continuity.ts';

test('F1: prior operation identity and only the receipt authorizing a branch survive reload',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const next=resolveOperation(active,{id:'f-source',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:60,
  participatingIds:c.squadIds,casualties:[],objective:true,events:[],
  recoveredEvidence:[{id:'f-records',kind:'documents',model:'folder'},{id:'f-contact',kind:'communications',model:'phone'}]});
 const linked=next.contracts.find(x=>x.graph?.sources.some(s=>s.receiptId));
 assert.ok(linked);
 const links=dispatchContinuity(next,linked),verified=links.find(x=>x.provenance==='verified');
 assert.ok(verified);assert.equal(verified.title,k.narrative.title);
 assert.ok(verified.evidenceSummary);
 assert.doesNotMatch(verified.evidenceSummary,verified.trigger==='records'?/phone/:/folder/);
 const restored=readCampaign(JSON.stringify(next));assert.ok(restored);
 assert.deepEqual(dispatchContinuity(restored,linked),links);
 const report=next.history.find(r=>r.contractId===k.id);
 assert.equal(recordedOperationTitle({...next,contracts:[]},report),k.narrative.title);
 const unavailable=dispatchContinuity({...next,history:[]},linked);
 assert.ok(unavailable.every(l=>l.provenance==='unavailable'&&l.outcome==='unrecorded'&&!l.evidenceSummary));
 assert.equal(dispatchContinuity({...next,rules:undefined},linked).length,0);
});

test('F1: unrelated recovered evidence cannot authorize a graph report',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const next=resolveOperation(active,{id:'f-source-2',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:60,
  participatingIds:c.squadIds,casualties:[],objective:true,events:[],
  recoveredEvidence:[{id:'f-records',kind:'documents'},{id:'f-contact',kind:'communications'}]});
 const linked=next.contracts.find(x=>x.graph?.sources.some(s=>s.receiptId));
 assert.ok(linked);
 const missing={...next,history:next.history.map(r=>({...r,recoveredEvidence:[{id:'unrelated',kind:'documents'}]}))};
 const before=JSON.stringify(missing);
 assert.ok(dispatchContinuity(missing,linked).every(l=>l.provenance==='unavailable'&&!l.evidenceSummary));
 assert.equal(JSON.stringify(missing),before);
});
