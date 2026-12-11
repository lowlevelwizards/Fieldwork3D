import test from 'node:test';
import assert from 'node:assert/strict';
import {physicalTruth,failingTests} from '../scripts/verification/core-physical-parity.mjs';
const report=()=>({ticks:2700,rows:[{seed:1,modes:['entry','authored'].map(mode=>({mode,operators:Array.from({length:4},(_,i)=>({id:String(i),arrived:true,position:{x:i,y:1}}))}))}],summary:{physicalArrivals:8},routeQualitySummary:{searches:12,cpuMs:20}});
test('CORE physical comparison rejects changed actor truth but excludes host timing',()=>{const a=report(),b=report();b.routeQualitySummary.cpuMs=200;assert.deepEqual(physicalTruth(a,1),physicalTruth(b,1));b.rows[0].modes[0].operators[0].position.x=1;assert.notDeepEqual(physicalTruth(a,1),physicalTruth(b,1));b.rows[0].modes[0].operators.pop();assert.throws(()=>physicalTruth(b,1));});
test('CORE failed test names are retained instead of silently accepted',()=>{assert.deepEqual(failingTests('not ok 2 - two\nok 3 - three\nnot ok 1 - one\n'),['one','two']);});
