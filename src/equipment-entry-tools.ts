/** Build 23.01: single equip-slot tool capability, shared by Armory and mission.
 * Utility items do not grant invisible tools when not equipped.
 */
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import type {EntryTool} from './breach-entry-tools.ts';
import {FIELD_ITEMS,fieldQuantity,initialFieldInventory} from './equipment-field-inventory.ts';
export const ENTRY_TOOL_EQUIPMENT:Readonly<Record<string,EntryTool[]>>={
 'utility-breach':['breach'],
 'utility-camera':['inspect'],
 'utility-pry':['pry'],
 'utility-cutter':['cut'],
 'utility-wedge':['wedge','unwedge']
};
export function equippedEntryMethods(kit?:EquipmentLoadout):readonly EntryTool[]{
 return ['pick',...(ENTRY_TOOL_EQUIPMENT[kit?.slots.utility??'']??[]),
  ...(kit&&FIELD_ITEMS['door-charge'].usable&&fieldQuantity(kit.fieldInventory??initialFieldInventory(kit),'door-charge')>0?['prepare-charge' as const]:[])];
}
/** A wedge carrier starts with two physical wedges per issued kit. */
export const issuedWedges=(kit?:EquipmentLoadout)=>
 kit?.slots.utility==='utility-wedge'?
 fieldQuantity(kit.fieldInventory??initialFieldInventory(kit),'wedge'):0;
export const canUseEntryTool=(kit:EquipmentLoadout|undefined,tool:EntryTool):boolean=>
 tool==='pick'||tool==='activate-charge'&&FIELD_ITEMS['door-charge'].usable||equippedEntryMethods(kit).includes(tool);
