import test from 'node:test';
import assert from 'node:assert/strict';
import {runtimeCadence} from '../src/breach-runtime-activity.ts';
import {createBreachAppFlow} from '../src/breach-app-flow.ts';
const idle={hidden:false,legacy:false,mode:'idle',studio:false,briefingHeld:false,photo:false,photoDirty:false,replayPlaying:false,capture:false,interactive:false,settling:false,terminal:false,freeReplay:false,motion:false};
test('B1 activity respects authoritative live, playback, capture and diagnostic work',()=>{
 for(const x of [{mode:'live'},{mode:'replay',replayPlaying:true},{capture:true},{legacy:true},{interactive:true},{motion:true}])assert.equal(runtimeCadence({...idle,...x}),'full');
 for(const x of [{mode:'suspended'},{studio:true},{briefingHeld:true},{photo:true},{terminal:true},{freeReplay:true},{hidden:true,mode:'live'}])assert.equal(runtimeCadence({...idle,...x}),'sleep');
 assert.equal(runtimeCadence({...idle,studio:true,mode:'live'}),'full');
 assert.equal(runtimeCadence({...idle,photo:true,photoDirty:true}),'full');
 assert.equal(runtimeCadence({...idle,terminal:true,settling:true}),'bounded');
 assert.equal(runtimeCadence({...idle,freeReplay:true,motion:true}),'full');
 assert.equal(runtimeCadence(idle),'bounded','authored idle motion remains');
});
test('B1 app flow publishes real state transitions, not repeated observation',()=>{
 let wakes=0;const flow=createBreachAppFlow('menu',()=>wakes++);
 flow.setMode('menu');assert.equal(wakes,0);
 flow.setMode('quick');flow.missionMounted();flow.briefingVisibility(true);const before=wakes;
 flow.briefingVisibility(true);flow.observePhase('planning');assert.equal(wakes,before);
 flow.briefingVisibility(false);assert.equal(wakes,before+1);
 flow.observePhase('running');assert.equal(wakes,before+1);
 flow.observePhase('won');assert.equal(wakes,before+2);
});
