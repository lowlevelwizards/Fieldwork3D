import test from 'node:test';
import assert from 'node:assert/strict';
import {studioContextPose,studioEquipEnvelope,studioPoseProgress,nextStudioIdlePose,studioHeadApproach} from '../src/studio/presentation-context.ts';
test('armor, rigs and belts clear the chest; overview and other categories use low ready',()=>{
 for(const slot of ['armor','rig','belt'])assert.equal(studioContextPose(slot),'high');
 for(const slot of [null,'head','primary','backpack','top','legs','feet'])assert.equal(studioContextPose(slot),'low');
});

test('equip offsets settle exactly and gaze stays bounded',()=>{
 assert.equal(studioEquipEnvelope(0).pop,1);assert.equal(studioEquipEnvelope(0).gaze,0);
 for(let i=0;i<140;i++){const m=studioEquipEnvelope(i/100);assert.ok(Math.abs(m.pop)<=1&&m.gaze>=0&&m.gaze<=1);}
 assert.deepEqual(studioEquipEnvelope(2),{pop:0,gaze:0,done:true});
});

test('readiness and sidearm switch use bounded, reversible time samples',()=>{
 assert.equal(studioPoseProgress(0,false),0);assert.equal(studioPoseProgress(.18,false),.5);assert.equal(studioPoseProgress(.34,true),.5);assert.equal(studioPoseProgress(1,true),1);
 assert.deepEqual(['low','ready','high'].map(nextStudioIdlePose),['ready','high','low']);
});

test('head response retargets without overshoot or cumulative offset',()=>{
 let current=0;
 for(let i=0;i<6;i++){const next=studioHeadApproach(current,.3,.033);assert.ok(next>=current&&next<=.3);current=next;}
 for(let i=0;i<10;i++){const next=studioHeadApproach(current,-.2,.033);assert.ok(next<=current&&next>=-.2);current=next;}
 for(let i=0;i<60;i++)current=studioHeadApproach(current,0,.033);
 assert.equal(current,0);
});
