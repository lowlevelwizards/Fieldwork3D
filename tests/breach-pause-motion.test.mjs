import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
test('planning retains fixed-step contacts and live direction',()=>{
 const runtime=readFileSync(new URL('../src/breach-runtime-loop.ts',import.meta.url),'utf8');
 const scene=readFileSync(new URL('../src/breach-3d.ts',import.meta.url),'utf8');
 assert.match(runtime,/!replaying\?recorder\.presentation\(/);
 const recorder=readFileSync(new URL('../src/breach-replay.ts',import.meta.url),'utf8');
 assert.match(recorder,/this\.motion\.presentation\(time,ids,includeDoors,includeChoreography,true\)/);
 assert.match(scene,/liveMotion\?\.travelYaw\[actor\.id\]/);
 assert.match(scene,/liveMotion\?\.feet\[actor\.id\]/);
});
test('paused motion presentation does not schedule new steps',()=>{
 const film=new ReplayMotionRecorder();
 const actor={id:'one',p:{x:120,y:180},velocity:0,heading:0,turning:0,
  posture:'stand',injuryStage:0,health:100,aim:0,pace:'walk',squeeze:false,
  squeezeYaw:0,plan:[],blockedTime:0,nav:[]};
 film.record(0,[actor],[]);
 const n=film.stepEventCount;
 assert.deepEqual(film.presentation(0,['one']),film.presentation(0,['one']));
 assert.deepEqual(film.presentation(0,['one'],false,false,true),film.presentation(0,['one'],false,false,true));
 assert.equal(film.stepEventCount,n);
});