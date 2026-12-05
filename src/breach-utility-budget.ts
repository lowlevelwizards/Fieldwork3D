/** Shared authored-order reservation calculation.
 * Pure projection: no inventory mutation, physical access or effect authority.
 * Existing flash orders and save records remain unchanged. Other item types
 * can opt into the same contract only after their deployment path is enabled.
 */
import {FIELD_ITEMS,fieldQuantity,initialFieldInventory} from './equipment-field-inventory.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {throwableItem,type ThrowableItem} from './breach-utility-kind.ts';
export type UtilityBudgetActor={id:string;plan:readonly {kind:string;utilityItem?:ThrowableItem}[]};
export function availableUtilityOrders<A extends UtilityBudgetActor>(
 actors:readonly A[],selectedId:string|null|undefined,
 orderKind:string,issued:(actor:A)=>number,sharedRemaining?:number,
 matches?:(node:A['plan'][number])=>boolean
):number{
 const selected=actors.find(actor=>actor.id===selectedId);
 if(!selected)return 0;
 const queued=(actor:A)=>actor.plan.reduce((total,node)=>total+(node.kind===orderKind&&(!matches||matches(node))?1:0),0);
 const local=issued(selected)-queued(selected);
 const shared=sharedRemaining===undefined?Infinity:
  sharedRemaining-actors.reduce((sum,actor)=>sum+queued(actor),0);
 return Math.max(0,Math.min(local,shared));
}
type FlashBudgetActor=UtilityBudgetActor&{flashCharges:number};
export function availableFlashOrders(
 sharedRemaining:number,actors:readonly FlashBudgetActor[],
 selectedId:string|null|undefined
):number{
 return availableUtilityOrders(actors,selectedId,'flash',actor=>actor.flashCharges,sharedRemaining,node=>throwableItem(node.utilityItem)==='flashbang');
}

type ThrowableBudgetActor=FlashBudgetActor&{equipment?:EquipmentLoadout};
export function availableThrowableOrders(
 item:ThrowableItem,sharedRemaining:number,actors:readonly ThrowableBudgetActor[],selectedId:string|null|undefined
):number{
 if(!FIELD_ITEMS[item].usable)return 0;
 if(item==='flashbang')return availableFlashOrders(sharedRemaining,actors,selectedId);
 return availableUtilityOrders(actors,selectedId,'flash',actor=>actor.equipment?
  fieldQuantity(actor.equipment.fieldInventory??initialFieldInventory(actor.equipment),item):0,
  undefined,node=>throwableItem(node.utilityItem)===item);
}

/** Pure authored wedge reservation. Removal never creates speculative credit. */
export function availableWedgeOrders(actor:{wedgeRemaining:number;plan:readonly {kind:string;toolMethod?:string}[]}):number{
 return Math.max(0,actor.wedgeRemaining-actor.plan.filter(n=>n.kind==='tool'&&n.toolMethod==='wedge').length);
}

export function availableChargeOrders(actor:{equipment?:EquipmentLoadout;plan:readonly {kind:string;toolMethod?:string}[]}):number{
 if(!actor.equipment||!FIELD_ITEMS['door-charge'].usable)return 0;
 return Math.max(0,fieldQuantity(actor.equipment.fieldInventory??initialFieldInventory(actor.equipment),'door-charge')-
  actor.plan.filter(n=>n.kind==='tool'&&n.toolMethod==='prepare-charge').length);
}

export function availableMarkerOrders(actor:{equipment?:EquipmentLoadout;plan:readonly {kind:string;toolMethod?:string}[]}):number{
 if(!actor.equipment||!FIELD_ITEMS['chem-light'].usable)return 0;
 return Math.max(0,fieldQuantity(actor.equipment.fieldInventory??initialFieldInventory(actor.equipment),'chem-light')-
  actor.plan.filter(n=>n.kind==='tool'&&n.toolMethod==='mark-location').length);
}
