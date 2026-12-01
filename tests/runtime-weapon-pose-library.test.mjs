import test from 'node:test';
import assert from 'node:assert/strict';
import {newRuntimePoseLibrary,parseRuntimePoseLibrary,poseScopeKey,resolveRuntimePose,resolveRuntimeContacts,installRuntimePoseLibrary,getRuntimePoseLibrary} from '../src/breach-runtime-pose-library.ts';
import {AUTHORED_READY_CARRIES} from '../src/breach-authored-ready-carries.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
const config=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
test('PW v3 independent slots, exact override, family and class inheritance, validated contact vectors',()=>{
 const d=newRuntimePoseLibrary(),p=AUTHORED_READY_CARRIES.low;
 d.poses[poseScopeKey('family','ar-m4a1')]={low:{pose:p,quality:'tuned'}};
 d.poses[poseScopeKey('weapon','ar-m4a1')]={high:{pose:AUTHORED_READY_CARRIES.high,quality:'tuned'}};
 d.contacts['class:carbine']={support:[1,0,0],firing:[0,0,0],supportRotation:[0,0,0],firingRotation:[0,0,0]};
 const lib=parseRuntimePoseLibrary(JSON.stringify(d));
 assert.equal(resolveRuntimePose('carbine',config,'low',lib).key,'family:ar:carbine');
 assert.equal(resolveRuntimePose('carbine',config,'high',lib).key,'weapon:ar-m4a1');
 assert.equal(resolveRuntimePose('carbine',config,'ads',lib),null);
 assert.equal(resolveRuntimeContacts('carbine',config,lib).key,'class:carbine');
 assert.throws(()=>parseRuntimePoseLibrary(JSON.stringify({...d,contacts:{'class:carbine':{...d.contacts['class:carbine'],support:[99,0,0]}}})));
});
test('PW weapon-local contact correction follows actual rigid weapon; restore original library',()=>{
 const old=getRuntimePoseLibrary(),d=newRuntimePoseLibrary(),input={weapon:'carbine',configuration:config,handling:'ready',yaw:0,recoil:0,aimBlend:0};
 const before=fitWeaponPose(input);
 d.contacts['weapon:ar-m4a1']={support:[.5,-.5,0],firing:[0,0,0],supportRotation:[0,0,0],firingRotation:[0,0,0]};
 try{installRuntimePoseLibrary(d);const after=fitWeaponPose(input);assert.ok(after.origin.distanceTo(before.origin)<1e-8);assert.ok(after.support.distanceTo(before.support)>.1);assert.ok(after.primary.distanceTo(before.primary)<1e-8);}finally{installRuntimePoseLibrary(old);}
});
