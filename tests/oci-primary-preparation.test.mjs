import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,readCampaign,unequipCampaignPrimary,equipCampaignCatalogWeapon,acceptContract,resolveOperation,saveCampaignKitPreset,applyCampaignKitPreset} from '../src/campaign-state.ts';
import {catalogOwnedStock,weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {initialRoster,equipRosterCatalogPreset,readRoster,resupplyRoster} from '../src/breach-roster.ts';
import {captureDeploymentInventory,applyCapturedDeploymentInventory} from '../src/equipment-deployment-snapshot.ts';
import {serializeQuickPlayKitPreferences,applyQuickPlayKitPreferences} from '../src/breach-quickplay-kit-preferences.ts';
import {matchingFamilyPreset} from '../src/equipment-weapon-families.ts';
import {newSession} from '../src/breach-game.ts';
test('HQ returns exact body and ammunition without duplicating inventory',()=>{
 const c=newCampaign(81),o=c.operators[0],next=unequipCampaignPrimary(c,o.id);
 assert.notEqual(next,c);const after=next.operators[0];
 assert.equal(after.weaponSerialId,null);assert.equal(after.loadout.slots.primary,'primary-none');
 assert.equal(after.magazine+after.reserve,0);assert.deepEqual(after.magazines,[]);
 assert.equal(next.supplies.ammo,c.supplies.ammo+o.magazine+o.reserve);
 assert.equal(next.inventory.serializedWeapons.length,c.inventory.serializedWeapons.length);
 assert.ok(catalogOwnedStock(next).some(w=>w.id===o.weaponSerialId));
 assert.deepEqual(weaponOwnershipIssues(next),[]);
 const saved=readCampaign(JSON.stringify(next));assert.ok(saved);
 assert.equal(saved.operators[0].loadout.slots.primary,'primary-none');
 assert.strictEqual(unequipCampaignPrimary(next,o.id),next);
 const locked={...c,activeContractId:'locked'};assert.strictEqual(unequipCampaignPrimary(locked,o.id),locked);
 const issued=equipCampaignCatalogWeapon(next,o.id,o.weaponSerialId);
 assert.equal(issued.operators[0].weaponSerialId,o.weaponSerialId);
});
test('Quick Play absence survives save preferences, resupply and live deployment',()=>{
 const r=initialRoster(),m=r.members[0],preset=matchingFamilyPreset(m.weaponConfiguration.build);
 const next=equipRosterCatalogPreset(r,m.id,'primary-none'),op=next.members[0];
 assert.equal(op.loadout.slots.primary,'primary-none');
 assert.equal(readRoster(JSON.stringify(next)).members[0].loadout.slots.primary,'primary-none');
 assert.equal(resupplyRoster(next,m.id).members[0].reserve,0);
 const pref=applyQuickPlayKitPreferences(r,serializeQuickPlayKitPreferences(next));
 assert.equal(pref.members[0].loadout.slots.primary,'primary-none');
 assert.equal(pref.members[0].magazine,0);
 const actor=newSession().operators.find(a=>a.side==='blue');
 applyCapturedDeploymentInventory(actor,captureDeploymentInventory(op));
 assert.equal(actor.weaponConfiguration,undefined);assert.equal(actor.magazine,0);
 assert.equal(actor.secondarySwitch.active,op.loadout.secondary?.weapon?'secondary':'holstered');
 assert.notEqual(equipRosterCatalogPreset(next,m.id,preset.id).members[0].loadout.slots.primary,'primary-none');
});

test('primary-free and armed campaign presets return and reissue the same owned serial',()=>{
 let c=newCampaign(81),o=c.operators[0];
 c=saveCampaignKitPreset(c,o.id,'Armed');const armed=c.kitPresets.at(-1);
 c=unequipCampaignPrimary(c,o.id);
 c=saveCampaignKitPreset(c,o.id,'Unarmed');const empty=c.kitPresets.at(-1);
 c=applyCampaignKitPreset(c,o.id,armed.id);
 assert.equal(c.operators[0].weaponSerialId,o.weaponSerialId);
 c=applyCampaignKitPreset(c,o.id,empty.id);
 assert.equal(c.operators[0].weaponSerialId,null);
 assert.ok(catalogOwnedStock(c).some(w=>w.id===o.weaponSerialId));
 assert.deepEqual(weaponOwnershipIssues(c),[]);
});
test('abandoned primary receipt removes only the exact issued serial; returned receipt conserves stock',()=>{
 for(const disposition of ['lost','returned']){
  const c=newCampaign(81),o=c.operators[0],job=c.contracts.find(k=>k.status==='available');
  assert.ok(job);const active=acceptContract(c,job.id);
  const report={id:'oci-'+disposition,contractId:job.id,day:c.day,outcome:'failure',grade:'D',elapsed:30,objective:false,participatingIds:[o.id],casualties:[],events:[],primaryReceipts:{[o.id]:{serialId:o.weaponSerialId,disposition,rounds:disposition==='returned'?o.magazine:0}}};
  const next=resolveOperation(active,report);
  assert.notEqual(next,active);
  assert.equal(next.operators[0].weaponSerialId,null);
  assert.equal(next.operators[0].loadout.slots.primary,'primary-none');
  assert.equal(next.inventory.serializedWeapons.some(w=>w.id===o.weaponSerialId),disposition==='returned');
  assert.deepEqual(weaponOwnershipIssues(next),[]);
  assert.ok(readCampaign(JSON.stringify(next)));
  assert.strictEqual(resolveOperation(next,report),next);
 }
});

import {createCampaignRules} from '../src/campaign-rules.ts';
test('WH5 recovered primary stock is mode gated and idempotent',()=>{
 for(const mode of ['operations','wasteland','dispatch','custom']){
  const base=newCampaign(81),c={...base,rules:createCampaignRules(mode)};
  const o=c.operators[0],job=c.contracts.find(k=>k.status==='available');
  const active=acceptContract(c,job.id);assert.ok(active.activeContractId);
  const item={physicalId:'mission:red-test:primary',custodianId:o.id,platform:o.weapon,body:o.weaponConfiguration.build,loadedRounds:3};
  const report={id:'wh5-'+mode,contractId:job.id,day:c.day,outcome:'failure',grade:'D',elapsed:30,objective:false,
   participatingIds:[o.id],extractedIds:[o.id],casualties:[],events:[],recoveredPrimaries:[item,item,{...item,physicalId:'mission:unrecovered:primary',custodianId:'not-extracted'}]};
  const next=resolveOperation(active,report),enabled=mode==='operations'||mode==='wasteland';
  assert.equal(next.inventory.serializedWeapons.filter(w=>w.id.includes(':recovered:')).length,enabled?1:0);
  assert.deepEqual(weaponOwnershipIssues(next),[]);
  assert.strictEqual(resolveOperation(next,report),next);
  const saved=readCampaign(JSON.stringify(next));assert.ok(saved);
  assert.equal(saved.inventory.serializedWeapons.filter(w=>w.id.includes(':recovered:')).length,enabled?1:0);
 }
});
