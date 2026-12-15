/** Shared physical acquisition helper. Does not charge funds, schedule days,
 * or award a milestone. Caller owns those transactions. */
import type {CampaignState} from './campaign-state.ts';
import {familyPreset,initialWeaponFamilyBuild} from './equipment-weapon-families.ts';
import {careerEquipmentAllowed} from './dispatch-career-equipment.ts';
import {grantCampaignGearStock} from './campaign-gear-economy.ts';
import {nextCatalogWeaponSerial,projectCatalogInventory} from './equipment-weapon-ownership.ts';
import {MAX_OWNED_WEAPONS,newSerializedWeapon} from './equipment-weapon-identity.ts';
import {FIELD_STOCK_LIMIT} from './equipment-campaign-field-stock.ts';
export type LogisticsGrant={kind:'weapon'|'gear'|'supply';id:string;quantity:number};
export function deliverCampaignGrant(c:CampaignState,grant:LogisticsGrant):{state:CampaignState;delivered:number}{
 if(!Number.isSafeInteger(grant.quantity)||grant.quantity<=0||grant.quantity>1000)return {state:c,delivered:0};
 let state=c,delivered=0;
 if(grant.kind==='supply'){
  const key=grant.id;
  if(key!=='ammo'&&key!=='medical'&&key!=='flash'&&key!=='wedges')return {state,delivered};
  const cap=key==='ammo'||key==='medical'?Number.MAX_SAFE_INTEGER:FIELD_STOCK_LIMIT;
  const quantity=Math.min(grant.quantity,Math.max(0,cap-state.supplies[key]));
  return quantity?{state:{...state,supplies:{...state.supplies,[key]:state.supplies[key]+quantity}},delivered:quantity}:{state,delivered};
 }
 for(let i=0;i<grant.quantity;i++){
  if(grant.kind==='gear'){
   const next=grantCampaignGearStock(state,grant.id);if(next===state)break;state=next;
  }else{
   const preset=familyPreset(grant.id),body=initialWeaponFamilyBuild(grant.id),stock=state.inventory.serializedWeapons??[];
   if(!preset||!body||!careerEquipmentAllowed(state,'weapon-preset',grant.id)||stock.length>=MAX_OWNED_WEAPONS)break;
   const serial=newSerializedWeapon(nextCatalogWeaponSerial(state),preset.weapon,state.day,body);
   state=projectCatalogInventory({...state,inventory:{...state.inventory,serializedWeapons:[...stock,serial]}});
  }
  delivered++;
 }
 return {state,delivered};
}
