import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyInformation,copyInformation,informationVisible,markLocation,recordInspection,inspectionClue,MAX_INFORMATION_MARKERS,MAX_INSPECTION_REPORTS,MARK_SECONDS} from '../src/breach-information.ts';
import {initialIntel,intelSnapshot,intelRestore,rememberDoorObservation} from '../src/breach-intel.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {availableMarkerOrders} from '../src/breach-utility-budget.ts';
import {fieldQuantity} from '../src/equipment-field-inventory.ts';
import {quoteDeployedFieldUse,spendDeployedFieldItem} from '../src/equipment-deployed-field-use.ts';
import {quoteCampaignFieldStockChange} from '../src/equipment-campaign-field-stock.ts';
import {newCampaign,purchaseUtilityStock} from '../src/campaign-state.ts';
import {canUseEntryTool} from '../src/equipment-entry-tools.ts';
import {entryToolVerdict} from '../src/breach-entry-tools.ts';
import {newSession,team,planInformationMarker} from '../src/breach-game.ts';
import {createEntryOrderHandler} from '../src/breach-order-entry.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

const p={x:100,y:100},door={id:'UT4',a:{x:100,y:80},b:{x:100,y:120},open:false,openedAt:0};
const kit=(quantity)=>({...initialEquipmentLoadout(),fieldInventory:{version:1,stacks:quantity?[{itemId:'chem-light',quantity,location:'rig'}]:[]}});
test('annotation and inspection are bounded and do not discover architecture or objectives',()=>{
 const intel=initialIntel('true-blind',undefined,[door]);
 const before=intelSnapshot(intel);
 const info=intel.information=emptyInformation();
 for(let id=0;id<MAX_INFORMATION_MARKERS;id++)assert.equal(markLocation(info,{id,authorId:'a',at:1,p}),true);
 assert.equal(markLocation(info,{id:1000,authorId:'a',at:1,p}),false);
 recordInspection(info,{doorId:door.id,authorId:'a',at:1,p,clue:'UNCLASSIFIED'});
 const after=intelSnapshot(intel);delete after.information;
 assert.deepEqual(after,before);
});
test('inspection is an authored space clue, never an actor or an objective query',()=>{
 assert.equal(inspectionClue(undefined,door),'UNCLASSIFIED');
 const site={rooms:[{x:100,y:50,w:60,h:100,kind:'hall'}],objective:p,enemySpawns:[p]};
 assert.equal(inspectionClue(site,door),'CIRCULATION SPACE');
 assert.equal(inspectionClue({...site,objective:{x:900,y:900},enemySpawns:[]},door),'CIRCULATION SPACE');
 assert.equal(inspectionClue({...site,rooms:[...site.rooms,{x:50,y:50,w:50,h:100,kind:'room'}]},door),'UNCLASSIFIED');
 const camera=setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-camera');
 assert.equal(canUseEntryTool(camera,'inspect'),true);
 assert.equal(canUseEntryTool(initialEquipmentLoadout(),'inspect'),false);
 assert.equal(entryToolVerdict(door,'inspect').allowed,true);
});
test('snapshot and personal replay disclosure have independent historical information',()=>{
 const s=newSession();s.intel.information=emptyInformation();
 rememberDoorObservation(s.intel,door,3);
 markLocation(s.intel.information,{id:1,authorId:'a',at:3,p});
 recordInspection(s.intel.information,{doorId:door.id,authorId:'b',at:3,p,clue:'INTERIOR SPACE'});
 const frame=snapshot(s);
 const c=copyInformation(s.intel.information);
 c.markers[0].p.x=0;assert.equal(s.intel.information.markers[0].p.x,100);
 const restored=intelRestore(intelSnapshot(s.intel));assert.equal(restored.information.doorObservedAt[door.id],3);
 assert.equal(informationVisible(c.markers[0],2),false);
 assert.equal(informationVisible(c.markers[0],3,true,'b'),false);
 assert.equal(informationVisible(c.markers[0],3,true,'a'),true);
 s.intel.information.markers=[];applyReplayFrame(s,frame);
 assert.equal(s.intel.information.markers.length,1);
 const old=snapshot(newSession());delete old.intel.information;applyReplayFrame(s,old);
 assert.equal(s.intel.information,undefined);
});
test('marker reservation and HQ authorization are finite and independent',()=>{
 const a={equipment:kit(2),plan:[],flashCharges:2,wedgeRemaining:0,restraintRemaining:0,spareMagazines:[]};
 assert.equal(availableMarkerOrders(a),2);a.plan.push({kind:'tool',toolMethod:'mark-location'});
 assert.equal(availableMarkerOrders(a),1);
 assert.equal(quoteDeployedFieldUse(a,'chem-light').available,true);
 assert.equal(spendDeployedFieldItem(a,'chem-light'),true);
 assert.equal(fieldQuantity(a.equipment.fieldInventory,'chem-light'),1);assert.equal(a.flashCharges,2);
 const base=newCampaign(77);
 assert.equal(quoteCampaignFieldStockChange(base,kit(0),kit(1)).ok,false);
 const issued=purchaseUtilityStock(base,'chem-light');
 const quote=quoteCampaignFieldStockChange(issued,kit(0),kit(1));
 assert.equal(quote.ok,true);assert.equal(quote.stock['chem-light'],1);
});
test('actual marker order consumes only once and records the actual reached position',()=>{
 const s=newSession(),a=team(s)[0];a.equipment=kit(1);a.p={...p};a.lastHitAt=-100;
 a.plan=[];assert.equal(planInformationMarker(s,a.id),true);
 const n=a.plan[0];assert.equal(n.toolMethod,'mark-location');
 const handler=createEntryOrderHandler({notify:()=>{},battleEvent:()=>{},hear:()=>{}});
 a.actionTimer=MARK_SECONDS+1;
 assert.equal(handler(s,a,n,.1),true);
 assert.equal(fieldQuantity(a.equipment.fieldInventory,'chem-light'),0);
 assert.equal(s.intel.information.markers.length,1);
 assert.deepEqual(s.intel.information.markers[0].p,p);
 assert.equal(a.plan.length,0);
});

test('invalid and out-of-order information cannot replace newer valid observations',()=>{
 const info=emptyInformation();
 const valid={doorId:'door',authorId:'rook',at:8,p,clue:'INTERIOR SPACE'};
 recordInspection(info,valid);
 for(const invalid of [{...valid,at:7},{...valid,at:NaN},{...valid,p:{x:Infinity,y:0}},{...valid,authorId:''}]){
  recordInspection(info,invalid);
  assert.deepEqual(info.reports,[valid]);
 }
 assert.equal(markLocation(info,{id:1,authorId:'rook',at:-1,p}),false);
 assert.equal(markLocation(info,{id:1,authorId:'',at:1,p}),false);
 assert.equal(informationVisible({authorId:'rook',at:-1},8),false);
 assert.equal(informationVisible(valid,7),false);
 assert.equal(informationVisible(valid,8,true),false);
 assert.equal(informationVisible(valid,8,true,'rook'),true);
 recordInspection(info,{...valid,at:9,clue:'UNCLASSIFIED'});
 assert.equal(info.reports.length,1);
 assert.equal(info.reports[0].at,9);
});
test('inspection report retention is bounded and author-specific',()=>{
 const info=emptyInformation();
 for(let i=0;i<MAX_INSPECTION_REPORTS+2;i++)
  recordInspection(info,{doorId:'d'+i,authorId:'rook',at:i,p,clue:'UNCLASSIFIED'});
 assert.equal(info.reports.length,MAX_INSPECTION_REPORTS);
 assert.equal(info.reports[0].doorId,'d2');
 recordInspection(info,{...info.reports.at(-1),authorId:'moss',at:1000});
 assert.equal(info.reports.length,MAX_INSPECTION_REPORTS);
 assert.equal(info.reports.filter(r=>informationVisible(r,1000,true,'moss')).length,1);
});
