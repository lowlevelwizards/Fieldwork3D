import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {quoteUnifiedFieldContent,quoteUnifiedWedgeReturn,consumeUnifiedContent} from './equipment-unified-deployed.ts';
/** L2.12F2: tactical use of a physically issued field consumable.
 * A TeamActor's existing live charge is the simulation authority. Its
 * detached deployment equipment is the placement/location manifest, not a
 * second source of free charges. Failed orders never mutate either value.
 */
import type {TeamActor} from './breach-game.ts';
import {CARRY_ACCESS_SECONDS} from './equipment-carry-placement.ts';
import {FIELD_ITEMS,fieldQuantity,consumeFieldStackUnit,
 fieldCarryReport,initialFieldInventory,type FieldCarryLocation,
 type FieldInventory} from './equipment-field-inventory.ts';

export type LiveFieldItem='flashbang'|'wedge'|'zip-tie'|'smoke'|'frag'|'door-charge'|'chem-light';
type LiveFieldActor=Pick<TeamActor,
 'equipment'|'spareMagazines'|'flashCharges'|'wedgeRemaining'|'restraintRemaining'|'unifiedCarry'>&Partial<Pick<TeamActor,'weaponConfiguration'|'magazine'|'reserve'|'insertedMagazineId'|'medicalSupplies'|'groundedPrimaryId'|'shieldState'|'loadMovementScale'>>;
function refresh(actor:LiveFieldActor){
 if(typeof actor.magazine==='number'&&typeof actor.reserve==='number'&&typeof actor.loadMovementScale==='number')refreshCarriedBurden(actor as TeamActor);
}
export type FieldUseQuote={
 available:boolean;accessSeconds:number;location:FieldCarryLocation|null;
 contentId?:string;
};
const counters:Readonly<Partial<Record<LiveFieldItem,
 'flashCharges'|'wedgeRemaining'|'restraintRemaining'>>>={
 flashbang:'flashCharges',wedge:'wedgeRemaining','zip-tie':'restraintRemaining'
};
const preference:Readonly<Record<LiveFieldItem,readonly FieldCarryLocation[]>>={
 flashbang:['rig','belt','backpack','pocket'],
 wedge:['belt','rig','pocket','backpack'],
 'zip-tie':['belt','rig','pocket','backpack'],
 smoke:['rig','belt','backpack'],frag:['rig','belt','backpack'],'door-charge':['rig','backpack'],'chem-light':['rig','belt','pocket','backpack']
};
const inventoryOf=(actor:LiveFieldActor):FieldInventory|null=>
 actor.equipment?(actor.equipment.fieldInventory??
  initialFieldInventory(actor.equipment)):null;
/** Fixed order, bounded to four physical locations. No range check, scan,
 * or new cache on the 60 Hz simulation frame.
 */
export function quoteDeployedFieldUse(
 actor:LiveFieldActor,item:LiveFieldItem):FieldUseQuote{
 const key=counters[item];
 if(key?actor[key]<=0:!FIELD_ITEMS[item].usable)return {available:false,accessSeconds:Infinity,location:null};
 const inventory=inventoryOf(actor);
 // Historical/synthetic actors without a deployed loadout keep the earlier
 // counter-only contract; this does not issue stock or bypass equipped gear.
 if(!inventory)return {available:!!key,accessSeconds:key?0:Infinity,location:null};
 if(actor.unifiedCarry){
  const q=quoteUnifiedFieldContent(actor.unifiedCarry,item,inventory);
  return q?{available:true,accessSeconds:q.accessSeconds,location:q.location,contentId:q.id}:
   {available:false,accessSeconds:Infinity,location:null};
 }
 for(const location of preference[item]){
  if(inventory.stacks.some(row=>row.itemId===item&&
      row.location===location&&row.quantity>0)){
   return {available:true,accessSeconds:CARRY_ACCESS_SECONDS[location],
    location};
  }
 }
 return {available:false,accessSeconds:Infinity,location:null};
}
/** Called only at the actual successful GO-time effect. The caller resolves
 * physics, target and mission-wide limits BEFORE committing the one item.
 */
export function spendDeployedFieldItem(
 actor:LiveFieldActor,item:LiveFieldItem):boolean{
 const quote=quoteDeployedFieldUse(actor,item);
 if(!quote.available)return false;
 const key=counters[item];
 if(!actor.equipment||!quote.location){
  if(!key)return false;
  actor[key]--;return true;
 }
 const inventory=inventoryOf(actor)!;
 const next=consumeFieldStackUnit(inventory,item,quote.location);
 if(!next)return false;
 if(actor.unifiedCarry&&(!quote.contentId||!consumeUnifiedContent(actor,quote.contentId)))return false;
 actor.equipment={...actor.equipment,fieldInventory:next};
 if(key)actor[key]--;
 refresh(actor);return true;
}
/** An UNWEDGE physically returns one of the placed wedges to its owner.
 * No fresh supply is created: there must already be a real wedged door,
 * validated by the order handler. The existing packing ledger decides if
 * the returning wedge fits. If not, the removed wedge is not conjured into
 * an overflowing carrier.
 */
export function restoreDeployedWedge(actor:LiveFieldActor):boolean{
 if(actor.equipment?.slots.utility!=='utility-wedge')return false;
 const kit=actor.equipment,inventory=inventoryOf(actor)!;
 const total=fieldQuantity(inventory,'wedge');
 if(total>=FIELD_ITEMS.wedge.maxPerOperator||
    actor.wedgeRemaining>=FIELD_ITEMS.wedge.maxPerOperator)return false;
 if(actor.unifiedCarry){
  const q=quoteUnifiedWedgeReturn(actor.unifiedCarry,inventory);if(!q)return false;
  const stacks=inventory.stacks.map(row=>({...row}));
  const row=stacks.find(r=>r.itemId==='wedge'&&r.location===q.location);
  if(row)row.quantity++;else stacks.push({itemId:'wedge',location:q.location,quantity:1});
  actor.equipment={...kit,fieldInventory:{version:1,stacks}};
  actor.unifiedCarry={...actor.unifiedCarry,manifest:q.manifest};
  actor.wedgeRemaining++;refresh(actor);return true;
 }
 const locations:readonly FieldCarryLocation[]=['belt','rig','pocket','backpack'];
 for(const location of locations){
  if(!FIELD_ITEMS.wedge.locations.includes(location))continue;
  const stacks=inventory.stacks.map(row=>({...row}));
  const row=stacks.find(entry=>entry.itemId==='wedge'&&entry.location===location);
  if(row)row.quantity++;else stacks.push({itemId:'wedge',location,quantity:1});
  const candidate:FieldInventory={version:1,stacks};
  if(!fieldCarryReport(kit,actor.spareMagazines,candidate).valid)continue;
  actor.equipment={...kit,fieldInventory:candidate};
  actor.wedgeRemaining++;
  refresh(actor);return true;
 }
 return false;
}
