import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {carrierExpression,patientExpression} from '../src/breach-authored-transport.ts';
import {buildTransportLabTrack} from '../src/casualty-transport-lab-track.ts';
import {patientTransportContacts} from '../src/breach-transport-patient-pose.ts';
import {loadedCarrierHeading} from '../src/breach-loaded-carrier-pose.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
const base={x:0,z:0,heading:0,velocity:0,seconds:0,stride:0,posture:'stand',
 injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,
 down:false,surrender:false,aiming:false,firing:false,turning:0,deterministic:true,
 poseDiagnostics:true,primaryGrounded:true};
test('HA12 paired accents are bounded, deterministic, and use existing transport progress',()=>{
 for(const mode of ['carry','drag'])for(const scenario of ['idle','straight','corner','doorway']){
  const track=buildTransportLabTrack(mode,scenario);
  for(const t of track.filter((_,i)=>i%15===0)){
   const load=t.pose?{mode,patientId:'patient',patient:t.patient,heading:t.heading,
    patientPose:t.pose,releaseWeight:t.pose.release}:undefined;
   const before=JSON.stringify(t);
   const a=carrierExpression(load,t.contact,t.speed);
   assert.ok(Math.abs(a.headPitch)<.14&&Math.abs(a.elbowDrop)<.51);
   assert.deepEqual(carrierExpression(load,t.contact,t.speed),a);
   if(t.pose){
    const b=patientExpression(t.pose);
    assert.ok(b.weight>=0&&b.weight<=1&&Math.abs(b.kneeForward)<=.3);
    assert.deepEqual(patientExpression(t.pose),b);
    assert.equal(patientExpression({...t.pose,drape:0,release:1}).weight,0);
   }
   assert.equal(JSON.stringify(t),before);
  }
 }
 assert.equal(carrierExpression(undefined,undefined,0).headPitch,0);
});
test('HA12 real paired rigs preserve contact anchors, carrier shoes, patient root and reach',()=>{
 const a=createOperatorRig('ha12-carrier','blue',true),b=createOperatorRig('ha12-carrier','blue',true);
 const x=createOperatorRig('ha12-patient','blue',true),y=createOperatorRig('ha12-patient','blue',true);
 let changed=0;
 try{
  for(const mode of ['carry','drag']){
   const film=buildTransportLabTrack(mode,'straight');
   for(const idx of [20,45,88,150,260,450,88]){
    const t=film[Math.min(idx,film.length-1)];
    const heading=loadedCarrierHeading(mode,t.carrier,t.patient,t.heading);
    const load=t.pose?{mode,patientId:'patient',patient:t.patient,heading:t.heading,
     patientPose:t.pose}:undefined;
    const cp={...base,x:t.carrier.x,z:t.carrier.y,heading,travelYaw:t.heading,
     seconds:t.time,velocity:t.speed,stride:t.stride,loadedTransport:load,transportContact:t.contact};
    const pp={...base,x:t.patient.x,z:t.patient.y,heading:Math.PI,
     seconds:t.time,down:true,downProgress:1,injury:3,transportPatient:t.pose};
    for(const r of [a,b])r.root.position.set(cp.x,0,cp.z);
    for(const r of [x,y])r.root.position.set(pp.x,0,pp.z);
    poseOperator(a,cp,0);poseOperator(b,{...cp,authoredTransportPreview:true},0);
    poseOperator(x,pp,0);poseOperator(y,{...pp,authoredTransportPreview:true},0);
    const before=captureAnimationQuality(a,t.time),after=captureAnimationQuality(b,t.time);
    assert.equal(after.invalidSlots,0);
    for(const id of ['leg-0-shoe','leg-1-shoe'])
     assert.ok(before.slots[id].every((v,i)=>Math.abs(v-after.slots[id][i])<1e-6));
    assert.ok(x.root.position.distanceTo(y.root.position)<1e-6);
    assert.ok(x.chest.position.distanceTo(y.chest.position)<1e-6);
    if(t.pose){
     assert.deepEqual(a.root.userData.transportContactErrors,b.root.userData.transportContactErrors);
     assert.ok(y.chest.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(t.pose.chest.x,t.pose.chest.y,t.pose.chest.z))<1e-4);
    }
    if(compareAnimationFrames(before,after).maxVisibleRotationRadians>.001)changed++;
    b.root.position.set(cp.x,0,cp.z);poseOperator(b,{...cp,authoredTransportPreview:true},0);
    assert.equal(compareAnimationFrames(after,captureAnimationQuality(b,t.time)).frozenDrift,false);
   }
  }
  assert.ok(changed>0);
 }finally{for(const r of [a,b,x,y])r.dispose();}
});
