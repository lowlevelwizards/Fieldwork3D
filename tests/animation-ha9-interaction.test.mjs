import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionExpression} from '../src/breach-authored-interaction.ts';
import {labContactPose} from '../src/operator-lab-contact-tracks.ts';
import {resolveOperatorActionState} from '../src/breach-pose-action-state.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
const hold={action:'hold',left:'weapon',right:'weapon',phase:null};
const door={...hold,action:'door',left:'door'};
const base={owners:hold,speed:0,grounded:true};
test('HA9 resolves actual contact intent without inventing an action',()=>{
 const styles=['door','tool','brace','teammate','covering'];
 const signatures=new Set();
 for(const intent of styles){
  const target=intent==='teammate'?'teammate':intent==='brace'||intent==='covering'?'surface':'door';
  const contact={contact:{intent,limb:'support-hand',anchor:{target,id:'fixture',
    point:{x:15,y:19,z:6},normal:{x:-1,y:0,z:0}},startedAt:0,releasedAt:null},
    weight:.8,retained:true};
  const input={...base,owners:['door','tool','covering'].includes(intent)?door:hold,contact};
  const before=JSON.stringify(input),a=interactionExpression(input);
  assert.equal(a.style,intent);assert.ok(a.compression>0&&a.compression<=.24);
  assert.ok(a.elbowDrop>0);signatures.add(JSON.stringify(a));
  assert.equal(JSON.stringify(input),before);
  assert.equal(interactionExpression({...input,contact:{...contact,weight:0}}).weight,0);
  assert.equal(interactionExpression({...input,grounded:false}).compression,0);
  assert.deepEqual(interactionExpression(input),a);
  for(const flags of [{down:true},{surrender:true},{firing:true},{aim:1},{exclusive:true},
    {owners:{...hold,action:'reload',left:'magazine'}}])
   assert.equal(interactionExpression({...input,...flags}).weight,0);
 }
 assert.equal(signatures.size,5);
 assert.equal(interactionExpression(base).style,'none');
});
test('HA9 action-specific progress is bounded and neutral at cancellation and endpoints',()=>{
 for(const p of [{...base,owners:{...hold,action:'throw',left:'throw'},equipment:true,equipmentProgress:.5},
  {...base,traversal:.5},{...base,impact:.5},
  {...base,owners:door,doorActive:true,doorWeight:.6,lockpick:true,lockpickProgress:.5}]){
  const a=interactionExpression(p);
  assert.notEqual(a.style,'none');assert.ok(a.headPitch>0);
  assert.equal(interactionExpression({...p,exclusive:true}).weight,0);
 }
 for(const t of [0,1])assert.equal(interactionExpression({...base,traversal:t}).weight,0);
 assert.equal(interactionExpression({...base,traversal:.5}).compression,0);
});
test('HA9 real rig preserves wrist, weapon and recorded shoe targets across acquire/hold/cancel/seek',()=>{
 const a=createOperatorRig('ha9-pair','blue',true),b=createOperatorRig('ha9-pair','blue',true);
 let changes=0;
 try{
  for(const track of ['pre-open-handle','pre-open-hinge','pre-open-cancel',
   'stack-shoulder','stack-shoulder-crouch','stack-shoulder-cancel']){
   const cache=new LabDistanceMotionCache(track);
   for(const seconds of [.2,.5,.65,1.2,2.3,2.5,3,1.2]){
    const {motion:m,feet,state}=cache.sample(seconds);
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
     pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,
     posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,
     lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,
     turning:m.turning,deterministic:true,replayFeet:feet,
     physicalContact:labContactPose(track,seconds),
     handlingIntent:track.startsWith('stack')?'stack':'door',handlingOverride:'high',
     poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
    const before=JSON.stringify([p.physicalContact,feet]);
    poseOperator(a,p,0);poseOperator(b,{...p,authoredInteractionPreview:true},0);
    const x=captureAnimationQuality(a,seconds),y=captureAnimationQuality(b,seconds);
    assert.equal(y.slotCount,30);assert.equal(y.invalidSlots,0);
    for(const id of ['leg-0-shoe','leg-1-shoe'])
     assert.ok(x.slots[id].every((v,i)=>Math.abs(v-y.slots[id][i])<1e-6),track+'/'+seconds);
    assert.ok(y.unreachableLegs<=x.unreachableLegs);
    assert.ok(y.ankleGap<=x.ankleGap+.0001);
    assert.ok(a.weapon.position.distanceTo(b.weapon.position)<1e-6);
    assert.ok(a.weapon.quaternion.angleTo(b.weapon.quaternion)<1e-6);
    assert.ok(a.arms[0].hand.position.distanceTo(b.arms[0].hand.position)<1e-5);
    assert.ok(a.arms[1].hand.position.distanceTo(b.arms[1].hand.position)<1e-5);
    const active=resolveOperatorActionState(p,0,false).physicalContact;
    if(!active)assert.equal(compareAnimationFrames(x,y).frozenDrift,false);
    else if(compareAnimationFrames(x,y).maxVisibleRotationRadians>.001)changes++;
    poseOperator(b,{...p,authoredInteractionPreview:true},-1);
    assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,seconds)).frozenDrift,false);
    assert.equal(JSON.stringify([p.physicalContact,feet]),before);
   }
  }
  assert.ok(changes>0);
 }finally{a.dispose();b.dispose();}
});
