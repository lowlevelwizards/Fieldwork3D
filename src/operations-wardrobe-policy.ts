import type {CampaignState} from './campaign-state.ts';
import {operationsAuthorization} from './operations-content-policy.ts';
import {resolvedWardrobe,type WardrobeOptions} from './operator-wardrobe-data.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {equipmentSlotForAppearance} from './operator-wardrobe-unified.ts';
import {operationsForce} from './operations-campaign-profile.ts';
const east=new Set(['russian-flora','russian-emr','east-german-strichtarn','ukrainian-mm14','pla-xingkong','polish-pantera','ss-leto','russian-ss-leto']);
const west=new Set(['m81-woodland','three-color-desert','six-color-desert','erdl-lowland','woodland-dpm','flecktarn','desert-tropentarn','woodland-marpat','desert-marpat','ucp','scorpion-w2','british-mtp','swedish-m90','belgian-jigsaw','french-cce','cadpat-tw','australian-dpcu','italian-vegetato','finnish-m05','norwegian-m98','greek-lizard']);
/** Loose, inspired pools: common prints and unclassified cosmetic materials remain shared.
 * Normal wardrobe normalization still owns fabric compatibility. */
export function operationsCamoAllowed(c:CampaignState,id:string):boolean{
 const force=operationsForce(c);return !force||!(force==='eastern'?west:east).has(id);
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
 return true;
}
