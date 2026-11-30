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
