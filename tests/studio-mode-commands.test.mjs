import test from 'node:test';import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {studioAppearanceGroups} from '../src/studio/appearance-model.ts';
import {applyStudioModeCommand,studioModeMembers} from '../src/studio/mode-commands.ts';
test('Quick Play command projection keeps unrelated operator data and uses canonical identity rules',()=>{
 const state={mode:'quick',roster:initialRoster()},m=state.roster.members[0],before=structuredClone(state);
 const next=applyStudioModeCommand(state,m.id,{kind:'rename',name:'SCOUT'});
 assert.equal(next.roster.members[0].callsign,'SCOUT');assert.deepEqual(next.roster.members.slice(1),state.roster.members.slice(1));
 assert.deepEqual(state,before);assert.equal(applyStudioModeCommand(state,'missing',{kind:'refit'}),null);
 assert.equal(studioModeMembers(state).length,state.roster.members.length);
});
test('Campaign projection never grants secondary or reroll authority',()=>{
 const m=initialRoster().members[0];
 const c={mode:'campaign',campaign:{activeContractId:null,operators:[{...m,status:'available',recoveryDays:0,shotsFired:0}]}};
 assert.equal(studioModeMembers(c)[0].id,m.id);
 assert.equal(applyStudioModeCommand(c,m.id,{kind:'secondary',recipe:null}),null);
 assert.equal(applyStudioModeCommand(c,m.id,{kind:'reroll'}),null);
 assert.equal(applyStudioModeCommand({...c,campaign:{...c.campaign,activeContractId:'active'}},m.id,{kind:'rename',name:'NEW'}),null);
});

test('restoring a wardrobe through mode authority preserves physical equipment and other operators',()=>{
 const state={mode:'quick',roster:initialRoster()},member=state.roster.members[0],original=structuredClone(member.wardrobe);
 const alternative=studioAppearanceGroups(member.loadout,member.wardrobe,'head',member.appearanceSeed).find(g=>g.id==='identity-skin').choices.find(c=>!c.selected);
 assert.ok(alternative);
 const changed=applyStudioModeCommand(state,member.id,{kind:'appearance',slot:'head',group:'identity-skin',choice:alternative.id});
 assert.notDeepEqual(changed.roster.members[0].wardrobe,original);
 const restored=applyStudioModeCommand(changed,member.id,{kind:'wardrobe',wardrobe:original});
 assert.deepEqual(restored.roster.members[0].wardrobe,member.wardrobe);
 assert.deepEqual(restored.roster.members[0].loadout,member.loadout);assert.deepEqual(restored.roster.members.slice(1),state.roster.members.slice(1));
});

test('bulk removal cannot publish partial failure or affect unrelated operators',()=>{const state={mode:'quick',roster:initialRoster()},id=state.roster.members[0].id,original=structuredClone(state);const next=applyStudioModeCommand(state,id,{kind:'clear-optional'});assert.deepEqual(state,original);if(next){const m=next.roster.members[0];for(const slot of ['primary','top','legs','feet'])assert.equal(m.loadout.slots[slot],original.roster.members[0].loadout.slots[slot]);assert.deepEqual(next.roster.members.slice(1),original.roster.members.slice(1));for(const [slot,empty] of [['head','head-none'],['armor','armor-none'],['rig','rig-none'],['backpack','backpack-none'],['belt','belt-none']])assert.equal(m.loadout.slots[slot],empty);}assert.equal(applyStudioModeCommand(state,'missing',{kind:'clear-optional'}),null);});

test('category removal is isolated and clears cosmetic accessories through the mode owner',()=>{const initial={mode:'quick',roster:initialRoster()},id=initial.roster.members[0].id;const withWrist=applyStudioModeCommand(initial,id,{kind:'appearance',slot:'hands',group:'wrist',choice:'watch'});const before=structuredClone(withWrist);const next=applyStudioModeCommand(withWrist,id,{kind:'clear-optional',slots:['hands']});assert.ok(next);assert.equal(next.roster.members[0].wardrobe.styles.wrist,'wrist-none');assert.equal(next.roster.members[0].loadout.slots.hands,'hands-none');for(const [slot,value] of Object.entries(before.roster.members[0].loadout.slots))if(slot!=='hands')assert.equal(next.roster.members[0].loadout.slots[slot],value);assert.deepEqual(next.roster.members.slice(1),before.roster.members.slice(1));assert.deepEqual(withWrist,before);});

import {newCampaign} from '../src/campaign-state.ts';
import {quoteStudioCampaignResupply,studioCampaignStock} from '../src/studio/campaign-resupply.ts';
import {kitMedicalSupplies,medicalSupplyCount} from '../src/equipment-medical-supplies.ts';
test('Campaign Carry resupply spends real HQ stock in a detached proposal; denied fit and contract leave state unchanged',()=>{const c=newCampaign(123),o=c.operators[0],id=o.id;const loadout={...o.loadout,slots:{...o.loadout.slots,medical:'medical-basic'}};const empty={tourniquet:0,'field-dressing':0,'trauma-dressing':0};const state={...c,operators:c.operators.map(m=>m.id===id?{...m,loadout,medicalSupplies:empty,magazine:0}:m)};const original=structuredClone(state);const med=quoteStudioCampaignResupply(state,id,'medical');assert.ok(med.ok);assert.equal(med.spent,1);assert.equal(med.state.supplies.medical,state.supplies.medical-1);assert.equal(medicalSupplyCount(med.state.operators[0].medicalSupplies),medicalSupplyCount(kitMedicalSupplies(loadout)));assert.equal(studioCampaignStock(med.state,id).medicalHeld,3);const ammo=quoteStudioCampaignResupply(state,id,'ammo');if(ammo.ok){assert.ok(ammo.spent>0);assert.equal(ammo.state.supplies.ammo,state.supplies.ammo-ammo.spent);assert.deepEqual(ammo.state.operators.slice(1),state.operators.slice(1));}assert.deepEqual(state,original);assert.equal(quoteStudioCampaignResupply({...state,activeContractId:'active'},id,'medical').ok,false);assert.equal(quoteStudioCampaignResupply({...state,supplies:{...state.supplies,medical:0}},id,'medical').ok,false);});
