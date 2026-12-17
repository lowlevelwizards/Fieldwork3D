import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {BALLISTICS} from '../src/breach-ballistics.ts';
import {weaponControlCondition,weaponControlCone} from '../src/breach-combat-handling.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
test('139: turn/recoil and travel increase physically visible dispersion',()=>{
 const cone=(turning,velocity,recoil,stability)=>weaponControlCone({recoil,stability},
  'ads',BALLISTICS.carbine,weaponControlCondition({turning,velocity,suppression:0,injuryStage:0}),100,165);
 assert.ok(cone(0,0,0,1)>0);
 assert.ok(cone(2,0,.2,.4)>cone(0,0,.2,.4));
 assert.ok(cone(0,60,.4,.4)>cone(0,0,0,1));
});
test('139: falling operator releases grip and a separate gun settles to ground',()=>{
 const r=createOperatorRig('rook','blue');
 const p={x:40,z:50,heading:0,velocity:0,seconds:2,stride:0,
  posture:'stand',injury:3,weapon:'carbine',reload:0,reloadDuration:1,
  lastThrowAt:-100,lastDoorAt:-100,down:true,surrender:false,aiming:false,
  firing:false,turning:0,downPose:'left',downProgress:1,deterministic:true};
 poseOperator(r,p,0);
 assert.equal(r.weapon.visible,false);
 assert.equal(r.droppedGun.visible,true);
 r.root.updateMatrixWorld(true);
 const first=r.droppedGun.getWorldPosition(new THREE.Vector3());
 assert.ok(first.y>0&&first.y<5);
 poseOperator(r,p,0);r.root.updateMatrixWorld(true);
 const next=r.droppedGun.getWorldPosition(new THREE.Vector3());
 assert.ok(first.distanceTo(next)<.001);
 r.dispose();
});
test('139: 3D shot effects are not redrawn through foreground UI overlay',()=>{
 // C5 renderer extraction moved this overlay from the gameplay host
 // to its actual owner; test the live projected overlay, not stale main.
 const c=readFileSync(new URL('../src/breach-2d-projected-overlays.ts',
  import.meta.url),'utf8');
 const start=c.indexOf('function renderProjectedPlans()');
 const end=c.indexOf('return {renderProjectedPlans}',start);
 assert.ok(start>0&&end>start);
 assert.ok(!c.slice(start,end).includes('for(const shot of state.shots)'));
});
