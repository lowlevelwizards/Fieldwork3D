import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCarryCadence,samplePelvisCadence,naturalPelvisSide,approachPelvisSide} from '../src/breach-natural-locomotion.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
test('HA21 hip amplitude stays small and live approach never teleports between supports',()=>{
 for(const gait of ['walk','run','pie','squeeze'])for(let i=-100;i<=100;i++){
  assert.ok(Math.abs(naturalPelvisSide({transfer:i/100,rise:0,gain:1},gait,'stand',0))<=.30);
 }
 let p=-.30;
 for(let i=0;i<120;i++){const n=approachPelvisSide(p,.30,1/120);assert.ok(n>=p&&n<=.30&&n-p<.064);p=n;}
 assert.ok(p>.2999);
});
test('HA21 actual Lab HOLD and gameplay carry share centered hips; shoes and firing unchanged',()=>{
 const a=createOperatorRig('ha21-pair','blue',true),b=createOperatorRig('ha21-pair','blue',true);
 try{
  for(const track of ['walk','run','stop']){
   const film=new LabDistanceMotionCache(track);
   for(const intent of ['hold','move','run'])for(const seconds of [.5,1.3,2.4,3.7,.8]){
    const {motion:m,feet,state}=film.sample(seconds);
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:track==='run'?'run':'walk',handlingIntent:intent,equipment:initialEquipmentLoadout(),weaponConfiguration:initialWeaponConfiguration('carbine'),poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,authoredLowerBodyPreview:true,poseDiagnostics:false};
    poseOperator(a,{...p,naturalPelvisMotion:false},0);poseOperator(b,p,0);
    const old=captureAnimationQuality(a,seconds),next=captureAnimationQuality(b,seconds);
    assert.equal(next.invalidSlots,0);
    assert.ok(Math.abs(b.hip.position.z)<=.300001);
    assert.ok(Math.abs(b.hip.position.z-b.chest.position.z)<=.045001);
    for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
    poseOperator(b,p,-1);assert.equal(compareAnimationFrames(next,captureAnimationQuality(b,seconds)).frozenDrift,false);
    const shot={...p,aiming:true,firing:true,aimBlend:1,handlingIntent:'engage'};
    poseOperator(a,{...shot,naturalPelvisMotion:false},0);poseOperator(b,shot,0);
    assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),captureAnimationQuality(b,seconds)).frozenDrift,false);
   }
  }
 }finally{a.dispose();b.dispose();}
});

test('HA21b motor stop does not cut off the launched hip transfer; recovery settles it',()=>{
 const foot=(phase,progress)=>({phase,progress,contact:phase!=='swinging',position:{x:0,y:0},height:0,worldYaw:0});
 const feet=[foot('swinging',.6),foot('planted',1)];
 const hip=naturalPelvisSide(samplePelvisCadence(feet),'walk','stand',0);
 assert.ok(hip>.1);
 assert.equal(naturalPelvisSide(samplePelvisCadence([foot('recovering',1),feet[1]]),'walk','stand',0),0);
 assert.equal(naturalPelvisSide(samplePelvisCadence([foot('planted',1),feet[1]]),'walk','stand',0),0);
});
