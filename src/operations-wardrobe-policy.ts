import type {CampaignState} from './campaign-state.ts';
import {operationsAuthorization,operationsTier} from './operations-content-policy.ts';
import {resolvedWardrobe,type WardrobeOptions} from './operator-wardrobe-data.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {equipmentSlotForAppearance} from './operator-wardrobe-unified.ts';
/** Loose, inspired pools: common prints and unclassified cosmetic materials remain shared.
 * Normal wardrobe normalization still owns fabric compatibility. */
export function operationsCamoAllowed(c:CampaignState,id:string):boolean{
 return operationsAuthorization(c,'camouflage',id)?.allowed??true;
}
export function operationsWardrobeAllowed(c:CampaignState,before:WardrobeOptions,after:WardrobeOptions,kit:EquipmentLoadout):boolean{
 const resolved=resolvedWardrobe(after,kit);
 for(const [key,id] of Object.entries(after.styles)){
  const slot=key as keyof WardrobeOptions['styles'];if(!id||id===before.styles[slot])continue;
  if(slot!=='footwear'&&operationsAuthorization(c,'wardrobe-style',id)?.allowed===false)return false;
  if(resolved[slot]!==id)return false;
  const physical=equipmentSlotForAppearance(slot,id);
  if(physical?.slot&&physical.id&&(kit.slots[physical.slot]!==physical.id||operationsAuthorization(c,'equipment',physical.id,physical.slot)?.allowed===false))return false;
 }
 for(const [key,id] of Object.entries(after.fabricCamo??{}))if(id&&id!==before.fabricCamo?.[key as keyof NonNullable<WardrobeOptions['fabricCamo']>]&&!operationsCamoAllowed(c,id))return false;
 if(after.headwearCamo&&after.headwearCamo!==before.headwearCamo&&!operationsCamoAllowed(c,after.headwearCamo))return false;
 // Conventional campaigns have no national or police identity; existing
 // saved appearance can be retained or removed without fabricating affiliation.
 for(const [key,id] of Object.entries(after.markings??{}))if(id&&id!==before.markings?.[key as keyof NonNullable<WardrobeOptions['markings']>]&&!operationsAuthorization(c,'identity-marking',id)?.allowed)return false;
 // Helmet field details are cosmetic; do not sell operators a nonfunctional
 // helmet lamp. Preserve old visual selections without granting capabilities.
 const tier=operationsTier(c);
 if(after.helmetField?.light&&!before.helmetField?.light)return false;
 for(const key of ['rails','shroud','bungees','velcro','camera'] as const)if(after.helmetField?.[key]&&!before.helmetField?.[key]&&tier<4)return false;
 for(const key of ['strobe','counterweight','battery','chemlight'] as const)if(after.helmetField?.[key]&&!before.helmetField?.[key]&&tier<5)return false;
 return true;
}
