import test from 'node:test';
import assert from 'node:assert/strict';
import {runner} from '../scripts/audit-ut8-gameplay.mjs';
import {nvgProbe,lightProbe,powerProbe} from '../scripts/verification/ut8-lighting-fixtures.mjs';
test('UT8 both issued NVG models have reversible guarded state and preserve the shared light field',()=>{
 for(const model of ['monocular','dual-tube']){
  const o=nvgProbe(model).observed;
  assert.equal(o.absentRejected,true);assert.equal(o.enabled,true);assert.equal(o.active,true);
  assert.equal(o.replayOn,true);assert.equal(o.disabled,true);assert.equal(o.off,false);
  assert.equal(o.finalRevision,o.rev+2);assert.equal(o.fieldUnchanged,true);
  assert.ok(o.gainSamples[0].issued>o.gainSamples[0].unaided);
  assert.ok(o.gainSamples.at(-1).issued<o.gainSamples.at(-1).unaided);
 }
});
test('UT8 fitted and portable light each own exactly one reversible source',()=>{
 for(const mode of ['mounted','portable']){
  const o=lightProbe(mode).observed;
  assert.equal(o.initial,0);assert.equal(o.absentRejected,true);
  assert.equal(o.enabled,true);assert.equal(o.emitting,true);assert.equal(o.on,1);
  assert.equal(o.replayOn,true);assert.equal(o.disabled,true);assert.equal(o.off,0);
  assert.equal(o.finalRevision,o.rev+2);assert.equal(o.cacheInvalidated,true);
 }
});
test('UT8 circuit and local switch actions commit only on GO and restore once',()=>{
 for(const kind of ['breaker','switch']){
  const o=powerProbe(runner,kind).observed;
  assert.equal(o.accepted,true,JSON.stringify(o));
  assert.equal(o.beforeGo,o.initial);assert.equal(o.beforeGoRevision,o.revision);
  assert.equal(o.changed,!o.initial,JSON.stringify(o));
  assert.equal(o.changedRevision,o.revision+1);assert.equal(o.repeat,false);
  assert.equal(o.restored,true);assert.equal(o.final,o.initial);
  assert.equal(o.finalRevision,o.revision+2);
 }
});
