import test from 'node:test';
import assert from 'node:assert/strict';
import {studioContextPose,studioEquipEnvelope} from '../src/studio/presentation-context.ts';
test('armor, rigs and belts clear the chest; overview and other categories use low ready',()=>{
 for(const slot of ['armor','rig','belt'])assert.equal(studioContextPose(slot),'high');
 for(const slot of [null,'head','primary','backpack','top','legs','feet'])assert.equal(studioContextPose(slot),'low');
});

test('equip offsets settle exactly and gaze stays bounded',()=>{
 assert.equal(studioEquipEnvelope(0).pop,1);assert.equal(studioEquipEnvelope(0).gaze,0);
 for(let i=0;i<140;i++){const m=studioEquipEnvelope(i/100);assert.ok(Math.abs(m.pop)<=1&&m.gaze>=0&&m.gaze<=1);}
 assert.deepEqual(studioEquipEnvelope(2),{pop:0,gaze:0,done:true});
});
