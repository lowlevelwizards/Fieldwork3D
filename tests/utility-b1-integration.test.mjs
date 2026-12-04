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
