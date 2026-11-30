import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {reloadFreeAccent,secondaryFreeAccent,equipmentFreeAccent,manipulationAllowed}
 from '../src/breach-manipulation-choreography.ts';
import {choreographV4ReloadHand} from '../src/breach-reload-v4-hand.ts';
import {reloadMechanismFor} from '../src/breach-reload-performance.ts';
import {v4MagazineInHand,v4SelectedPouchVisible} from '../src/breach-reload-v4-magazine-handoff.ts';
import {secondaryUpperBodyTargets} from '../src/secondary-upper-body-pose.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {weaponPresentationSockets} from '../src/breach-weapon-presentation.ts';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const zero={x:0,y:0,z:0};
const fit={origin:V(2,-1,3),rotation:new THREE.Euler(.07,.21,-.12),
 stock:V(-9,2,7),primary:V(3,-2,8),support:V(12,-3,-4),
 twoHanded:true,primaryReachable:true,handling:'low',contactError:0,stockError:0};
const mechanisms=['ar-bolt-catch','ak-rocking','hk-roller','fal-side-charge',
 'fnc-side-charge','g36-top-charge','shell-tube','legacy'];
test('HA7 accents are bounded, differentiated and zero at protected ownership boundaries',()=>{
 const signatures=new Set();
 for(const mechanism of mechanisms){
  const shell=mechanism==='shell-tube',mode=shell?'shells':'emergency';
  const mid=reloadFreeAccent(mechanism,mode,shell?.08:.49,true);
  signatures.add(JSON.stringify(mid));
  for(const t of [0,.16,.20,.29,.35,.47,.51,.60,.68,.76,.82,.90,...(shell?[]:[.96]),1]){
   assert.deepEqual(reloadFreeAccent(mechanism,mode,t,true),zero,mechanism+'/'+t);
  }
  for(let i=0;i<=100;i++){
   const t=i/100,p=reloadFreeAccent(mechanism,mode,t,true);
   assert.ok(Math.hypot(p.x,p.y,p.z)<.8);
   if(!shell&&(v4MagazineInHand(t)||!v4SelectedPouchVisible(t))&&t<=.96)
    assert.deepEqual(p,zero);
  }
 }
 assert.equal(signatures.size,mechanisms.length);
 for(const t of [0,.28,.67,.72,1,NaN])assert.deepEqual(secondaryFreeAccent(t),zero);
 for(const t of [0,.42,.78,1,NaN])assert.deepEqual(equipmentFreeAccent(t),zero);
 for(const key of ['firing','down','surrender','transport','flash','competingContact'])
  assert.equal(manipulationAllowed({[key]:true}),false);
});
test('HA7 shared target leaves all existing reload socket and control beats intact',()=>{
 for(const preset of FAMILY_PRESETS){
  const config=selectWeaponFamilyPreset(initialWeaponConfiguration(preset.weapon),preset.id);
  const mechanism=reloadMechanismFor(preset.weapon,config),s=weaponPresentationSockets(preset.weapon,config);
  const mode=preset.weapon==='shotgun'?'shells':'emergency';
  const request={fit,lengthScale:s.lengthScale,progress:0,mode,family:config.build?.family,
   supportX:12,supportY:-3,primaryX:3,magazineSocket:s.magazinePart?s.magazine:undefined,
   reloadControl:s.reloadControl,pickupTarget:V(5,-8,-8)};
  for(const progress of [0,.16,.20,.29,.35,.47,.51,.60,.68,.76,.82,.88,.90,...(mode==='shells'?[]:[.96]),1]){
   const p={...request,progress};
   assert.ok(choreographV4ReloadHand(p,mechanism,true).target.distanceTo(
    choreographV4ReloadHand(p,mechanism).target)<1e-10,preset.id+'/'+progress);
  }
  const p={...request,progress:mode==='shells'?.08:.49};
  const a=choreographV4ReloadHand(p,mechanism,true);
  assert.ok(a.target.distanceTo(choreographV4ReloadHand(p,mechanism).target)>0);
  assert.deepEqual(a.target.toArray(),choreographV4ReloadHand(p,mechanism,true).target.toArray());
 }
});
test('HA7 secondary changes only the existing support approach',()=>{
 const base={fraction:1,aim:0,moving:false,obstructed:false};
 for(const t of [0,.14,.28,.67,.72,1]){
  const p={...base,reloadProgress:t},a=secondaryUpperBodyTargets(p),
   b=secondaryUpperBodyTargets({...p,authoredManipulation:true});
  assert.deepEqual(a.firing,b.firing);assert.equal(a.weight,b.weight);
  if(t===.14)assert.notDeepEqual(a.support,b.support);
  else assert.deepEqual(a.support,b.support);
 }
 assert.deepEqual(secondaryUpperBodyTargets(base),secondaryUpperBodyTargets({...base,authoredManipulation:true}));
});
const base={x:0,z:0,heading:0,velocity:0,seconds:2,stride:0,posture:'stand',injury:0,
 weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,
 down:false,surrender:false,aiming:false,firing:false,turning:0,deterministic:true,
 poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
test('HA7 real rigs preserve fixed slots, action interruption and field prop ownership',()=>{
 const a=createOperatorRig('ha7-pair','blue',true),b=createOperatorRig('ha7-pair','blue',true);
 const equipment={...initialEquipmentLoadout('carbine'),
  secondary:initialSecondaryEquipment('ha7-pair','glock-g19x'),
  fieldInventory:{version:1,stacks:[{itemId:'flashbang',quantity:1,location:'rig'}]}};
 const p={...base,equipment,flashCharges:1,
  weaponConfiguration:selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1')};
 const before=JSON.stringify(equipment);
 try{
  const frames=[...([.04,.49,.6,.82,.98].map(t=>({...p,reload:1.8*(1-t)}))),
   p,...([.2,.65].map(progress=>({...p,equipmentInteraction:{item:'flashbang',location:'rig',
     elapsed:progress*.3,duration:.3,progress}}))),p];
  for(const q of frames){
   poseOperator(a,q,0);poseOperator(b,{...q,authoredManipulationPreview:true},0);
   const x=captureAnimationQuality(a,2),y=captureAnimationQuality(b,2);
   assert.equal(y.slotCount,30);assert.equal(y.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(y.slots[id],x.slots[id]);
   if(q===p){
    assert.equal(compareAnimationFrames(x,y).frozenDrift,false);
    assert.notEqual(b.flashCanisters[0].parent,b.arms[0].hand);
   }
   if(q.equipmentInteraction?.progress===.65)
    assert.equal(b.flashCanisters[0].parent,b.arms[0].hand);
   poseOperator(b,{...q,authoredManipulationPreview:true},-1);
   assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,2)).frozenDrift,false);
   assert.equal(JSON.stringify(equipment),before);
  }
 }finally{a.dispose();b.dispose();}
});
