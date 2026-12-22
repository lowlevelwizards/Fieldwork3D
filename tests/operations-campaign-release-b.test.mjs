import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,readCampaign,hireRecruit,buyCatalogWeapon,buyWeaponAttachment,purchaseFlash,purchaseUtilityStock,purchaseAmmo,purchaseMedical,acceptContract,resolveOperation,standDownCampaignDay,campaignCatalogWeaponPrice} from '../src/campaign-state.ts';
import {operationsForce,validOperationsProfile} from '../src/operations-campaign-profile.ts';
import {OPERATIONS_CONTENT,operationsContentAudit,operationsContentTier,operationsUnknownPolicyIds} from '../src/operations-content-foundation.ts';
import {operationsAuthorization,operationsTier,operationsSuccessful} from '../src/operations-content-policy.ts';
import {campaignCatalogDisposition} from '../src/dispatch-campaign-selection.ts';
import {catalogWeaponQuote} from '../src/campaign-weapon-procurement.ts';
import {matchingFamilyPreset,FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {quoteUnifiedPreparation} from '../src/equipment-unified-preparation.ts';
import {applyStudioModeCommand} from '../src/studio/mode-commands.ts';
import {studioCampaignGearCatalog} from '../src/studio/campaign-eligibility.ts';
import {enemyKitForEncounter} from '../src/breach-enemy-loadouts.ts';
// Historical tier fixtures exercise the pre-command compatibility path.
const withSuccesses=(c,n)=>({...c,command:undefined,history:Array.from({length:n},(_,i)=>({id:'test-'+i,outcome:'success'}))});
test('B0: every named long gun is classified, both forces share specialist access',()=>{
 const audit=operationsContentAudit();
 for(const p of FAMILY_PRESETS)assert.ok(audit.some(r=>r.kind==='weapon-preset'&&r.id===p.id&&(r.western!==null||r.eastern!==null)),p.id);
 assert.equal(operationsContentTier('western','weapon-preset','ar-m16a2'),1);
 assert.equal(operationsContentTier('eastern','weapon-preset','ak-ak74'),1);
 assert.equal(operationsContentTier('eastern','weapon-preset','ar-m16a2'),undefined);
 assert.equal(operationsContentTier('eastern','weapon-preset','r870-police-synthetic'),4);
});
test('B0: indexed issue policy matches the row scan for every catalog item and force',()=>{
 const catalog=operationsContentAudit();
 for(const force of ['western','eastern']){
  for(const {kind,id} of catalog){
   const matches=OPERATIONS_CONTENT.filter(row=>row.kind===kind&&row.id===id&&(row.affiliation===force||row.affiliation==='shared'));
   const expected=matches.length?Math.min(...matches.map(row=>row.tier)):undefined;
   assert.equal(operationsContentTier(force,kind,id),expected,[force,kind,id].join(':'));
  }
  for(const {kind,id} of operationsUnknownPolicyIds())assert.equal(operationsContentTier(force,kind,id),undefined);
  assert.equal(operationsContentTier(force,'equipment','not-in-catalog'),undefined);
 }
});
test('B1–B2: repeatable independent starter identity and existing save round trip',()=>{
 for(const [force,preset,head] of [['western','ar-m16a2','pasgt'],['eastern','ak-ak74','soviet-steel']]){
  const c=newOperationsCampaign(123,force);
  assert.deepEqual(newOperationsCampaign(123,force),c);
  assert.equal(operationsForce(c),force);
  assert.equal(c.operators.length,4);
  assert.equal(new Set(c.operators.map(o=>o.weaponSerialId)).size,4);
  assert.deepEqual(weaponOwnershipIssues(c),[]);
  for(const o of c.operators){
   assert.equal(matchingFamilyPreset(o.weaponConfiguration.build)?.id,preset);
   assert.equal(o.wardrobe.styles.headwear,head);
   assert.equal(o.loadout.slots.tactical,'tactical-none');
   assert.equal(o.loadout.slots.utility,o.background==='Infantry Team Leader'?'utility-radio':'utility-light');
   assert.equal(quoteUnifiedPreparation(o,{kind:'refit'}).ok,true,o.callsign);
   assert.equal(o.loadout.slots.medical,'medical-basic');
  }
  assert.equal(c.operators.filter(o=>o.background==='Infantry Team Leader').length,1);
  assert.equal(c.operators.filter(o=>o.background==='Field Medical Support').length,1);
  assert.equal(c.supplies.flash,0);assert.ok(c.equipmentEconomy);
  assert.equal(operationsForce(readCampaign(JSON.stringify(c))),force);
  const hired=hireRecruit(c);assert.equal(hired.operators.length,5);
  assert.equal(matchingFamilyPreset(hired.operators.at(-1).weaponConfiguration.build)?.id,preset);
  assert.deepEqual(weaponOwnershipIssues(hired),[]);
 }
 const old=newOperationsCampaign(123);assert.ok(readCampaign(JSON.stringify(old)));assert.equal(operationsForce(old),undefined);
 assert.equal(validOperationsProfile({version:2,id:'conventional',force:'invalid'}),false);
});
test('B3–B5: authorization, quote and mutation agree; milestones are derived not purchased',()=>{
 let c=newOperationsCampaign(124,'western');
 assert.equal(operationsTier(c),1);
 assert.equal(operationsAuthorization(c,'weapon-preset','ar-m4a1').required,11);
 assert.equal(campaignCatalogDisposition(c,'weapon-preset','ar-m4a1').state,'future');
 assert.equal(catalogWeaponQuote(c,'ar-m4a1').canPurchase,false);
 assert.equal(buyCatalogWeapon(c,'ar-m4a1'),c);
 assert.equal(buyCatalogWeapon(c,'ak-ak74'),c);
 assert.equal(buyWeaponAttachment(c,'optic-reflex'),c);
 assert.equal(purchaseFlash(c),c);
 assert.equal(purchaseUtilityStock(c,'smoke'),c);
 c=withSuccesses(c,9);
 assert.equal(operationsTier(c),3);
 assert.ok(catalogWeaponQuote(c,'ar-m4a1').canPurchase);
 assert.notEqual(buyCatalogWeapon(c,'ar-m4a1'),c);
 assert.equal(buyCatalogWeapon(c,'ak-ak74'),c);
 assert.notEqual(purchaseFlash(c),c);
 assert.equal(operationsTier({...c,history:[...c.history,...c.history]}),3);
 const veteran=withSuccesses(c,39);
 assert.equal(operationsTier(veteran),6);
 assert.equal(operationsAuthorization(veteran,'night-vision','dual-tube').allowed,true);
});
test('B7: fictional conventional opposing issue is deterministic and coherent',()=>{
 for(const [force,expected] of [['western',['ar','g36','fnc']],['eastern',['ak']]]){
  const opts={operationsOpposition:force};
  const group={kind:'regular-force',id:'regular-1'};
  const one=enemyKitForEncounter(undefined,88,0,group,opts);
  const two=enemyKitForEncounter(undefined,88,1,group,opts);
  assert.deepEqual(enemyKitForEncounter(undefined,88,0,group,opts),one);
  assert.ok(expected.includes(one.weaponConfiguration.build.family));
  assert.equal(one.weaponConfiguration.build.family,two.weaponConfiguration.build.family);
 }
});
test('B8: first operation uses existing exactly-once settlement',()=>{
 for(const force of ['western','eastern']){
  let c=newOperationsCampaign(125,force);const job=c.contracts.find(j=>j.status==='available');
  c=acceptContract(c,job.id);
  const report={id:'b-first',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:80,participatingIds:c.squadIds,casualties:[],objective:true,events:[],extractedIds:c.squadIds};
  const next=resolveOperation(c,report);
  assert.equal(next.history.length,1);assert.equal(next.activeContractId,null);
  assert.equal(resolveOperation(next,report),next);assert.ok(readCampaign(JSON.stringify(next)));
 }
});

test('B5: Studio can buy authorized bodies but not advance command access or rebody owned weapons',()=>{
 for(const [force,unlocked,blocked] of [['western','ar-m16a1','ar-m4a1'],['eastern','ak-akm','ak-ak74m']]){
  const c=newOperationsCampaign(444,force);const id=c.operators[1].id;
  const state={mode:'campaign',campaign:c};
  assert.equal(studioCampaignGearCatalog(c,'primary',blocked).state,'future');
  assert.equal(studioCampaignGearCatalog(c,'head','look:'+(force==='western'?'pasgt':'soviet-steel')).state,'available');
  assert.equal(applyStudioModeCommand(state,id,{kind:'equip',slot:'primary',itemId:blocked}),null);
  const next=applyStudioModeCommand(state,id,{kind:'equip',slot:'primary',itemId:unlocked});
  assert.ok(next&&next.mode==='campaign');
  assert.ok(next.campaign.funds<c.funds);
  assert.equal(next.campaign.inventory.serializedWeapons.length,c.inventory.serializedWeapons.length+1);
  assert.deepEqual(weaponOwnershipIssues(next.campaign),[]);
 }
});

test('B8: paired 48-operation career settlements, actual purchases and persistent advancement',()=>{
 for(const [force,early,modern,advanced,foreign] of [
  ['western','ar-m16a2','ar-m4a1','ar-mk18','ak-ak74'],
  ['eastern','ak-ak74','ak-ak74m','ak-ak105','ar-m16a2']]){
  let c=newOperationsCampaign(901,force),successes=0,supplied=false,modernized=false,advancedIssue=false;
  const purchase=id=>{
   const q=catalogWeaponQuote(c,id);
   assert.ok(q?.canPurchase,force+' '+id+' '+q?.authorization);
   const next=buyCatalogWeapon(c,id);
   assert.equal(c.funds-next.funds,q.price);
   assert.equal(next.inventory.serializedWeapons.length,c.inventory.serializedWeapons.length+1);
   c=next;
  };
  purchase(early);
  for(let i=0;i<48;i++){
   const job=c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day);
   assert.ok(job,force+' day '+c.day);
   c=acceptContract(c,job.id);
   assert.equal(c.activeContractId,job.id);
   const success=i%6!==5;
   const report={id:force+'-career-'+i,contractId:job.id,day:c.day,outcome:success?'success':'failure',grade:success?'A':'F',operationScore:success?92:45,elapsed:90,participatingIds:[...c.squadIds],casualties:[],objective:success,events:[],extractedIds:[...c.squadIds]};
   const next=resolveOperation(c,report);
   assert.equal(next.activeContractId,null);
   assert.equal(resolveOperation(next,report),next);
   if(success)successes++;
   assert.equal(operationsSuccessful(next),successes);
   assert.ok(operationsTier(next)>=operationsTier(c));
   assert.equal(next.history.at(-1).commandReceipt.successfulAfter,successes);
   c=next;
   if(success&&operationsAuthorization(c,'field','smoke').allowed&&!supplied){supplied=true;c=purchaseAmmo(c);c=purchaseMedical(c);assert.equal(operationsAuthorization(c,'field','smoke').allowed,true);}
   if(success&&catalogWeaponQuote(c,modern)?.canPurchase&&!modernized){modernized=true;purchase(modern);c=purchaseFlash(c);}
   if(success&&catalogWeaponQuote(c,advanced)?.canPurchase&&!advancedIssue){advancedIssue=true;purchase(advanced);}
   assert.equal(buyCatalogWeapon(c,foreign),c);
   assert.ok(c.funds>=0);
   assert.ok(Object.values(c.inventory.attachments).every(n=>Number.isInteger(n)&&n>=0));
   assert.ok(Object.values(c.equipmentEconomy.stock).every(n=>Number.isInteger(n)&&n>=0));
   assert.deepEqual(weaponOwnershipIssues(c),[]);
   if(i%8===0){
    const saved=readCampaign(JSON.stringify(c));assert.ok(saved,force+' save '+i);
    assert.equal(operationsSuccessful(saved),successes);c=saved;
   }
  }
  assert.ok(supplied&&modernized&&advancedIssue,'the staged purchases were exercised');
  assert.equal(successes,40);
  assert.equal(operationsTier(c),6);
  // Retained report history is a bounded UI archive; no capability is lost
  // when earlier successes are no longer visible in the archive.
  const rotated={...c,history:[]};
  assert.equal(operationsTier(rotated),6);
  assert.equal(operationsTier(readCampaign(JSON.stringify(rotated))),6);
  const old={...c};delete old.operationsSuccessfulCount;
  assert.equal(operationsSuccessful(readCampaign(JSON.stringify(old))),40);
  assert.equal(readCampaign(JSON.stringify({...c,operationsSuccessfulCount:-1})),null);
  assert.equal(readCampaign(JSON.stringify({...c,operationsSuccessfulCount:c.day+1})),null);
  const rest=standDownCampaignDay(c);assert.equal(operationsSuccessful(rest),40);
 }
});
test('B4: actual named quote prices control funds-locked purchases',()=>{
 const c=withSuccesses(newOperationsCampaign(991,'western'),39);
 const legacy=catalogWeaponQuote(c,'ar-m16a2'),modern=catalogWeaponQuote(c,'ar-m4a1');
 assert.equal(legacy.price,campaignCatalogWeaponPrice(c,legacy.presetId));
 assert.equal(modern.price,campaignCatalogWeaponPrice(c,modern.presetId));
 const limited={...c,funds:modern.price-1};
 assert.equal(catalogWeaponQuote(limited,modern.presetId).status,'funds-locked');
 assert.equal(buyCatalogWeapon(limited,modern.presetId),limited);
 const exact={...c,funds:modern.price};
 assert.equal(catalogWeaponQuote(exact,modern.presetId).canPurchase,true);
 assert.equal(buyCatalogWeapon(exact,modern.presetId).funds,0);
});
