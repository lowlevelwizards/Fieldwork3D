import test from 'node:test';
import assert from 'node:assert/strict';
import {controlledJourney,personnelProbe,objectiveJourney,markerProbe} from '../scripts/audit-ut8-gameplay.mjs';
test('UT8 controlled Quick Play objective and exit use actual fixed-step session',()=>{
 const row=controlledJourney();
 assert.equal(row.report.phase,'won',JSON.stringify({attempts:row.report.attempts,orders:row.report.orders,pending:row.report.pending}));
 assert.equal(row.report.missionResult.outcome.objectiveSecured,true);
 assert.ok(row.report.ticks>0);
 assert.equal(row.continuation.kind,'roster');
 assert.ok(row.report.replay.frames>0);
});
test('UT8 Dispatch handover and career continuation are distinct from physical extraction',()=>{
 const row=controlledJourney('dispatch');
 assert.equal(row.report.phase,'won');
 assert.equal(row.report.missionResult.handover,true);
 assert.equal(row.continuation?.kind,'campaign-domain-probe');
 assert.equal(row.continuation?.activeAfter,null);
 assert.equal(row.continuation?.saveReadable,true);
});
test('UT8 real personnel interaction never invents a consumable receipt',()=>{
 const row=personnelProbe();
 assert.equal(row.observed.restrained,true);
 assert.ok(row.observed.events.some(e=>e.action==='civilian-restrained'));
 assert.ok(!row.report.receipts.some(e=>e.id==='zip-tie'));
});

test('UT8 successful single-operator exit retains explicit living left-behind evidence',()=>{
 const row=controlledJourney();
 assert.equal(row.report.accountability.extracted.length,1);
 assert.equal(row.report.accountability.livingLeftBehind.length,3);
 assert.equal(row.report.accountability.deceased.length,0);
});
test('UT8 controlled objective journeys exercise actual hold, rescue and capture transitions',()=>{
 for(const kind of ['hold','rescue','capture']){
  const row=objectiveJourney(kind);
  assert.equal(row.report.phase,'won',JSON.stringify({kind,attempts:row.report.attempts,orders:row.report.orders,observed:row.observed,pending:row.report.pending}));
  assert.ok(row.report.stageTransitions.some(s=>s.mission==='extract'),kind);
  assert.equal(row.report.stageTransitions.at(-1).mission,'done',kind);
  assert.equal(row.report.missionResult.outcome.objectiveSecured,true,kind);
 }
});
test('UT8 actual marker opportunity consumes exactly one issued item, records receipt and rejects depletion',()=>{
 const row=markerProbe();
 assert.equal(row.observed.initial,1);
 assert.equal(row.observed.remaining,0);
 assert.equal(row.observed.markers,1);
 assert.ok(row.report.receipts.some(x=>x.id==='chem-light'&&x.kind==='spent'&&x.quantity===1));
 assert.equal(row.report.attempts.find(x=>x.label==='depleted-marker').accepted,false);
});
