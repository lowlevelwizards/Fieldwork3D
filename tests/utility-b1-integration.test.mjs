import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {fieldQuantity,replaceFieldQuantity} from '../src/equipment-field-inventory.ts';
import {quoteDeployedFieldUse,spendDeployedFieldItem} from '../src/equipment-deployed-field-use.ts';
import {availableThrowableOrders} from '../src/breach-utility-budget.ts';
import {createTacticalInteractionState} from '../src/breach-tactical-interaction-state.ts';
import {smokeObscures,advanceSmokeRegions,SMOKE_GAME_DURATION} from '../src/breach-utility-smoke.ts';
import {newSession,geometricallyVisible} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {newCampaign,purchaseUtilityStock} from '../src/campaign-state.ts';
import {quoteCampaignFieldStockChange} from '../src/equipment-campaign-field-stock.ts';
import {reconcileCampaignFieldInventory} from '../src/equipment-mission-field-reconciliation.ts';

const kit=()=>{const base=initialEquipmentLoadout();return {...base,fieldInventory:{version:1,stacks:[
 {itemId:'flashbang',quantity:1,location:'rig'},
 {itemId:'smoke',quantity:1,location:'rig'},
 {itemId:'frag',quantity:1,location:'rig'}]}};};
test('separate fictional utility items reserve and consume only their own stock',()=>{
 const a={id:'a',equipment:kit(),flashCharges:1,wedgeRemaining:0,restraintRemaining:0,spareMagazines:[],plan:[]};
 for(const item of ['smoke','frag']){
  assert.equal(availableThrowableOrders(item,0,[a],'a'),1);
  a.plan.push({kind:'flash',utilityItem:item});
  assert.equal(availableThrowableOrders(item,0,[a],'a'),0);
  a.plan.pop();
  assert.equal(quoteDeployedFieldUse(a,item).available,true);
  assert.equal(spendDeployedFieldItem(a,item),true);
  assert.equal(spendDeployedFieldItem(a,item),false);
  assert.equal(fieldQuantity(a.equipment.fieldInventory,item),0);
  assert.equal(a.flashCharges,1);
 }
 assert.equal(availableThrowableOrders('flashbang',1,[a],'a'),1);
});
test('target selection atomically replaces the preceding utility and preserves old flash identity',()=>{
 const t=createTacticalInteractionState();
 t.armDoorFlash('door-a');t.toggleThrowable('smoke');
 assert.equal(t.flashDoorId,null);assert.equal(t.label,'SMOKE');
 t.toggleThrowable('frag');assert.equal(t.label,'FRAG');
 t.toggleFlash();assert.equal(t.throwableItem,'flashbang');
 assert.equal(t.label,'FLASH');assert.equal(t.cancel(),true);
});
test('fictional smoke regions expire deterministically and preserve replay snapshots',()=>{
 const s=newSession();
 s.smokeRegions=[{id:100,p:{x:100,y:100},age:1,ownerSide:'blue'}];
 assert.equal(smokeObscures(s.smokeRegions,{x:80,y:100},{x:120,y:100}),true);
 assert.equal(smokeObscures(s.smokeRegions,{x:80,y:200},{x:120,y:200}),false);
 const saved=snapshot(s);
 s.smokeRegions=advanceSmokeRegions(s.smokeRegions,SMOKE_GAME_DURATION);
 assert.deepEqual(s.smokeRegions,[]);
 applyReplayFrame(s,saved);
 assert.equal(s.smokeRegions[0].age,1);
 s.smokeRegions[0].age=3;
 assert.equal(saved.smokeRegions[0].age,1);
 const old=newSession();applyReplayFrame(s,snapshot(old));
 assert.equal(s.smokeRegions,undefined);
});
test('observation rejects the fictional obscuration state before cached optical sight',()=>{
 const s=newSession(),a=s.operators[0],b=s.operators.find(x=>x.side!==a.side);
 assert.ok(b);
 a.p={x:100,y:100};b.p={x:130,y:100};a.heading=0;
 s.smokeRegions=[{id:1,p:{x:115,y:100},age:1}];
 assert.equal(geometricallyVisible(a,b,s),false);
});
test('Campaign issue is finite, independent and mission settlement cannot mint new items',()=>{
 const base=newCampaign(77),before=initialEquipmentLoadout();
 const after={...before,fieldInventory:replaceFieldQuantity(before.fieldInventory,'smoke',1)};
 assert.equal(quoteCampaignFieldStockChange(base,before,after).ok,false);
 const supplied=purchaseUtilityStock(base,'smoke');
 assert.equal(supplied.supplies.smoke,2);
 const q=quoteCampaignFieldStockChange(supplied,before,after);
 assert.equal(q.ok,true);assert.equal(q.stock.smoke,1);
 assert.equal(q.stock.flash,supplied.supplies.flash);
 const spent={version:1,stacks:after.fieldInventory.stacks.filter(x=>x.itemId!=='smoke')};
 const settled=reconcileCampaignFieldInventory(after,[],spent);
 assert.ok(settled);assert.equal(fieldQuantity(settled,'smoke'),0);
 assert.equal(reconcileCampaignFieldInventory(before,[],after.fieldInventory),null);
});

import {replenishCampaignFieldPieces} from '../src/equipment-campaign-field-stock.ts';
import {quoteCampaignSquadRefill,refillCampaignSquad} from '../src/equipment-campaign-squad-refill.ts';
import {captureEffectEvidence,effectSampleAllows,smokeEffectRow} from '../src/breach-replay-effect-evidence.ts';
import {visibleThrowableCanisters} from '../src/equipment-field-visuals.ts';
import {utilityVisualProfile} from '../src/breach-utility-kind.ts';
import {liveAudioCuesForEvent} from '../src/breach-audio-event-cues.ts';

test('refill restores only remembered utility stock, with a finite shortfall and no double issue',()=>{
 const base=newCampaign(77),id=base.squadIds[0];
 const target={version:1,stacks:[{itemId:'smoke',quantity:2,location:'rig'},{itemId:'frag',quantity:1,location:'rig'}]};
 const c={...base,supplies:{...base.supplies,smoke:1,frag:1},operators:base.operators.map(o=>o.id===id?{...o,magazines:[],loadout:{...o.loadout,fieldInventory:{version:1,stacks:[]}},fieldRestockLayout:target}:o)};
 const q=replenishCampaignFieldPieces(c,id);
 assert.equal(q.utilities.smoke.wanted,2);
 assert.equal(q.utilities.smoke.issued,1);
 assert.equal(q.utilities.smoke.short,1);
 assert.equal(q.utilities.frag.issued,1);
 assert.equal(q.result.supplies.smoke,0);
 assert.equal(q.result.supplies.frag,0);
 assert.equal(replenishCampaignFieldPieces(q.result,id).result,q.result);
 assert.equal(c.supplies.smoke,1);
 const squad=quoteCampaignSquadRefill(c);
 const result=refillCampaignSquad(c);
 assert.equal(squad.utilities.smoke.issued,(c.supplies.smoke??0)-(result.supplies.smoke??0));
 assert.equal(squad.utilities.frag.issued,(c.supplies.frag??0)-(result.supplies.frag??0));
 assert.equal(squad.partial,true);
});
test('personal smoke evidence is sampled, observer-specific and fails closed for old frames',()=>{
 const s=newSession(),blue=s.operators.filter(a=>a.side==='blue'&&a.health>0);
 assert.ok(blue.length>1);
 const region={id:99,p:{x:100,y:100},age:1,ownerSide:'blue'};
 s.smokeRegions=[region];
 const sample=captureEffectEvidence(s,undefined,(_s,a)=>a.id===blue[0].id);
 const row=smokeEffectRow(region);
 assert.equal(effectSampleAllows(sample,s.seconds,blue[0].id,row),true);
 assert.equal(effectSampleAllows(sample,s.seconds,blue[1].id,row),false);
 assert.equal(effectSampleAllows(undefined,s.seconds,blue[0].id,row),false);
 assert.equal(effectSampleAllows(sample,s.seconds,blue[0].id,smokeEffectRow({...region,age:2})),false);
});
test('visible utility identity is derived from physical issue and the bounded legacy sockets',()=>{
 const visible=visibleThrowableCanisters(kit(),1);
 assert.deepEqual(visible.map(v=>v.item),['flashbang','smoke','frag']);
 assert.equal(new Set(visible.map(v=>v.location+':'+v.index)).size,3);
 assert.deepEqual(visibleThrowableCanisters(kit(),0).map(v=>v.item),['smoke','frag']);
 assert.notDeepEqual(utilityVisualProfile('smoke'),utilityVisualProfile('frag'));
 assert.ok(liveAudioCuesForEvent('ROOK SMOKE OUT').length);
 assert.notEqual(liveAudioCuesForEvent('SMOKE ACTIVE')[0].id,liveAudioCuesForEvent('FRAG EFFECT COMPLETE')[0].id);
});
