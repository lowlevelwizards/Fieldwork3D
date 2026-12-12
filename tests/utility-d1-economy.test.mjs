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

test('UT7 closed medical receipts permit conserved transfer, reject minted contents',async()=>{
 const {reconcileMedicalReceipts}=await import('../src/equipment-medical-supplies.ts');
 const capacity=kitMedicalSupplies(initialEquipmentLoadout());
 const full={...capacity},empty={'tourniquet':0,'field-dressing':0,'trauma-dressing':0};
 const rows=[{id:'a',before:full,capacity,raw:{...full,'field-dressing':1}},
  {id:'b',before:empty,capacity,raw:{...empty,'field-dressing':1}}];
 assert.equal(reconcileMedicalReceipts(rows).get('b')['field-dressing'],1);
 assert.equal(reconcileMedicalReceipts([rows[1]]).get('b')['field-dressing'],0);
 assert.equal(reconcileMedicalReceipts([{...rows[0],raw:{...full}},rows[1]]).get('b')['field-dressing'],0);
});
test('UT7 equipment report counts unique committed friendly events, not text guesses',async()=>{
 const {equipmentUseReceipts}=await import('../src/equipment-use-receipts.ts');
 const event={id:1,t:0,kind:'interaction',actor:'rook',text:'anything',meta:{equipmentReceipt:{id:'wedge',kind:'spent'}}};
 assert.deepEqual(equipmentUseReceipts([event,event,{...event,id:2,actor:'enemy'},{...event,id:3,meta:undefined}],new Set(['rook'])),[{id:'wedge',kind:'spent',quantity:1}]);
});
test('UT7 supply purchase quote matches committed stock and credit change',async()=>{
 const {quoteCampaignSupplyPurchase,purchaseAmmo}=await import('../src/campaign-state.ts');
 const c=newCampaign(11),q=quoteCampaignSupplyPurchase(c,'ammo'),next=purchaseAmmo(c);
 assert.equal(q.ok,true);assert.equal(next.supplies.ammo-c.supplies.ammo,q.quantity);
 assert.equal(c.funds-next.funds,q.cost);
 const locked={...c,activeContractId:'locked'};
 assert.equal(quoteCampaignSupplyPurchase(locked,'ammo').ok,false);
 assert.equal(purchaseAmmo(locked),locked);
});
test('UT7 disabled returned shield retains zero condition until explicitly serviced',async()=>{
 const {quoteShieldExchange}=await import('../src/equipment-shields.ts');
 const q=quoteShieldExchange(undefined,'compact',[{model:'compact',condition:0}]);
 assert.equal(q.cost,0);assert.equal(q.issue.condition,0);assert.equal(q.stock.length,0);
 assert.ok(shieldServiceCost(q.issue)>0);
});

test('UT7 published environment is the only source of lighting preparation advice',async()=>{
 const {readinessFromDisclosedEnvironment}=await import('../src/equipment-readiness.ts');
 assert.deepEqual(readinessFromDisclosedEnvironment(),{light:'unknown'});
 assert.deepEqual(readinessFromDisclosedEnvironment('Daylight · Power available. Local conditions may vary.'),{light:'reported-normal'});
 assert.deepEqual(readinessFromDisclosedEnvironment('Night · Power outage. Local conditions may vary.'),{light:'reported-low'});
 assert.deepEqual(readinessFromDisclosedEnvironment('Daylight · Partial power.'),{light:'reported-low'});
 assert.deepEqual(readinessFromDisclosedEnvironment('Unverified report'),{light:'unknown'});
});
test('UT7 Studio career projection preserves actual issued medical contents and ammunition',async()=>{
 const {studioModeMembers}=await import('../src/studio/mode-commands.ts');
 const {memberCarriedPayload}=await import('../src/equipment-carried-burden.ts');
 const {equipmentGameplaySummary}=await import('../src/equipment-gameplay-role.ts');
 let campaign=newCampaign(11);
 campaign={...campaign,operators:campaign.operators.map(o=>o.id==='rook'?{...o,medicalSupplies:{'tourniquet':0,'field-dressing':0,'trauma-dressing':0}}:o)};
 const op=campaign.operators[0],m=studioModeMembers({mode:'campaign',campaign})[0];
 const payload=memberCarriedPayload(m);
 assert.deepEqual(payload,memberCarriedPayload(op));
 const projection=equipmentGameplaySummary(m.weapon,m.loadout,m.weaponConfiguration,.5,payload);
 assert.equal(projection.mobility,carriedEquipmentSummary(op.loadout,op.weaponConfiguration,payload).mobility);
 assert.deepEqual(m.medicalSupplies,op.medicalSupplies);
});
test('UT7 representative equipment choices have distinct burden and protection tradeoffs',async()=>{
 const {armorGameplayProfile}=await import('../src/equipment-armor.ts');
 const kit=initialEquipmentLoadout();
 const variants=['armor-none','armor-soft','armor-carrier'].map(id=>setEquipmentChoice(kit,'armor',id));
 const profiles=variants.map(kit=>({burden:carriedEquipmentSummary(kit,undefined,payload),armor:armorGameplayProfile(kit)}));
 for(let i=1;i<profiles.length;i++){
  assert.ok(profiles[i].burden.kg>profiles[i-1].burden.kg);
  assert.ok(profiles[i].burden.mobility<=profiles[i-1].burden.mobility);
  assert.ok(profiles[i].armor.torso.integrity>profiles[i-1].armor.torso.integrity);
 }
 const shields=['compact','heavy'].map(id=>carriedEquipmentSummary(setShieldIssue(kit,id),undefined,payload));
 assert.ok(shields[1].kg>shields[0].kg);
 assert.ok(shields[1].mobility<shields[0].mobility);
});

test('WH2 readiness reports empty issued ammunition and distinguishes absent primary',()=>{
 const m=structuredClone(initialRoster().members[0]);
 m.magazine=0;m.reserve=0;m.magazines=[];
 const q=equipmentReadiness([m]);
 assert.deepEqual(q.rows[0].ammo.primary,{issued:true,loaded:0,spare:0});
 assert.ok(q.notes.some(n=>n.includes('no ammunition')));
 const unissued={...m,loadout:initialEquipmentLoadout(null)};
 const noPrimary=equipmentReadiness([unissued]);
 assert.deepEqual(noPrimary.rows[0].ammo.primary,{issued:false,loaded:0,spare:0});
 assert.ok(!noPrimary.notes.some(n=>n.includes('no ammunition')));
 assert.equal(m.magazine,0);assert.equal(m.reserve,0);
});
