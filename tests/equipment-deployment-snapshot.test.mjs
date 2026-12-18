import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialRoster} from '../src/breach-roster.ts';
import {newCampaign} from '../src/campaign-state.ts';
import {captureDeploymentInventory,applyDeploymentInventory,
 limitDeployedFlashIssue} from '../src/equipment-deployment-snapshot.ts';
import {fieldQuantity,fieldCarryReport} from '../src/equipment-field-inventory.ts';
import {stageMagazines} from '../src/equipment-magazine-placement.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {changeWeaponPlatform} from '../src/equipment-weapon-assemblies.ts';
import {liveMagazineCapacity} from '../src/arsenal/live-magazine-capacity.ts';
import {initialSecondaryEquipment,secondaryRoundTotal} from '../src/secondary-equipment.ts';

test('F1 Quick Play snapshot carries exact magazine identities, rounds and fitted locations',()=>{
 const op=initialRoster().members[0];
 const source={...op,
  loadout:{...op.loadout,fieldInventory:{version:1,stacks:[
   {itemId:'flashbang',quantity:2,location:'backpack'},
   {itemId:'zip-tie',quantity:1,location:'pocket'}]}}};
 const original=structuredClone(source);
 const snapshot=captureDeploymentInventory(source);
 assert.deepEqual(snapshot.spareMagazines,stageMagazines(op.magazines,op.loadout));
 assert.equal(snapshot.reserve,snapshot.spareMagazines.reduce((n,m)=>n+m.rounds,0));
 assert.equal(snapshot.insertedMagazineId,op.loadedMagazineId);
 assert.equal(snapshot.magazine,op.magazine);
 assert.equal(snapshot.flashCharges,2);
 assert.equal(fieldCarryReport(snapshot.equipment,snapshot.spareMagazines,
  snapshot.equipment.fieldInventory).valid,true);
 assert.equal(snapshot.restraintRemaining,0,'legacy cuffs are not mission-issued');
 assert.equal(fieldQuantity(snapshot.equipment.fieldInventory,'zip-tie'),0);
 assert.deepEqual(snapshot.equipment.slots,source.loadout.slots);
 assert.notStrictEqual(snapshot.equipment,source.loadout);
 assert.notStrictEqual(snapshot.equipment.slots,source.loadout.slots);
 assert.notStrictEqual(snapshot.equipment.fieldInventory,source.loadout.fieldInventory);
 assert.notStrictEqual(snapshot.equipment.fieldInventory.stacks[0],
  source.loadout.fieldInventory.stacks[0]);
 assert.deepEqual(snapshot.weaponConfiguration,source.weaponConfiguration);
 assert.notStrictEqual(snapshot.weaponConfiguration,source.weaponConfiguration);
 snapshot.spareMagazines[0].rounds=0;
 snapshot.equipment.fieldInventory.stacks[0].quantity=0;
 snapshot.equipment.slots.rig='rig-none';
 assert.deepEqual(source,original,'live mission must not alter the saved preparation kit');
});

test('F1 Campaign deployment preserves depleted medical inventory and true flash issue',()=>{
 const op=newCampaign(44).operators[0];
 const source={...op,
  medicalSupplies:{'tourniquet':0,'field-dressing':1,'trauma-dressing':0},
  loadout:{...setEquipmentChoice(op.loadout,'backpack','backpack-day'),fieldInventory:{version:1,stacks:[
   {itemId:'flashbang',quantity:3,location:'backpack'},
   {itemId:'zip-tie',quantity:2,location:'backpack'}]}}};
 const actor={};
 const snapshot=applyDeploymentInventory(actor,source);
 assert.deepEqual(actor.medicalSupplies,source.medicalSupplies);
 assert.deepEqual(actor.spareMagazines,snapshot.spareMagazines);
 assert.equal(actor.flashCharges,3);
 assert.equal(fieldCarryReport(actor.equipment,actor.spareMagazines,
  actor.equipment.fieldInventory).valid,true);
 assert.equal(actor.restraintRemaining,0);
 assert.deepEqual(actor.weaponConfiguration,source.weaponConfiguration);
 assert.notStrictEqual(actor.weaponConfiguration,source.weaponConfiguration);
 assert.equal(actor.weaponLightOn,source.weaponConfiguration.slots.light==='light-compact');
 limitDeployedFlashIssue(actor,1);
 assert.equal(actor.flashCharges,1);
 assert.equal(fieldQuantity(actor.equipment.fieldInventory,'flashbang'),1);
 assert.equal(fieldQuantity(actor.equipment.fieldInventory,'zip-tie'),0);
 assert.equal(fieldQuantity(source.loadout.fieldInventory,'flashbang'),3);
 assert.equal(actor.spareMagazines.reduce((sum,m)=>sum+m.rounds,0),source.reserve);
 limitDeployedFlashIssue(actor,0);
 assert.equal(fieldQuantity(actor.equipment.fieldInventory,'flashbang'),0);
 assert.equal(fieldQuantity(source.loadout.fieldInventory,'flashbang'),3);
});

test('F1 older kits migrate once without creating cuffs or future gadgets',()=>{
 const op=initialRoster().members[0];
 const kit={...op.loadout,fieldInventory:undefined};
 const snapshot=captureDeploymentInventory({...op,loadout:kit});
 assert.equal(snapshot.flashCharges,1);
 assert.equal(snapshot.restraintRemaining,0);
 assert.equal(fieldQuantity(snapshot.equipment.fieldInventory,'smoke'),0);
 assert.equal(fieldQuantity(snapshot.equipment.fieldInventory,'frag'),0);
 assert.equal(snapshot.reserve,op.reserve);
});

test('F1 issued wedges retain physical belt location and finite quantity',()=>{
 const op=initialRoster().members[0];
 const loadout=setEquipmentChoice(op.loadout,'utility','utility-wedge');
 const snapshot=captureDeploymentInventory({...op,loadout});
 assert.equal(snapshot.wedgeRemaining,2);
 assert.equal(fieldQuantity(snapshot.equipment.fieldInventory,'wedge'),2);
 assert.ok(snapshot.equipment.fieldInventory.stacks.some(row=>
  row.itemId==='wedge'&&row.location==='belt'&&row.quantity===2));
 assert.equal(fieldCarryReport(snapshot.equipment,snapshot.spareMagazines,
  snapshot.equipment.fieldInventory).valid,true);
});

test('F1 shotgun deployment remains shell-backed without invented magazines',()=>{
 const base=initialRoster().members[0];
 const op={...base,weapon:'shotgun',loadout:initialEquipmentLoadout('shotgun'),
  weaponConfiguration:changeWeaponPlatform(base.weaponConfiguration,'shotgun'),
  magazine:5,reserve:18,magazines:[],loadedMagazineId:base.id+'/shotgun/loaded'};
 const actor={};
 applyDeploymentInventory(actor,op);
 assert.deepEqual(actor.spareMagazines,[]);
 assert.equal(actor.reserve+actor.magazine,op.reserve+op.magazine);
 assert.equal(actor.magazine,Math.min(op.reserve+op.magazine,liveMagazineCapacity(op.weapon,actor.weaponConfiguration)));
});

test('F1 both deployment adapters use shared handoff, not saved kit references',()=>{
 const roster=readFileSync(new URL('../src/breach-roster.ts',import.meta.url),'utf8');
 const flow=readFileSync(new URL('../src/breach-campaign-flow.ts',import.meta.url),'utf8');
 const campaign=readFileSync(new URL('../src/breach-campaign-deployment.ts',import.meta.url),'utf8');
 assert.match(flow,/import \{applyCampaignRosterToSession\} from '\.\/breach-campaign-deployment\.ts'/);
 assert.match(roster,/applyDeploymentInventory\(a,member\)/);
 assert.match(campaign,/applyDeploymentInventory\(a,m\)/);
 assert.match(campaign,/limitDeployedFlashIssue\(a,issued\[i\]\)/);
 assert.doesNotMatch(roster,/a\.equipment=member\.loadout/);
 assert.doesNotMatch(campaign,/a\.equipment=m\.loadout/);
});

test('A5 preflight tops up primary and pistol from owned rounds, retaining source and identities',()=>{
 const op=initialRoster().members[0];
 const side=initialSecondaryEquipment(op.id,'glock-g19-gen3');
 const source={...op,magazine:1,loadout:{...op.loadout,secondary:{...side,loadedRounds:2}}};
 const original=structuredClone(source);
 const snapshot=captureDeploymentInventory(source);
 assert.equal(snapshot.magazine,Math.min(source.magazine+source.reserve,liveMagazineCapacity(source.weapon,snapshot.weaponConfiguration)));
 assert.equal(snapshot.magazine+snapshot.reserve,source.magazine+source.reserve);
 assert.equal(snapshot.reserve,snapshot.spareMagazines.reduce((n,m)=>n+m.rounds,0));
 assert.equal(snapshot.insertedMagazineId,source.loadedMagazineId);
 assert.equal(snapshot.equipment.secondary.loadedRounds,15);
 assert.equal(snapshot.equipment.secondary.loadedMagazineId,side.loadedMagazineId);
 assert.equal(secondaryRoundTotal(snapshot.equipment.secondary),secondaryRoundTotal(source.loadout.secondary));
 assert.deepEqual(snapshot.equipment.secondary.spareMagazines.map(m=>m.id),side.spareMagazines.map(m=>m.id));
 assert.deepEqual(source,original);
 const scarce=captureDeploymentInventory({...source,reserve:0,magazines:[],loadout:{...source.loadout,secondary:{...side,loadedRounds:2,spareMagazines:[]}}});
 assert.equal(scarce.magazine,1);assert.equal(scarce.equipment.secondary.loadedRounds,2);
});
