import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Object3D,Quaternion,Vector3} from 'three';
import {alignPrimaryShotFit,primaryShotPose} from '../src/breach-shot-pose.ts';
const V=(x,y,z)=>new Vector3(x,y,z);
const shot={start:{x:26,y:5},muzzleHeight:34,shotYaw:.25,rayPitch:-.13,age:0};

test('fresh primary pose follows the filmed event, then releases without inventing legacy or pistol evidence',()=>{
 const first=primaryShotPose(shot,.095);
 assert.deepEqual(first,{x:26,y:34,z:5,yaw:.25,pitch:-.13,weight:1});
 assert.equal(primaryShotPose({...shot,age:1/60},.095).weight,1);
 assert.ok(primaryShotPose({...shot,age:.065},.095).weight<.5);
 assert.equal(primaryShotPose({...shot,age:.095},.095),undefined);
 assert.equal(primaryShotPose({...shot,age:-.01},.095),undefined);
 assert.equal(primaryShotPose({...shot,rayPitch:undefined},.095),undefined);
 assert.equal(primaryShotPose({...shot,secondaryWeapon:'glock-g19x'},.095),undefined);
});

test('shot frame solves the bore and both grip targets in the same chest transform',()=>{
 const chest=new Object3D();
 chest.rotation.set(.06,-.21,-.04);chest.position.set(8,29,2);
 const fit={origin:V(2,5,1),rotation:new Euler(.03,.1,0),stock:V(-2,4,1),
   primary:V(5,4,2),support:V(11,4,-1),twoHanded:true,primaryReachable:true,
   handling:'ads',stockError:0,contactError:0};
 const muzzle=V(16,0,0);
 const expected=chest.localToWorld(muzzle.clone().applyEuler(fit.rotation).add(fit.origin)).add(V(1,-1,.5));
 const cue={...primaryShotPose(shot,.095),x:expected.x,y:expected.y,z:expected.z};
 const adjusted=alignPrimaryShotFit(fit,chest,cue,muzzle.x,muzzle.y);
 const actual=chest.localToWorld(muzzle.clone().applyEuler(adjusted.rotation).add(adjusted.origin));
 const actualDirection=V(1,0,0).applyEuler(adjusted.rotation).applyQuaternion(chest.getWorldQuaternion(new Quaternion()));
 assert.ok(actual.distanceTo(expected)<1e-9);
 assert.ok(actualDirection.angleTo(V(Math.cos(cue.yaw)*Math.cos(cue.pitch),
   Math.sin(cue.pitch),Math.sin(cue.yaw)*Math.cos(cue.pitch)))<1e-7);
 for(const key of ['primary','support','stock']){
  assert.ok(Math.abs(adjusted[key].distanceTo(adjusted.origin)-fit[key].distanceTo(fit.origin))<1e-9);
 }
 const far=alignPrimaryShotFit(fit,chest,{...cue,x:expected.x+100},16,0);
 const oldTip=muzzle.clone().applyEuler(fit.rotation).add(fit.origin);
 const newTip=muzzle.clone().applyEuler(far.rotation).add(far.origin);
 assert.ok(oldTip.distanceTo(newTip)<=6.00000001,'stale position does not drag the rig across the room');
 assert.deepEqual(fit.origin.toArray(),[2,5,1]);
});
