import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {careerEquipmentAuthorization,CAREER_EQUIPMENT_LADDER,careerUnlockThreshold} from '../src/dispatch-career-equipment.ts';
import {catalogWeaponQuote} from '../src/campaign-weapon-procurement.ts';
import {buyCampaignGearStock} from '../src/campaign-gear-economy.ts';
import {buyCatalogWeapon,buyWeaponAttachment,equipCampaignGear,equipCampaignFieldInventory,equipCampaignPreGoFieldInventory,quoteCampaignSupplyPurchase,acceptContract,resolveOperation,readCampaign,equipCampaignCatalogWeapon,restoreDispatchReadiness,saveCampaignKitPreset} from '../src/campaign-state.ts';
import {matchingFamilyPreset} from '../src/equipment-weapon-families.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
const at=(n)=>{const c=newDispatchPatrolCareer(812);return {...c,funds:3000,dispatchDepartment:{...c.dispatchDepartment,responses:n,successful:n}};};
test('CP3 ladder uses real catalog IDs and lifetime milestones, independent of standing',()=>{
 for(const row of CAREER_EQUIPMENT_LADDER)for(const [key,kind] of [['equipment','equipment'],['weapons','weapon-preset'],['sidearms','secondary-model'],['attachments','attachment'],['field','field'],['nvg','night-vision']]){
  for(const id of row[key]??[])assert.equal(careerUnlockThreshold(kind,id),row.at,id);
 }
 const c=at(0),high={...c,dispatchDepartment:{...c.dispatchDepartment,standing:100}};
 assert.equal(buyCatalogWeapon(high,'r870-police-synthetic'),high);
 assert.equal(catalogWeaponQuote(high,'r870-police-synthetic').status,'milestone-locked');
 assert.equal(buyCampaignGearStock(high,'head-helmet'),high);
 assert.equal(buyWeaponAttachment(high,'optic-reflex'),high);
 assert.equal(quoteCampaignSupplyPurchase(high,'flash').ok,false);
 const later=at(7);
 assert.equal(careerEquipmentAuthorization(later,'weapon-preset','hk-mp5a3').allowed,true);
 assert.equal(careerEquipmentAuthorization({...later,dispatchDepartment:{...later.dispatchDepartment,standing:0}},'weapon-preset','hk-mp5a3').allowed,true);
 assert.equal(careerEquipmentAuthorization(newDispatchPilotCampaign(812),'weapon-preset','hk-mp5a3'),null);
});
test('CP3 milestone grant is physical spare stock, not a free automatic issue, and settlement cannot repeat',()=>{
 const c=at(2),job=c.contracts.find(k=>k.status==='available'),active=acceptContract(c,job.id);
 const report={id:'cp3-third',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[]};
 const settled=resolveOperation(active,report);
 assert.equal(settled.inventory.serializedWeapons.length,1);
 const spare=settled.inventory.serializedWeapons[0];
 assert.equal(matchingFamilyPreset(spare.catalogBody).id,'r870-police-synthetic');
 assert.equal(settled.operators[0].loadout.slots.primary,'primary-none');
 assert.equal(resolveOperation(settled,report),settled);
 const issued=equipCampaignCatalogWeapon(settled,c.operators[0].id,spare.id);
 assert.equal(issued.operators[0].weaponSerialId,spare.id);
 assert.equal(issued.operators[0].loadout.slots.primary,'primary-shotgun');
 assert.equal(issued.inventory.serializedWeapons.length,1);assert.deepEqual(weaponOwnershipIssues(issued),[]);
 assert.ok(readCampaign(JSON.stringify(issued)));
});
test('CP3 field and gear authorization cannot be skipped using pre-GO or injected stock',()=>{
 const c=at(0),id=c.operators[0].id,rich={...c,supplies:{...c.supplies,flash:10,wedges:10}};
 const field={version:1,stacks:[{itemId:'flashbang',quantity:1,location:'belt'}]};
 assert.equal(equipCampaignFieldInventory(rich,id,field),rich);
 const job=rich.contracts.find(k=>k.status==='available'),active=acceptContract(rich,job.id);
 assert.equal(equipCampaignPreGoFieldInventory(active,id,field),active);
 assert.equal(equipCampaignGear(rich,id,'head','head-helmet'),rich);
});
test('CP3 saved pistol-only kit does not normalize into a long gun',()=>{
 const c=at(0),saved=saveCampaignKitPreset(c,c.operators[0].id,'Patrol');
 assert.equal(saved.kitPresets[0].kit.slots.primary,'primary-none');
 assert.equal(readCampaign(JSON.stringify(saved)).kitPresets[0].kit.slots.primary,'primary-none');
});

test('CP3 early injected inventory does not survive profile save import',()=>{
 const c=at(0),forged={...c,supplies:{...c.supplies,flash:4}};
 assert.equal(readCampaign(JSON.stringify(forged)),null);
 const later=at(7);assert.ok(readCampaign(JSON.stringify({...later,supplies:{...later.supplies,flash:4}})));
});
