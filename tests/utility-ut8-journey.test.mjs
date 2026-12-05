import test from 'node:test';
import assert from 'node:assert/strict';
import {controlledJourney,personnelProbe} from '../scripts/audit-ut8-gameplay.mjs';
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
