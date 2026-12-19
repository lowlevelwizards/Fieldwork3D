import test from 'node:test';
import assert from 'node:assert/strict';
import {activateSite} from '../src/breach-core.ts';
import {newSession,team,planPlacePrimaryAt,planSecureDroppedFirearm,
 planReloadAt,stepSession,toggling} from '../src/breach-game.ts';
import {applyDeploymentInventory} from '../src/equipment-deployment-snapshot.ts';
import {initialRoster} from '../src/breach-roster.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {issuedPrimarySettlement,ownGroundedPrimary} from '../src/breach-grounded-primary.ts';
import {canEquipDroppedPrimary} from '../src/breach-firearm-transfer.ts';
import {deployedCarryLocation} from '../src/equipment-unified-deployed.ts';
import {tacticalActiveAmmo} from '../src/tactical-active-ammo.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {newCampaign,acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';

const p=(x,y)=>({x,y});
function setup(op=initialRoster().members[0], unified=false){
 const site={seed:302,name:'Inventory exercise',layout:'house',
  training:true,rooms:[],roomCount:0,walls:[],doors:[],cover:[],windows:[],
  entrance:p(200,250),spawn:[p(200,250),p(300,250),p(400,250),p(500,250)],
  enemies:[],objective:p(600,450),extract:p(605,450),
  bounds:{minX:0,minY:0,maxX:650,maxY:500}};
 const s=newSession(0,undefined,'full-view','standard','hold',site);
 const a=team(s)[0];s.operators=[a];a.p=site.spawn[0];
 const weapon='carbine',config=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),'ar-m4a1');
 const kit=op.loadout?.slots.primary==='primary-carbine'?op.loadout:initialEquipmentLoadout(weapon);
 let loadout=kit;
 if(unified){
  for(const [slot,id] of [['rig','rig-none'],['armor','armor-none'],['belt','belt-padded'],['backpack','backpack-day'],['medical','medical-none'],['utility','utility-none']])loadout=setEquipmentChoice(loadout,slot,id);
  loadout={...loadout,fieldInventory:{version:1,stacks:[]}};
 }
 const magazines=[{id:'spare-a',weapon,rounds:23},{id:'spare-b',weapon,rounds:10}];
 applyDeploymentInventory(a,{...op,weapon,weaponConfiguration:config,loadout,
  carryMode:unified?'unified':undefined,wardrobe:undefined,magazine:30,reserve:33,
  loadedMagazineId:'loaded-a',magazines});
 a.magazine=7;
 a.primaryFirearmId=op.weaponSerialId??'mission:operator:primary';
 return {s,a};
}
function go(s,a){
 toggling(s);
 for(let i=0;i<400&&a.plan.length;i++)stepSession(s,1/60);
 assert.equal(a.plan.length,0,'authored order settles');
 assert.equal(a.lastFailedOrder,null);
 for(let i=0;i<35;i++)stepSession(s,1/60);
 toggling(s);
}
function place(s,a){
 assert.ok(planPlacePrimaryAt(s,a.id));
 go(s,a);
 const ground=ownGroundedPrimary(s,a);
 assert.ok(ground?.deliberatePlacement);
 return ground;
}
function foreign(s,a,preset,weapon,rounds=6){
 const id=s.nextEffectId++,body={id,ownerId:'partner',physicalId:'mission:partner:'+id,
  p:{x:a.p.x+11,y:a.p.y},at:s.seconds,heading:0,weapon,
  weaponConfiguration:selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),preset),
  loadedRounds:rounds,reserveRounds:70,magazineId:'loaded-'+id,status:'loose'};
 s.droppedFirearms.push(body);
 return body;
}
test('R3 player retrieves own partially loaded primary without losing carried magazines or HQ identity',()=>{
 const base=newCampaign(81),op=base.operators[0],{s,a}=setup(op);
 try{
  const before=structuredClone(a.spareMagazines),ground=place(s,a);
  assert.equal(ground.loadedRounds,7);assert.equal(ground.reserveRounds,0);
  assert.equal(a.reserve,33);
  // Historical world objects can contain a stale bundled reserve counter.
  delete ground.reserveWithCarrier;
  assert.ok(planSecureDroppedFirearm(s,a.id,ground.id));
  go(s,a);
  assert.equal(tacticalActiveAmmo(a).reserve,33);
  assert.equal(tacticalActiveAmmo(a).spareMagazines,2);
  assert.equal(a.insertedMagazineId,'loaded-a');assert.equal(a.magazine,7);
  assert.deepEqual(a.spareMagazines,before);
  assert.equal(issuedPrimarySettlement(s,a,[a],op.weaponSerialId,new Set([a.id])),null,
   'original issued firearm stays on the normal campaign settlement path');
  const job=base.contracts.find(c=>c.status==='available'),active=acceptContract(base,job.id);
  const report={id:'r3',contractId:job.id,day:base.day,outcome:'failure',grade:'D',
   elapsed:20,objective:false,participatingIds:[op.id],extractedIds:[op.id],casualties:[],events:[],
   performance:[{id:op.id,shots:0,hits:0,pointShots:0,aimedShots:0,longHits:0,injuryStage:0,survived:true,
    magazine:a.magazine,reserve:a.reserve,spareMagazines:a.spareMagazines,loadedMagazineId:a.insertedMagazineId}]};
  const next=readCampaign(JSON.stringify(resolveOperation(active,report)));
  const saved=next.operators.find(o=>o.id===op.id);
  assert.equal(saved.weaponSerialId,op.weaponSerialId);
  assert.equal(saved.magazine,7);assert.equal(saved.reserve,33);
  assert.deepEqual(saved.magazines,before);
 }finally{activateSite(null);}
});
test('R3 compatible replacement preserves reserve serials and the larger magazine works through reload and replay',()=>{
 const {s,a}=setup(undefined,true);
 try{
  const original=place(s,a),rounds=a.reserve,spares=structuredClone(a.spareMagazines);
  const input=structuredClone(a.unifiedCarry);
  const compatible=foreign(s,a,'ar-m16a1','rifle');
  assert.ok(planSecureDroppedFirearm(s,a.id,compatible.id,'equip'));
  go(s,a);
  assert.equal(a.magazine,6);assert.equal(a.insertedMagazineId,compatible.magazineId);
  assert.equal(a.reserve,rounds,'unowned ground reserve never transfers');
  assert.equal(tacticalActiveAmmo(a).capacity,20);
  assert.deepEqual(a.spareMagazines.map(x=>[x.id,x.rounds,x.location]),spares.map(x=>[x.id,x.rounds,x.location]));
  assert.deepEqual(a.unifiedCarry,input);
  const beforeReload=snapshot(s);
  assert.ok(planReloadAt(s,a.id));
  go(s,a);
  assert.equal(a.insertedMagazineId,'spare-a');assert.equal(a.magazine,23);
  assert.equal(a.magazine+a.reserve,rounds+6);
  assert.equal(tacticalActiveAmmo(a).capacity,30);
  assert.equal(deployedCarryLocation(a,compatible.magazineId)?.location,spares[0].location);
  assert.equal(original.status,'loose');
  const after=snapshot(s);
  applyReplayFrame(s,beforeReload);assert.equal(tacticalActiveAmmo(a).capacity,20);
  applyReplayFrame(s,after);assert.equal(tacticalActiveAmmo(a).capacity,30);
  assert.equal(tacticalActiveAmmo(a).spareMagazines,2);
  // Pick the exact mixed-size magazine back up after rewinding:
  // the world item, not the default body capacity, owns the loaded state.
  toggling(s);
  const loaded=place(s,a);
  assert.equal(loaded.magazineId,'spare-a');
  assert.equal(loaded.magazineCapacity,30);
  assert.equal(loaded.loadedRounds,23);
  assert.ok(planSecureDroppedFirearm(s,a.id,loaded.id));
  go(s,a);
  assert.equal(a.magazine,23);assert.equal(a.insertedMagazineId,'spare-a');
  assert.equal(tacticalActiveAmmo(a).capacity,30);
  assert.equal(a.magazine+a.reserve,rounds+6);
 }finally{activateSite(null);}
});
test('R3 same ammunition but incompatible game feed cannot discard, convert, or duplicate carried spares',()=>{
 const {s,a}=setup();
 try{
  const original=place(s,a),before=structuredClone(a.spareMagazines);
  const wrong=foreign(s,a,'g36-k-dual','carbine');
  assert.equal(wrong.weaponConfiguration.build.family,'g36');
  assert.equal(canEquipDroppedPrimary(a,wrong),false);
  assert.equal(planSecureDroppedFirearm(s,a.id,wrong.id,'equip'),false);
  assert.equal(wrong.status,'loose');
  assert.equal(a.groundedPrimaryId,original.id);
  assert.deepEqual(a.spareMagazines,before);
  assert.equal(a.reserve,33);
 }finally{activateSite(null);}
});
