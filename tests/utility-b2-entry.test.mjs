import test from 'node:test';
import assert from 'node:assert/strict';
import {initDoor,markDoorLatchFailed,doorClear,advanceDoor} from '../src/breach-door.ts';
import {entryToolVerdict} from '../src/breach-entry-tools.ts';
import {initialIntel,rememberDoorObservation,knownEntryDoor,intelSnapshot,intelRestore} from '../src/breach-intel.ts';
import {availableWedgeOrders,availableChargeOrders} from '../src/breach-utility-budget.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {quoteDeployedFieldUse,spendDeployedFieldItem} from '../src/equipment-deployed-field-use.ts';
import {fieldQuantity} from '../src/equipment-field-inventory.ts';
import {reconcileSquadFieldTransfers} from '../src/equipment-mission-field-reconciliation.ts';
import {newCampaign,purchaseUtilityStock} from '../src/campaign-state.ts';
import {quoteCampaignFieldStockChange} from '../src/equipment-campaign-field-stock.ts';

const door=()=>initDoor({id:'UT3',a:{x:200,y:250},b:{x:238,y:250},open:false,openedAt:0,locked:true},0);
const kit=(item,quantity)=>({...setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-wedge'),fieldInventory:{version:1,stacks:quantity?[{itemId:item,quantity,location:item==='wedge'?'belt':'rig'}]:[]}});
test('shared latch outcome keeps physical leaf movement authoritative',()=>{
 const d=door(),fraction=d.openFraction;
 d.chargePrepared=true;
 markDoorLatchFailed(d);
 assert.equal(d.latchBroken,true);assert.equal(d.locked,false);
 assert.equal(d.open,true);assert.equal(d.openFraction,fraction);
 assert.equal(d.chargePrepared,undefined);
 assert.equal(doorClear(d),false);
 assert.equal(entryToolVerdict(d,'wedge').allowed,false);
});
test('remembered door utility state never exposes subsequent unseen changes',()=>{
 const d=door(),intel=initialIntel('floor-plan',undefined,[d]);
 assert.equal(knownEntryDoor(intel,d,false).locked,false);
 rememberDoorObservation(intel,d);
 d.wedged=true;d.chargePrepared=true;
 assert.notEqual(knownEntryDoor(intel,d,false).wedged,true);
 assert.equal(knownEntryDoor(intel,d,true).wedged,true);
 rememberDoorObservation(intel,d);
 const copy=intelRestore(intelSnapshot(intel));
 d.wedged=false;delete d.chargePrepared;
 assert.equal(knownEntryDoor(copy,d,false).wedged,true);
 assert.equal(knownEntryDoor(copy,d,false).chargePrepared,true);
});
test('wedge reservation counts only actual queued placements',()=>{
 const a={wedgeRemaining:2,plan:[{kind:'tool',toolMethod:'wedge'},{kind:'tool',toolMethod:'unwedge'}]};
 assert.equal(availableWedgeOrders(a),1);
 a.plan.push({kind:'tool',toolMethod:'wedge'});
 assert.equal(availableWedgeOrders(a),0);
 a.plan.pop();assert.equal(availableWedgeOrders(a),1);
});
test('fictional door utility is backed by carried stock and a finite HQ ledger',()=>{
 const c=newCampaign(77),before=kit('door-charge',0),after=kit('door-charge',1);
 assert.equal(quoteCampaignFieldStockChange(c,before,after).ok,false);
 const supplied=purchaseUtilityStock(c,'door-charge');
 const q=quoteCampaignFieldStockChange(supplied,before,after);
 assert.equal(q.ok,true);assert.equal(q.stock['door-charge'],1);
 const a={equipment:after,plan:[],flashCharges:0,wedgeRemaining:0,restraintRemaining:0,spareMagazines:[]};
 assert.equal(availableChargeOrders(a),1);
 a.plan.push({kind:'tool',toolMethod:'prepare-charge'});
 assert.equal(availableChargeOrders(a),0);
 assert.equal(quoteDeployedFieldUse(a,'door-charge').available,true);
 assert.equal(spendDeployedFieldItem(a,'door-charge'),true);
 assert.equal(spendDeployedFieldItem(a,'door-charge'),false);
});
test('squad wedge settlement accepts conservation but rejects minted stock or incomplete reports',()=>{
 const rows=[{id:'a',saved:kit('wedge',2),magazines:[],raw:kit('wedge',1).fieldInventory},
 {id:'b',saved:kit('wedge',0),magazines:[],raw:kit('wedge',1).fieldInventory}];
 const q=reconcileSquadFieldTransfers(rows);
 assert.ok(q);assert.equal(fieldQuantity(q.get('b'),'wedge'),1);
 assert.equal(reconcileSquadFieldTransfers([{...rows[0],raw:kit('wedge',2).fieldInventory},rows[1]]),null);
 assert.equal(reconcileSquadFieldTransfers([rows[0],{...rows[1],raw:undefined}]),null);
});
