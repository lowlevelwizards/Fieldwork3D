import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Object3D,Quaternion,Vector3} from 'three';
import {heldRecoveryPitch,heldShotPose} from '../src/breach-shot-pose.ts';
import {fitHeldShot,heldSolidCorrection} from '../src/breach-held-item-fit.ts';
const V=(x,y,z)=>new Vector3(x,y,z);
const shot={start:{x:26,y:5},muzzleHeight:34,shotYaw:.25,rayPitch:-.13,age:0};
const fit={origin:V(2,5,1),rotation:new Euler(.03,.1,0),stock:V(-2,4,1),
 primary:V(5,4,2),support:V(11,4,-1)};
const muzzle=V(16,0,0);
const shoulders=[V(1,4,-7),V(1,4,7)];
const ray=cue=>V(Math.cos(cue.yaw)*Math.cos(cue.pitch),Math.sin(cue.pitch),
 Math.sin(cue.yaw)*Math.cos(cue.pitch));

test('live and replay consume the same ignition cue for both weapon slots',()=>{
 const first=heldShotPose(shot,.095);
 assert.deepEqual(first,{x:26,y:34,z:5,yaw:.25,pitch:-.13,weight:1});
 assert.equal(heldShotPose({...shot,age:1/60},.095).weight,1);
 assert.ok(heldShotPose({...shot,age:.065},.095).weight<.5);
 assert.equal(heldShotPose({...shot,age:.095},.095),undefined);
 assert.equal(heldShotPose({...shot,age:-.01},.095),undefined);
 assert.equal(heldShotPose({...shot,rayPitch:undefined},.095),undefined);
 assert.deepEqual(heldShotPose({...shot,secondaryWeapon:'glock-g26'},.095),first);
});

test('stockless fit uses the true tip and both rigid grips when the ray is attainable',()=>{
 const chest=new Object3D();
 chest.rotation.set(.06,-.21,-.04);chest.position.set(8,29,2);
 const expected=chest.localToWorld(muzzle.clone().applyEuler(fit.rotation).add(fit.origin)).add(V(1,-1,.5));
 const cue={...heldShotPose(shot,.095),x:expected.x,y:expected.y,z:expected.z};
 const adjusted=fitHeldShot(fit,chest,cue,muzzle,{shoulders,seated:false});
 const measured=chest.localToWorld(muzzle.clone().applyEuler(adjusted.rotation).add(adjusted.origin));
 const direction=V(1,0,0).applyEuler(adjusted.rotation).applyQuaternion(chest.getWorldQuaternion(new Quaternion()));
 assert.ok(measured.distanceTo(expected)<1e-9);
 assert.ok(direction.angleTo(ray(cue))<1e-7);
 for(const key of ['primary','support','stock'])
  assert.ok(Math.abs(adjusted[key].distanceTo(adjusted.origin)-fit[key].distanceTo(fit.origin))<1e-9);
});

test('stock, solid and palms outrank impossible exact tip alignment',()=>{
 const chest=new Object3D();
 const cue={...heldShotPose(shot,.095),x:90,y:45,z:30};
 const wall={a:{x:15,y:-100},b:{x:15,y:100}};
 const solids={doors:[],world:{someWallNearPoint:(_p,_r,visit)=>visit(wall),someCoverNearPoint:()=>false}};
 const clear=heldSolidCorrection([muzzle, V(-4,0,0)],1,solids,0,0,chest);
 const adjusted=fitHeldShot(fit,chest,cue,muzzle,{shoulders,seated:true,clear});
 const tip=muzzle.clone().applyEuler(adjusted.rotation).add(adjusted.origin);
 assert.ok(tip.x<=15-4.5-.15+1e-6);
 assert.ok(adjusted.stock.distanceTo(shoulders[1])<=1+Math.max(fit.stock.distanceTo(shoulders[1]),clear(fit).stock.distanceTo(shoulders[1]))+1e-6);
 assert.ok(adjusted.primary.distanceTo(shoulders[1])<19.92);
 assert.ok(adjusted.support.distanceTo(shoulders[0])<19.92);
 assert.deepEqual(fit.origin.toArray(),[2,5,1]);
});

test('the shared shape projection clears furniture faces without tucking above or beside them',()=>{
 const chest=new Object3D();
 const box={x:17,y:1,w:10,h:9,topHeight:10};
 const solids={doors:[],world:{someWallNearPoint:()=>false,someCoverNearPoint:(_p,_r,visit)=>visit(box)}};
 const shape=[V(1,0,-1),V(1,0,1),V(15,0,-1),V(15,0,1)];
 const source={...fit,origin:V(2,5,1),rotation:new Euler()};
 const clear=heldSolidCorrection(shape,1,solids,0,0,chest);
 const below=clear(source);
 assert.ok(below.origin.x+15<box.x-box.w/2);
 const above={...source,origin:V(2,15,1)};
 assert.strictEqual(clear(above),above);
 const beside={...source,origin:V(2,5,12)};
 assert.strictEqual(clear(beside),beside);
});

test('the shared follow-through is bounded, has no effect at ignition, and ends at rest',()=>{
 const flash=.095;
 assert.equal(heldRecoveryPitch(0,flash),0);
 assert.equal(heldRecoveryPitch(flash,flash),0);
 const peak=heldRecoveryPitch(flash+.036,flash);
 assert.ok(peak>.04&&peak<.05);
 assert.ok(heldRecoveryPitch(flash+.016,flash)<peak);
 assert.ok(heldRecoveryPitch(flash+.10,flash)<peak);
 assert.equal(heldRecoveryPitch(flash+.18,flash),0);
 assert.equal(heldRecoveryPitch(NaN,flash),0);
});
