import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout,setEquipmentChoice,setShieldIssue,totalEquipmentMass} from '../src/equipment-loadouts.ts';
import {carriedEquipmentSummary,refreshCarriedBurden} from '../src/equipment-carried-burden.ts';
import {equipmentUtilityPolicy,fieldEquipmentPolicy} from '../src/equipment-utility-policy.ts';
import {equipmentReadiness} from '../src/equipment-readiness.ts';
import {replaceFieldQuantity,initialFieldInventory} from '../src/equipment-field-inventory.ts';
import {kitMedicalSupplies} from '../src/equipment-medical-supplies.ts';
import {allocateFlashSupply} from '../src/equipment-supply.ts';
import {initialRoster,applyRosterIdentity} from '../src/breach-roster.ts';
import {newSession,team} from '../src/breach-game.ts';
import {spendDeployedFieldItem} from '../src/equipment-deployed-field-use.ts';
import {newCampaign,equipCampaignShield,serviceCampaignShield,saveCampaignKitPreset,applyCampaignKitPreset,readCampaign,acceptContract,resolveOperation} from '../src/campaign-state.ts';
import {shieldServiceCost,shieldStockSummary} from '../src/equipment-shields.ts';
const payload={magazine:10,reserve:30,spareMagazines:[{rounds:30}]};
test('UT7 classifications distinguish shared reservations, finite issue, condition and cosmetic choices',()=>{
 assert.equal(equipmentUtilityPolicy('restrain').lifecycle,'ability');
 assert.equal(fieldEquipmentPolicy('zip-tie').lifecycle,'legacy');
 assert.equal(fieldEquipmentPolicy('flashbang').stock,'shared-reservation');
 assert.equal(fieldEquipmentPolicy('wedge').lifecycle,'recoverable');
 assert.equal(equipmentUtilityPolicy('utility-radio').lifecycle,'cosmetic');
 assert.equal(equipmentUtilityPolicy('head-bump').lifecycle,'cosmetic');
 assert.equal(equipmentUtilityPolicy('shield').stock,'owned');
});
test('UT7 obsolete smoke selector contributes no phantom payload',()=>{
 const base=setEquipmentChoice(initialEquipmentLoadout(),'tactical','tactical-none');
 const visual=setEquipmentChoice(base,'tactical','tactical-smoke');
 assert.equal(totalEquipmentMass(base),totalEquipmentMass(visual));
 const issued={...visual,fieldInventory:replaceFieldQuantity(visual.fieldInventory,'smoke',2)};
 assert.ok(totalEquipmentMass(issued)>totalEquipmentMass(visual));
});
test('UT7 actual payload and grounded objects affect a bounded existing mobility projection',()=>{
 const kit=setShieldIssue(setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-carrier'),'heavy');
 const full=carriedEquipmentSummary(kit,undefined,payload);
 const empty=carriedEquipmentSummary(kit,undefined,{magazine:0,reserve:0,spareMagazines:[]});
 const grounded=carriedEquipmentSummary(kit,undefined,{...payload,shieldGrounded:true,primaryGrounded:true});
 assert.ok(full.kg>empty.kg);assert.ok(grounded.kg<full.kg);
 assert.ok(full.mobility>=.72&&full.mobility<=1);
 assert.ok(grounded.mobility>=full.mobility);
 const med=kitMedicalSupplies(kit);
 const less=carriedEquipmentSummary(kit,undefined,{...payload,medicalSupplies:{...med,'field-dressing':0}});
 assert.ok(less.kg<full.kg);
});
test('UT7 flash allocator follows explicit catalog capacity without changing legacy mission limit',()=>{
 assert.deepEqual(allocateFlashSupply([4,4],6,8),[4,2]);
 assert.deepEqual(allocateFlashSupply([4,4],6),[2,0]);
 assert.deepEqual(allocateFlashSupply([9,9],20,20),[4,4]);
});
test('UT7 actual deployed burden changes only after real consumption',()=>{
 const s=newSession(),roster=initialRoster();applyRosterIdentity(s,roster);
 const a=team(s)[0];const start=a.loadMovementScale;
 refreshCarriedBurden(a);assert.equal(a.loadMovementScale,start);
 const before=carriedEquipmentSummary(a.equipment,a.weaponConfiguration,{...payload,magazine:a.magazine,reserve:a.reserve,spareMagazines:a.spareMagazines}).kg;
 assert.equal(spendDeployedFieldItem(a,'flashbang'),true);
 const after=carriedEquipmentSummary(a.equipment,a.weaponConfiguration,{...payload,magazine:a.magazine,reserve:a.reserve,spareMagazines:a.spareMagazines}).kg;
 assert.ok(after<before);
 const committed=a.loadMovementScale;assert.equal(spendDeployedFieldItem(a,'flashbang'),false);assert.equal(a.loadMovementScale,committed);
});
test('UT7 readiness reports fitted devices and actual contents without reading hidden world state',()=>{
 const roster=initialRoster();const base=structuredClone(roster.members[0]);
 base.loadout=setEquipmentChoice(base.loadout,'utility','utility-none');
 base.medicalSupplies={'tourniquet':0,'field-dressing':0,'trauma-dressing':0};
 const q=equipmentReadiness([base],{light:'unknown'},0);
 assert.equal(q.medical,0);assert.ok(q.notes.some(n=>n.includes('Lighting unknown')));
 assert.ok(q.notes.every(n=>!n.includes('Reported low light')));
 const equipped={...base,loadout:setEquipmentChoice(base.loadout,'utility','utility-light')};
 assert.equal(equipmentReadiness([equipped],{light:'reported-low'},0).illumination,1);
});
test('UT7 shield workshop is explicit, paid once and locked during deployment',()=>{
 let c=newCampaign(11);c=equipCampaignShield(c,'rook','compact');
 c={...c,operators:c.operators.map(o=>o.id==='rook'?{...o,loadout:{...o.loadout,shield:{model:'compact',condition:2}}}:o)};
 const cost=shieldServiceCost(c.operators[0].loadout.shield);
 const fixed=serviceCampaignShield(c,'rook');
 assert.equal(fixed.funds,c.funds-cost);assert.equal(fixed.operators[0].loadout.shield.condition,6);
 assert.equal(serviceCampaignShield(fixed,'rook'),fixed);
 assert.equal(serviceCampaignShield({...c,activeContractId:'locked'},'rook').funds,c.funds);
 const returned=equipCampaignShield(c,'rook',null);
 assert.equal(shieldStockSummary(returned.inventory.shields,'compact').nextCondition,2);
 assert.deepEqual(readCampaign(JSON.stringify(returned)).inventory.shields,returned.inventory.shields);
});
test('UT7 saved explicit no-shield recipe returns issue rather than silently retaining it',()=>{
 let c=newCampaign(11);c=saveCampaignKitPreset(c,'rook','No shield');
 const recipe=c.kitPresets[0];assert.equal(recipe.shieldIntent,null);
 c=equipCampaignShield(c,'rook','compact');
 const before=c.funds;const applied=applyCampaignKitPreset(c,'rook',recipe.id);
 assert.equal(applied.operators[0].loadout.shield,undefined);
 assert.equal(applied.funds,before);assert.equal(applied.inventory.shields.length,1);
 assert.equal(readCampaign(JSON.stringify(applied)).kitPresets[0].shieldIntent,null);
});
test('UT7 settlement cannot improve condition and duplicate reports cannot consume stock twice',()=>{
 let c=newCampaign(11);c=equipCampaignShield(c,'rook','compact');
 const job=c.contracts[0];c=acceptContract(c,job.id);
 const report={id:'ut7-receipt',contractId:job.id,day:c.day,outcome:'failure',grade:'C',elapsed:15,objective:false,participatingIds:['rook'],casualties:[],events:[],shieldRemaining:{rook:{model:'compact',condition:2}}};
 const settled=resolveOperation(c,report);
 assert.equal(settled.operators[0].loadout.shield.condition,2);
 assert.equal(resolveOperation(settled,report),settled);
});
