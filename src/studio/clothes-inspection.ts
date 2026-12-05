/** Detached inspection projection. Never pass this to a mode transaction. */
import type {EquipmentLoadout} from '../equipment-loadouts.ts';
import {initialWardrobe,type WardrobeOptions} from '../operator-wardrobe-data.ts';
export function clothesInspection(equipment:EquipmentLoadout,wardrobe?:WardrobeOptions,visibleFace=false){
 const w=wardrobe??initialWardrobe();
 const kit:EquipmentLoadout={...equipment,secondary:undefined,fieldInventory:{version:1,stacks:[]},
  slots:{...equipment.slots,head:'head-none',armor:'armor-none',rig:'rig-none',belt:'belt-none',
   backpack:'backpack-none',medical:'medical-none',tactical:'tactical-none',utility:'utility-none'}};
 delete kit.shield;
 const look:WardrobeOptions={...w,styles:{...w.styles,headwear:'bare',armorStyle:'armor-bare',
  rigStyle:'no-rig',beltStyle:'no-belt',packStyle:'no-pack',...(visibleFace?{facewear:'face-none',eyewear:'eyes-none',headset:'comms-none'}:{})}};
 return {equipment:kit,wardrobe:look};
}
export function studioClothingCategory(slot:string|null){return slot==='top'||slot==='legs'||slot==='hands'||slot==='feet';}

export const studioIdentityGroup=(slot:string|null,group:string)=>slot==='head'&&['identity-skin','identity-hair','identity-hair-tone'].includes(group);
