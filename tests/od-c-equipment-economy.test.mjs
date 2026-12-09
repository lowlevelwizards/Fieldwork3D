import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,readCampaign,equipCampaignGear,equipCampaignNightVision,acceptContract,resolveOperation,restoreDispatchReadiness,repairCampaignArmor} from '../src/campaign-state.ts';
import {enableCampaignGearEconomy,buyCampaignGearStock,gearPrice,validGearEconomy,issuedGearKeys} from '../src/campaign-gear-economy.ts';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {equipCampaignSecondary} from '../src/equipment-campaign-quick-prep.ts';
import {GLOCK_APPEARANCE_REFERENCES} from '../src/weapons/geometry/glock-family-silhouettes.ts';
import {quoteCampaignSupplyPurchase} from '../src/campaign-state.ts';
test('OD-C enable economy without charging or confiscating existing gear',()=>{
 const old=newCampaign(72),c=enableCampaignGearEconomy(old);
 assert.equal(c.funds,old.funds);assert.equal(c.operators,old.operators);assert.deepEqual(c.equipmentEconomy.stock,{});
 assert.equal(enableCampaignGearEconomy(c),c);
 assert.equal(readCampaign(JSON.stringify(c)).equipmentEconomy.version,1);
});
test('OD-C buy, return and reissue protect condition and never charge twice',()=>{
 let c=enableCampaignGearEconomy(newCampaign(72));
 const id=c.operators[0].id,old=c.operators[0].loadout.slots.armor;
 c={...c,operators:c.operators.map(o=>o.id===id?{...o,armorCondition:{...o.armorCondition,torso:1}}:o)};
 const funds=c.funds;
 const bought=equipCampaignGear(c,id,'armor','armor-carrier');
 assert.notEqual(bought,c);assert.equal(bought.funds,funds-gearPrice('armor-carrier'));
 assert.equal(bought.operators[0].armorCondition.torso,8);assert.equal(bought.equipmentEconomy.stock[old],1);
 assert.deepEqual(bought.equipmentEconomy.protection[old],[1]);
 const returned=equipCampaignGear(bought,id,'armor',old);
 assert.equal(returned.funds,bought.funds);assert.equal(returned.operators[0].armorCondition.torso,1);
 assert.equal(returned.equipmentEconomy.stock['armor-carrier'],1);
 const issued=equipCampaignGear(returned,id,'armor','armor-carrier');
 assert.equal(issued.funds,returned.funds);assert.equal(issued.operators[0].armorCondition.torso,8);
 assert.deepEqual(readCampaign(JSON.stringify(issued)).equipmentEconomy,issued.equipmentEconomy);
});
test('OD-C HQ purchase, locked and unaffordable transaction rollback',()=>{
 const initial=enableCampaignGearEconomy(newCampaign(72)),id=initial.operators[0].id;
 const c=buyCampaignGearStock(initial,'utility-light');
 assert.equal(c.funds,initial.funds-gearPrice('utility-light'));assert.equal(c.equipmentEconomy.stock['utility-light'],1);
 const issued=equipCampaignGear(c,id,'utility','utility-light');
 assert.equal(issued.funds,c.funds);assert.equal(issued.equipmentEconomy.stock['utility-light'],undefined);
 const poor={...initial,funds:0};assert.equal(equipCampaignGear(poor,id,'utility','utility-light'),poor);
 assert.equal(buyCampaignGearStock(poor,'utility-light'),poor);
 const active={...initial,activeContractId:'test'};assert.equal(buyCampaignGearStock(active,'utility-light'),active);
 assert.equal(equipCampaignGear(active,id,'utility','utility-light'),active);
 assert.equal(validGearEconomy({version:1,spent:0,stock:{'armor-carrier':1},protection:{}}),false);
});
test('OD-C NVG and sidearm issue use the same reusable transaction',()=>{
 let c=enableCampaignGearEconomy(newCampaign(72)),id=c.operators[0].id;
 const optic=equipCampaignNightVision(c,id,'monocular');assert.notEqual(optic,c);
 assert.equal(optic.funds,c.funds-gearPrice('nvg:monocular'));
 const stowed=equipCampaignNightVision(optic,id,null);assert.equal(stowed.equipmentEconomy.stock['nvg:monocular'],1);
 assert.equal(equipCampaignNightVision(stowed,id,'monocular').funds,stowed.funds);
 const model=GLOCK_APPEARANCE_REFERENCES[0].id;
 const sidearm=equipCampaignSecondary(c,id,model);
 if(sidearm!==c){assert.equal(sidearm.funds,c.funds-gearPrice('sidearm:'+model));assert.ok(issuedGearKeys(sidearm.operators[0].loadout).includes('sidearm:'+model));}
});
test('OD-C standard careers have finite readiness; legacy and creative policy are distinct',()=>{
 const legacy=newDispatchPilotCampaign(72);
 const c=enableCampaignGearEconomy(legacy);
 const depleted={...c,supplies:{...c.supplies,ammo:0,medical:0,flash:0,wedges:0}};
 assert.equal(restoreDispatchReadiness(depleted),depleted);
 assert.ok(quoteCampaignSupplyPurchase(c,'ammo').cost<quoteCampaignSupplyPurchase(legacy,'ammo').cost);
 const job=c.contracts.find(k=>k.status==='available');
 assert.equal(acceptContract(depleted,job.id).supplies.ammo,0);
});
