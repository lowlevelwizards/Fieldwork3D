import test from 'node:test';
import assert from 'node:assert/strict';
import {controlledJourney,personnelProbe,objectiveJourney,markerProbe,runner} from '../scripts/audit-ut8-gameplay.mjs';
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

import {shieldProbe,medicalProbe,inspectionProbe,wedgeProbe} from '../scripts/verification/ut8-utility-fixtures.mjs';
test('UT8 both issued shield models preserve one object and condition over actual lifecycle',()=>{
 for(const model of ['compact','heavy']){
  const row=shieldProbe(runner,model),o=row.observed;
  assert.ok(o.initial>0,JSON.stringify(o));
  assert.equal(o.initial,o.remaining);
  assert.deepEqual(o.transitions.map(t=>t.accepted),[false,true,true,true,true],JSON.stringify(o));
  assert.deepEqual(o.transitions.map(t=>t.after),['ready','lowered','grounded','lowered','ready'],JSON.stringify(o));
  assert.deepEqual(o.transitions.map(t=>t.ground),[false,false,true,false,false]);
  assert.ok(o.transitions.every(t=>t.remainingOrders===0));
 }
});
test('UT8 medical treatment consumes one actual item and does not invent healing or repeat expenditure',()=>{
 const row=medicalProbe(runner),o=row.observed;
 assert.equal(o.initial,1);assert.equal(o.accepted,true,JSON.stringify(o));
 assert.equal(o.stabilized,true);assert.equal(o.remaining,0);assert.equal(o.duplicate,false);
 assert.ok(o.healthAfter<=o.healthBefore);
 assert.ok(row.report.receipts.some(x=>x.id==='tourniquet'&&x.kind==='spent'&&x.quantity===1));
});
test('UT8 inspection emits a bounded author-owned clue without spending a field item or opening the fixture',()=>{
 const row=inspectionProbe(runner),o=row.observed;
 assert.equal(o.accepted,true,JSON.stringify(o));
 assert.ok(o.report,JSON.stringify(row.report.orders));
 assert.equal(o.report.authorId,'rook');
 assert.equal(o.doorChanged,false);
 assert.ok(['INTERIOR SPACE','CIRCULATION SPACE','UNCLASSIFIED'].includes(o.report.clue));
 assert.deepEqual(row.report.receipts,[]);
});
test('UT8 wedge placement and recovery conserve the original issued object',()=>{
 const row=wedgeProbe(runner),o=row.observed;
 assert.equal(o.initial,1);
 assert.equal(o.placed,true,JSON.stringify(o));
 assert.equal(o.afterPlacement,0,JSON.stringify(o));assert.equal(o.wedged,true);
 assert.equal(o.recovered,true);assert.equal(o.remaining,1);assert.equal(o.stillWedged,false);
 assert.ok(row.report.receipts.some(x=>x.id==='wedge'&&x.kind==='spent'&&x.quantity===1));
 assert.ok(row.report.receipts.some(x=>x.id==='wedge'&&x.kind==='recovered'&&x.quantity===1));
});
