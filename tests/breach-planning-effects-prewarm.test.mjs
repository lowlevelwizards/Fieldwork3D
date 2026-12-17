import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {ShotEffectPools} from '../src/rendering/breach-shot-effect-pools.ts';

function makeStage(flags){
 const root=new THREE.Group(),tracer=new THREE.BoxGeometry(),impact=new THREE.PlaneGeometry();
 const pool=new ShotEffectPools(root,tracer,impact,flags);
 return {root,pool,cleanup(){pool.dispose();tracer.dispose();impact.dispose();}};
}
test('actual effect pools prewarm incrementally and stay empty until a real effect',()=>{
 const {pool,root,cleanup}=makeStage({pulses:true,smoke:true,blood:true,impacts:true});
 try{
  for(let n=1;n<=4;n++){
   pool.prewarmOne();
   assert.equal(root.children.length,n);
   assert.ok(root.children.every(mesh=>mesh.count===0&&!mesh.visible));
  }
  pool.prewarmOne();
  assert.equal(root.children.length,4);
  const tracer=pool.tracers();
  assert.equal(tracer.mesh,root.children[0],'no second build when live effect starts');
  pool.begin();
  assert.equal(tracer.addPose(8,1,19,0,0,0,1,2,.7,0xffffff),true);
  pool.finish();assert.equal(tracer.mesh.count,1);assert.equal(tracer.mesh.visible,true);
  pool.begin();pool.finish();
  assert.equal(tracer.mesh.count,0);assert.equal(tracer.mesh.visible,false);
 }finally{cleanup();}
});
test('disabled production effects do not claim a planning allocation',()=>{
 const {pool,root,cleanup}=makeStage({pulses:false,smoke:true,blood:false,impacts:false});
 try{
  pool.prewarmOne();pool.prewarmOne();
  assert.deepEqual(root.children,[pool.puffs().mesh]);
  assert.equal(pool.puffs().mesh.count,0);assert.equal(pool.puffs().mesh.visible,false);
 }finally{cleanup();}
});

test('runtime prewarm is separate from frame submit and excluded from live/replay/photo',()=>{
 const src=readFileSync(new URL('../src/breach-runtime-loop.ts',import.meta.url),'utf8');
 assert.match(src,/stageAvailable&&last3dSession===state&&last3dMode==='idle'&&\s*frameMode==='idle'&&state\.phase==='planning'&&!state\.started&&!replaying&&!photoActive&&\s*config\.getViewMode\(\)!=='plan2d'\)stage\.prewarmPlanningEffects\(\)/);
 assert.equal(src.match(/stage\.prewarmPlanningEffects\(/g)?.length,1);
});
