import test from 'node:test';import assert from 'node:assert/strict';import {studioOrbitDelta,studioOrbitPitch} from '../src/studio/camera-gesture.ts';
test('horizontal and vertical orbit are independent',()=>{assert.deepEqual(studioOrbitDelta(0,0,100,0),{azimuth:1.2,pitch:0});const vertical=studioOrbitDelta(0,0,0,100);assert.equal(vertical.azimuth,0);assert.ok(Math.abs(vertical.pitch-.9)<1e-8);});
test('vertical travel is bounded away from poles',()=>{assert.ok(studioOrbitPitch(100)<Math.PI/2);assert.ok(studioOrbitPitch(-100)>-Math.PI/2);assert.equal(studioOrbitPitch(NaN),0);});
