import test from 'node:test';
import assert from 'node:assert/strict';
import {studioContextPose} from '../src/studio/presentation-context.ts';
test('armor, rigs and belts clear the chest; overview and other categories use low ready',()=>{
 for(const slot of ['armor','rig','belt'])assert.equal(studioContextPose(slot),'high');
 for(const slot of [null,'head','primary','backpack','top','legs','feet'])assert.equal(studioContextPose(slot),'low');
});
