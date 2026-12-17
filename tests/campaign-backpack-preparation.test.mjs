import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,newOperationsCampaign,equipCampaignCarryGear,readCampaign} from '../src/campaign-state.ts';
import {createCampaignRules} from '../src/campaign-rules.ts';
import {newDispatchPilotCampaign,newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {DISPATCH_PLAYABLE_REFERENCE_IDS} from '../src/dispatch-campaign-setup.ts';
import {quoteUnifiedPreparation,backpackRemovalFitHint} from '../src/equipment-unified-preparation.ts';
import {setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {setWardrobeStyle,resolvedWardrobe} from '../src/operator-wardrobe-data.ts';
import {applyStudioModeCommand} from '../src/studio/mode-commands.ts';

test('new campaign starts are fitted without a backpack, including historical Dispatch',()=>{
 const campaigns=[newCampaign(10),newCampaign(10,createCampaignRules('wasteland')),
  newDispatchPatrolCareer(10),newOperationsCampaign(10),newOperationsCampaign(10,'western'),newOperationsCampaign(10,'eastern'),
  ...DISPATCH_PLAYABLE_REFERENCE_IDS.map(referenceId=>newDispatchPilotCampaign(10,{referenceId,
   preset:'historical',timeMode:'fixed',equipmentScope:'department',unlockMode:'historical',economy:'standard',startingInventory:'issued'}))];
 for(const c of campaigns)for(const o of c.operators){
  assert.equal(o.loadout.slots.backpack,'backpack-none');
  assert.equal(resolvedWardrobe(o.wardrobe,o.loadout).packStyle,'no-pack');
  assert.equal(o.reserve,o.magazines.reduce((n,m)=>n+m.rounds,0));
  const fit=quoteUnifiedPreparation(o,{kind:'refit'});
  assert.equal(fit.ok,true,o.callsign+' '+fit.reason);
  assert.ok(fit.manifest.placements.every(p=>p.carrier!=='backpack'));
 }
});
function olderOperator(){
 const campaign=newCampaign(10,createCampaignRules('operations'));
 const person=campaign.operators[0];
 const slot=(slot,id)=>{person.loadout=setEquipmentChoice(person.loadout,slot,id);};
 slot('rig','rig-full');slot('backpack','backpack-field');slot('utility','utility-light');slot('tactical','tactical-none');
 person.loadout.fieldInventory={version:1,stacks:[]};
 person.wardrobe=setWardrobeStyle(setWardrobeStyle(person.wardrobe,'rigStyle','field-webbing'),'packStyle','field-pack');
 person.magazines=person.magazines.slice(0,1).map(m=>({...m,location:'backpack'}));
 person.reserve=person.magazines[0].rounds;
 return {campaign,person,slot};
}
test('a saved pack is retained until removal; a spare, flashlight and medkit all refit elsewhere',()=>{
 const {campaign,person}=olderOperator();
 assert.equal(readCampaign(JSON.stringify(campaign)).operators[0].loadout.slots.backpack,'backpack-field');
 const result=applyStudioModeCommand({mode:'campaign',campaign},person.id,{kind:'equip',slot:'backpack',itemId:'look:no-pack'});
 assert.ok(result,quoteUnifiedPreparation(person,{kind:'gear',slot:'backpack',id:'backpack-none'}).reason);
 const op=result.campaign.operators[0];
 assert.equal(op.loadout.slots.backpack,'backpack-none');
 assert.equal(op.loadout.slots.primary,person.loadout.slots.primary);
 assert.equal(op.loadout.slots.utility,'utility-light');
 assert.equal(op.loadout.slots.medical,'medical-basic');
 assert.equal(op.reserve,person.reserve);
 assert.equal(op.loadedMagazineId,person.loadedMagazineId);
 assert.deepEqual(op.medicalSupplies,person.medicalSupplies);
 assert.deepEqual(op.magazines.map(m=>[m.id,m.rounds]),person.magazines.map(m=>[m.id,m.rounds]));
 const {manifest}=quoteUnifiedPreparation(op,{kind:'refit'});
 for(const id of [op.magazines[0].id,'kit:utility','kit:medical'])
  assert.ok(manifest.placements.some(p=>p.carrier!=='backpack'&&p.itemIds.includes(id)),id);
});
test('oversize gear leaves the original pack and kit intact, with a specific hint',()=>{
 const {campaign,person,slot}=olderOperator();slot('medical','medical-trauma');
 assert.match(backpackRemovalFitHint(person),/Not enough room outside the backpack/);
 assert.equal(equipCampaignCarryGear(campaign,person.id,'backpack','backpack-none','unified'),campaign);
 assert.equal(person.loadout.slots.backpack,'backpack-field');
 assert.equal(person.loadout.slots.medical,'medical-trauma');
});
