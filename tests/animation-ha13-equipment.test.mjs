import test from 'node:test';
import assert from 'node:assert/strict';
import {visualEquipmentLoad,loadedBodyExpression,loadedPackMotion} from '../src/breach-authored-equipment-weight.ts';
import {initialEquipmentLoadout,setEquipmentChoice,totalEquipmentMass,loadMovementScale} from '../src/equipment-loadouts.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
import {packInertia} from '../src/breach-gear-inertia.ts';
import {packSuspensionScale} from '../src/operator-backpack-motion.ts';
const light=setEquipmentChoice(setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-none'),'backpack','backpack-none');
let heavy=setEquipmentChoice(light,'armor','armor-carrier');
heavy=setEquipmentChoice(heavy,'backpack','backpack-field');
heavy=setEquipmentChoice(heavy,'medical','medical-trauma');
heavy=setEquipmentChoice(heavy,'utility','utility-breach');
const config=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
const key=k=>JSON.stringify(k);
test('HA13 exact existing mass, load ordering, cached immutable result and invalidation',()=>{
 const owner={},a=visualEquipmentLoad(owner,key(light),light,config),
 b=visualEquipmentLoad(owner,key(heavy),heavy,config);
 assert.equal(a.kg,totalEquipmentMass(light,config));
 assert.equal(b.kg,totalEquipmentMass(heavy,config));
 assert.ok(b.load>a.load&&b.weaponKg>0);
 assert.strictEqual(visualEquipmentLoad(owner,key(heavy),heavy,config),b);
 assert.deepEqual(visualEquipmentLoad(owner,key(light),light,config),a);
 assert.equal(visualEquipmentLoad(owner,key(heavy),heavy,config,true).load,0);
 assert.ok(loadMovementScale(heavy,config)<loadMovementScale(light,config));
});
test('HA13 load accents are bounded, deterministic and suppressed during protected actions',()=>{
 const feet=[{phase:'landing',progress:.5,contact:true},{phase:'planted',progress:0,contact:true}];
 const load={kg:28,weaponKg:7,load:1};
 const p={load,speed:24,feet,acceleration:150,drive:.5,brake:.4,direction:0};
 const a=loadedBodyExpression(p);
 assert.ok(a.lean<0&&Math.abs(a.lean)<.15&&a.compression>0&&a.compression<.3);
 assert.deepEqual(loadedBodyExpression(p),a);
 for(const flags of [{aim:1},{suppressed:true},{blocked:true},{speed:0}]){
  const b=loadedBodyExpression({...p,...flags});
  assert.ok(Math.abs(b.lean)+Math.abs(b.head)+Math.abs(b.compression)===0);
 }
 assert.equal(loadedBodyExpression({...p,feet:[{...feet[0],contact:false},feet[1]]}).compression,0);
 const b=loadedPackMotion(150,.05,load,.8,0,false);
 assert.ok(Math.abs(b.lean)<=.04&&Math.abs(b.side)<=.22);
 assert.deepEqual(loadedPackMotion(150,.05,load,.8,0,true),packInertia(150,.05));
 assert.equal(packSuspensionScale('field-pack','direct',8),0);
 assert.equal(packSuspensionScale('field-pack','adapter',8),0);
});
test('HA13 actual rig fixed contacts, deterministic equipment changes and shot parity',()=>{
 const a=createOperatorRig('ha13-pair','blue',true),b=createOperatorRig('ha13-pair','blue',true);
 const film=new LabDistanceMotionCache('walk');
 let changed=0;
 try{
  for(const seconds of [.5,1.1,2.3,1.1]){
   const {motion:m,feet,state}=film.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,
    velocity:m.speed,seconds,stride:seconds*40,posture:'stand',injury:0,weapon:'carbine',
    reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,
    aiming:false,firing:false,turning:0,deterministic:true,replayFeet:feet,
    equipment:heavy,weaponConfiguration:config,authoredLocomotionPreview:true,
    authoredLowerBodyPreview:true,acceleration:100,motionImpulse:{drive:.5,brake:0},
    poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
   const before=JSON.stringify([heavy,feet]);
   poseOperator(a,p,0);poseOperator(b,{...p,authoredEquipmentWeightPreview:true},0);
   const x=captureAnimationQuality(a,seconds),y=captureAnimationQuality(b,seconds);
   assert.equal(y.invalidSlots,0);assert.equal(y.slotCount,30);
   for(const id of ['leg-0-shoe','leg-1-shoe'])
    assert.ok(y.slots[id].every((v,i)=>Math.abs(v-x.slots[id][i])<1e-6));
   assert.ok(y.unreachableLegs<=x.unreachableLegs);
   assert.ok(y.ankleGap<=x.ankleGap+.001);
   if(compareAnimationFrames(x,y).maxVisibleRotationRadians>.001)changed++;
   poseOperator(b,{...p,authoredEquipmentWeightPreview:true,equipment:light},0);
   poseOperator(b,{...p,authoredEquipmentWeightPreview:true},-1);
   assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,seconds)).frozenDrift,false);
   assert.equal(JSON.stringify([heavy,feet]),before);
   const shot={...p,aiming:true,aimBlend:1,firing:true};
   poseOperator(a,shot,0);poseOperator(b,{...shot,authoredEquipmentWeightPreview:true},0);
   assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),captureAnimationQuality(b,seconds)).frozenDrift,false);
  }
  assert.ok(changed>0);
 }finally{a.dispose();b.dispose();}
});

test('HA16 immutable configuration hot path avoids repeat JSON work; equivalent replacement reuses load',()=>{
 const owner={},source=structuredClone(config);
 let serializations=0;
 Object.defineProperty(source,'toJSON',{value(){serializations++;return config;}});
 const a=visualEquipmentLoad(owner,key(heavy),heavy,source);
 const count=serializations;
 for(let i=0;i<30;i++)assert.strictEqual(visualEquipmentLoad(owner,key(heavy),heavy,source),a);
 assert.equal(serializations,count);
 assert.strictEqual(visualEquipmentLoad(owner,key(heavy),heavy,structuredClone(config)),a);
 assert.notStrictEqual(visualEquipmentLoad(owner,key(light),light,config),a);
});
