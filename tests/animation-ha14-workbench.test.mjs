import test from 'node:test';
import assert from 'node:assert/strict';
import {isolateWorkbenchPose,advanceWorkbenchClock} from '../src/operator-workbench-choreography.ts';
const pose=(n)=>({version:1,weapon:'carbine',preset:'ar-m4a1',targets:Object.fromEntries(['stock','supportShoulder','supportHand','supportElbow','firingShoulder','firingHand','firingElbow'].map(key=>[key,[n,n,n]])),torso:[n,n,n],weaponRotation:[n,n,n]});
test('HA14 isolation leaves other channels and both source poses intact',()=>{
 const a=pose(1),b=pose(2),before=JSON.stringify([a,b]);
 const shown=isolateWorkbenchPose(a,b,'support');
 assert.deepEqual(shown.targets.supportHand,[2,2,2]);
 assert.deepEqual(shown.targets.firingHand,[1,1,1]);
 shown.targets.supportHand[0]=3;
 assert.equal(JSON.stringify([a,b]),before);
 assert.deepEqual(isolateWorkbenchPose(a,b,'weapon').targets.stock,[2,2,2]);
 assert.deepEqual(isolateWorkbenchPose(a,b,'torso').torso,[2,2,2]);
 assert.throws(()=>isolateWorkbenchPose(a,{...b,preset:'other'},'all'));
});
test('HA14 timeline clamps, loops and rejects invalid clock inputs',()=>{
 assert.equal(advanceWorkbenchClock(.75,.5,1,false),1);
 assert.equal(advanceWorkbenchClock(.75,.5,1,true),.25);
 assert.equal(advanceWorkbenchClock(0,-1,1,false),0);
 assert.equal(advanceWorkbenchClock(0,NaN,1,true),0);
});

import {mirrorWorkbenchBodyClip} from '../src/operator-workbench-choreography.ts';
import {compileBodyChoreography} from '../src/breach-body-choreography.ts';
test('HA14 mirrored clips preserve dense keys, timing and contact metadata',()=>{
 const clip=compileBodyChoreography({version:1,format:'fieldwork-body-choreography',id:'mirror',mode:'additive',duration:1,timing:{kind:'contact-phase',phase:'swinging'},mask:['kneeLeftForward','torsoSide'],keys:[{at:0,value:{kneeLeftForward:0,torsoSide:0}},{at:1,value:{kneeLeftForward:.2,torsoSide:.1}}],markers:[{at:.5,kind:'contact',name:'swing'}]});
 const mirrored=mirrorWorkbenchBodyClip(clip);
 assert.equal(mirrored.keys[1].value.kneeRightForward,.2);
 assert.equal(mirrored.keys[1].value.torsoSide,-.1);
 assert.deepEqual(mirrored.markers,clip.markers);
 assert.deepEqual(mirrorWorkbenchBodyClip(mirrored).keys,clip.keys);
});

import {feasibleWorkbenchHipOffset} from '../src/breach-authored-posture.ts';
test('HA14 pelvis preview accepts only finite, reach-safe coupled shifts',()=>{
 const hip={x:0,y:19,z:0},ankles=[{x:0,y:1,z:-3},{x:0,y:1,z:3}];
 const q=feasibleWorkbenchHipOffset(hip,ankles,{x:.2,y:-.2,z:.1});
 assert.ok(q.x>=0&&q.x<=.2&&q.y>=-.2&&q.y<=0&&q.z>=0&&q.z<=.1);
 assert.deepEqual(feasibleWorkbenchHipOffset(hip,ankles,{x:NaN,y:1,z:0}),{x:0,y:0,z:0});
});
