import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceFootsteps,createFootstepScheduler}
  from '../src/breach-footsteps.ts';
const input=(time,x=0,clear=()=>true)=>({
 time,position:{x,y:0},rootYaw:0,travelYaw:0,
 facingYaw:0,speed:40,turning:0,posture:'stand',injury:0,
 down:false,footAllowed:clear
});
test('172: unstable clearance never triggers simultaneous recovery steps',()=>{
 const state=createFootstepScheduler();
 advanceFootsteps(state,input(0));
 for(let tick=1;tick<140;tick++){
  const time=tick/60;
  const clear=(p)=>tick%8>2||p.x>1.5;
  const targets=advanceFootsteps(state,input(time,time*9,clear));
  assert.ok(state.feet.filter(f=>f.phase==='swinging').length<=1);
  assert.ok(targets.every(t=>Number.isFinite(t.position.x)&&
    Number.isFinite(t.position.y)));
  assert.equal(state.resets,1);
 }
});
test('172: no rig or IK path is allowed to secretly replace contacts',()=>{
 const rig=readFileSync(new URL('../src/breach-operator-rig.ts',import.meta.url),'utf8');
 const lower=readFileSync(new URL('../src/breach-operator-lower-body.ts',import.meta.url),'utf8');
 assert.doesNotMatch(rig,/shoe\.recovery/);
 assert.doesNotMatch(rig,/const safe=safePlantPoint/);
 assert.doesNotMatch(rig,/rawTargets\.map/);
 assert.match(lower,/if\(p\.replayFeet\)return p\.observeContactRecovery\?/);
 assert.match(lower,/if\(p\.contactTimeline==='live'\)return/);
 const solver=lower.slice(lower.indexOf('export function applyOperatorLegIK'));
 assert.doesNotMatch(solver,/advanceFootsteps\(|safePlantPoint\(|validatedReplayFeet\(/);
 assert.doesNotMatch(lower,/shoe\.recovery|const safe=safePlantPoint|rawTargets\.map/);
 const scene=readFileSync(new URL('../src/breach-3d.ts',import.meta.url),'utf8');
 assert.doesNotMatch(scene,/Math\.hypot\(other\.p\.x-pt\.x/);
});

import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {sampleOperatorFootContacts} from '../src/breach-operator-lower-body.ts';
test('172: timeline source is immutable, recovery substitution observable and private gait never started',()=>{
 const rig=createOperatorRig('172-timeline','blue',true);
 const source=[{position:{x:100,y:94},height:0,worldYaw:0,phase:'planted',contact:true},
   {position:{x:100,y:106},height:0,worldYaw:0,phase:'planted',contact:true}];
 const original=structuredClone(source),witness=[];
 const pose={x:100,z:100,heading:0,seconds:1,turning:0,posture:'stand',injury:0,down:false,aiming:false,contactTimeline:'live',replayFeet:source,observeContactRecovery:w=>witness.push(w)};
 try{
  assert.deepEqual(sampleOperatorFootContacts(rig,pose,0,0,0),source);
  assert.equal(witness.length,0);
  const invalid=sampleOperatorFootContacts(rig,{...pose,x:150},0,0,0);
  assert.equal(witness.length,2);
  assert.equal(witness[0].source,source[0]);assert.equal(witness[0].display,invalid[0]);
  assert.deepEqual(source,original);
  assert.equal(rig.footsteps.initialized,false);
 }finally{rig.dispose();}
});
