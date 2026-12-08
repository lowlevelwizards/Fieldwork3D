/** Presentation only: preserve a zero allowance when the operator owns
 * the item or the retained journal proves they used it. Never grant credit. */
import {fieldQuantity,initialFieldInventory} from '../equipment-field-inventory.ts';
import type {EquipmentLoadout} from '../equipment-loadouts.ts';
import type {BattleEvent} from '../breach-combat.ts';
type OptionalUtility='smoke'|'frag'|'chem-light';
export function optionalUtilityAllowance(actor:{id:string;equipment?:EquipmentLoadout},events:readonly BattleEvent[],item:OptionalUtility,available:number):number|undefined{
 if(available>0)return available;
 const inventory=actor.equipment?(actor.equipment.fieldInventory??initialFieldInventory(actor.equipment)):null;
 if(inventory&&fieldQuantity(inventory,item)>0)return available;
 return events.some(e=>e.actor===actor.id&&e.meta?.equipmentReceipt?.id===item&&e.meta.equipmentReceipt.kind==='spent')?available:undefined;
}
