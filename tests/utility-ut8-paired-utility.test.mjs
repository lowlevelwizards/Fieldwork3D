import test from 'node:test';
import assert from 'node:assert/strict';
import {runner} from '../scripts/audit-ut8-gameplay.mjs';
import {pairedMedicalProbe,pairedInspectionProbe} from '../scripts/verification/ut8-utility-fixtures.mjs';
test('matched fictional medical probe uses same clock and preserves actual receipt and condition outcome',()=>{
 const {rows:[control,issued],horizonTicks}=pairedMedicalProbe(runner);
 assert.equal(control.report.ticks,horizonTicks);assert.equal(issued.report.ticks,horizonTicks);
 assert.deepEqual(control.before,issued.before);assert.equal(issued.accepted,true);
 assert.equal(control.after.stabilized,false);assert.equal(issued.after.stabilized,true);
 assert.ok(issued.after.bloodLoss<control.after.bloodLoss);
 assert.equal(control.after.remaining,1);assert.equal(issued.after.remaining,0);
 assert.equal(control.report.issues.length,0);assert.equal(issued.report.issues.length,0);
});
test('matched inspection adds bounded report without changing door in identical fixture',()=>{
 const {rows:[control,issued],horizonTicks}=pairedInspectionProbe(runner);
 assert.equal(control.report.ticks,horizonTicks);assert.equal(issued.report.ticks,horizonTicks);
 assert.equal(issued.accepted,true);assert.equal(control.before,issued.before);
 assert.equal(control.after-control.before,0);assert.equal(issued.after-issued.before,1);
 assert.equal(control.doorOpen,false);assert.equal(issued.doorOpen,false);
 assert.equal(control.report.issues.length,0);assert.equal(issued.report.issues.length,0);
});
