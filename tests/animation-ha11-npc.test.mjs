import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {npcExpression} from '../src/breach-authored-npc.ts';
import {sampleNpcCivilian,sampleNpcHostile,NpcLabFootFilm,NpcLabPreview}
 from '../src/operator-lab-npc-poses.ts';
import {civilianPhysicalityAt} from '../src/breach-encounter-physicality.ts';
import {createCivilianRig,updateCivilianRig,disposeCivilianRig} from '../src/breach-civilian-visuals.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
test('HA11 routine, movement and danger expression is bounded and evidence scoped',()=>{
 for(const track of ['civ-idle','civ-work','civ-seated','civ-walk','civ-flee',
  'civ-frozen','civ-hiding','civ-startled','civ-injured','civ-escorted','civ-compliant','civ-restrained']){
  const t=1.5,c=sampleNpcCivilian(track,t),feet=new NpcLabFootFilm(track).sample(t);
  const e={kind:'civilian',physical:civilianPhysicalityAt(c,t),seed:c.appearanceSeed,age:t-c.stateSince};
  const before=JSON.stringify([e,feet]);
  const a=npcExpression(e,t,feet,c.velocity);
  assert.ok(Math.abs(a.headPitch)<.2&&Math.abs(a.chestLean)<.15&&Math.abs(a.breath)<.1);
  assert.equal(a.headYaw,e.physical.headYaw);
  for(const w of a.wrists)assert.ok(Math.hypot(w.x,w.y,w.z)<5);
  if(track==='civ-compliant'||track==='civ-restrained')
   assert.deepEqual(a.wrists,[{x:0,y:0,z:0},{x:0,y:0,z:0}]);
  npcExpression(e,t+3,feet,c.velocity);
  assert.deepEqual(npcExpression(e,t,feet,c.velocity),a);
  assert.equal(JSON.stringify([e,feet]),before);
 }
});
test('HA11 actual civilian rigs preserve shoes, restraint and action state across seeks',()=>{
 const initial=sampleNpcCivilian('civ-idle',0);
 const a=createCivilianRig(initial,true),b=createCivilianRig(initial,true);
 try{
  let changes=0;
  for(const track of ['civ-work','civ-seated','civ-walk','civ-injured-walk',
    'civ-flee','civ-frozen','civ-hiding','civ-compliant','civ-restrained','civ-escorted','civ-down']){
   const film=new NpcLabFootFilm(track);
   for(const t of [.2,1.1,2.5,1.1]){
    const c=sampleNpcCivilian(track,t),feet=film.sample(t),before=JSON.stringify([c,feet]);
    updateCivilianRig(a,c,t,feet);
    updateCivilianRig(b,c,t,feet,undefined,true);
    const x=captureAnimationQuality(a.character,t),y=captureAnimationQuality(b.character,t);
    assert.equal(y.slotCount,30);assert.equal(y.invalidSlots,0);
    for(const id of ['leg-0-shoe','leg-1-shoe'])
     assert.ok(x.slots[id].every((v,i)=>Math.abs(v-y.slots[id][i])<1e-6),track+'/'+t);
    assert.equal(a.character.lastPose.surrender,b.character.lastPose.surrender);
    assert.equal(a.character.lastPose.down,b.character.lastPose.down);
    assert.equal(a.restraintBand?.visible,b.restraintBand?.visible);
    assert.equal(JSON.stringify([c,feet]),before);
    if(compareAnimationFrames(x,y).maxVisibleRotationRadians>.001)changes++;
    updateCivilianRig(b,c,t,feet,undefined,true);
    const repeat=captureAnimationQuality(b.character,t);
    const delta=compareAnimationFrames(y,repeat);
    assert.equal(delta.frozenDrift,false,track+'/'+t+' '+JSON.stringify(delta)+' '+JSON.stringify(Object.keys(y.slots).filter(id=>y.slots[id].some((v,i)=>Math.abs(v-repeat.slots[id][i])>1e-6))));
   }
  }
  assert.ok(changes>0);
 }finally{disposeCivilianRig(a);disposeCivilianRig(b);}
});
test('HA11 hostile evidence cannot change weapon pose or shot/aim ownership',()=>{
 const a=createOperatorRig('ha11-host','red',true),b=createOperatorRig('ha11-host','red',true);
 try{
  for(const track of ['host-idle','host-heard','host-suppressed','host-retreat',
    'host-lookback','host-fire','host-aim','host-reload','host-down','host-surrender']){
   const t=1.7,{pose,physical}=sampleNpcHostile(track,t),feet=new NpcLabFootFilm(track).sample(t);
   const p={...pose,replayFeet:feet};
   poseOperator(a,p,0);poseOperator(b,{...p,npcExpressionEvidence:{kind:'hostile',physical}},0);
   assert.ok(a.weapon.position.distanceTo(b.weapon.position)<1e-6);
   assert.ok(a.weapon.quaternion.angleTo(b.weapon.quaternion)<1e-6);
   const x=captureAnimationQuality(a,t),y=captureAnimationQuality(b,t);
   assert.equal(y.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])
    assert.deepEqual(x.slots[id],y.slots[id]);
   if(p.aiming||p.firing||p.reload>0||p.down)
    assert.equal(compareAnimationFrames(x,y).frozenDrift,false);
  }
 }finally{a.dispose();b.dispose();}
});
test('HA11 NPC Lab renders both real model types and retains deterministic seek',()=>{
 const scene=new THREE.Scene(),lab=new NpcLabPreview(scene,true);
 try{
  for(const id of ['civ-work','civ-flee','civ-restrained','host-suppressed','host-fire']){
   const a=lab.render(id,1.7);lab.render(id,.3);const b=lab.render(id,1.7);
   assert.deepEqual(a,b);
   assert.ok(Number.isFinite(b.headYaw)&&Number.isFinite(b.headPitch));
  }
 }finally{lab.dispose();}
 assert.equal(scene.children.length,0);
});
