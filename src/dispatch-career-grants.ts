/** CP3: only invoked inside the existing idempotent settlement. */
import type {CampaignState} from './campaign-state.ts';
import type {DispatchProgressionReceipt} from './dispatch-career-profile.ts';
import {careerEquipmentAllowed} from './dispatch-career-equipment.ts';
import {grantCampaignGearStock} from './campaign-gear-economy.ts';
import {familyPreset,initialWeaponFamilyBuild} from './equipment-weapon-families.ts';
import {nextCatalogWeaponSerial,projectCatalogInventory} from './equipment-weapon-ownership.ts';
import {MAX_OWNED_WEAPONS,newSerializedWeapon} from './equipment-weapon-identity.ts';
import {FIELD_STOCK_LIMIT} from './equipment-campaign-field-stock.ts';
export function applyCareerMilestoneGrants(c:CampaignState,receipt?:DispatchProgressionReceipt):CampaignState{
 if(!c.dispatchCareerProfile||!receipt||!receipt.milestones.length)return c;
 let next=c;
 const grantWeapon=(id:string)=>{
  const preset=familyPreset(id),body=initialWeaponFamilyBuild(id),stock=next.inventory.serializedWeapons??[];
  if(!preset||!body||!careerEquipmentAllowed(next,'weapon-preset',id)||stock.length>=MAX_OWNED_WEAPONS)return;
  const serial=newSerializedWeapon(nextCatalogWeaponSerial(next),preset.weapon,next.day,body);
  next=projectCatalogInventory({...next,inventory:{...next.inventory,serializedWeapons:[...stock,serial]}});
 };
 for(const id of receipt.milestones){
  if(id==='enhanced')grantWeapon('r870-police-synthetic');
  if(id==='enhanced-protection')next=grantCampaignGearStock(next,'head-helmet');
  if(id==='tactical'){
   grantWeapon('hk-mp5a3');
   next={...next,supplies:{...next.supplies,flash:Math.min(FIELD_STOCK_LIMIT,next.supplies.flash+4),wedges:Math.min(FIELD_STOCK_LIMIT,next.supplies.wedges+4)}};
  }
  if(id==='special'){grantWeapon('ar-m4a1');next=grantCampaignGearStock(next,'armor-carrier');}
  if(id==='established')next=grantCampaignGearStock(next,'nvg:monocular');
 }
 return next;
}
