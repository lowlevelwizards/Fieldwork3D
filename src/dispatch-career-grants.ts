/** CP3: only invoked inside the existing idempotent settlement. */
import type {CampaignState} from './campaign-state.ts';
import type {DispatchProgressionReceipt,DispatchCareerMilestoneId} from './dispatch-career-profile.ts';
import {careerEquipmentAllowed} from './dispatch-career-equipment.ts';
import {grantCampaignGearStock} from './campaign-gear-economy.ts';
import {familyPreset,initialWeaponFamilyBuild} from './equipment-weapon-families.ts';
import {nextCatalogWeaponSerial,projectCatalogInventory} from './equipment-weapon-ownership.ts';
import {MAX_OWNED_WEAPONS,newSerializedWeapon} from './equipment-weapon-identity.ts';
import {FIELD_STOCK_LIMIT} from './equipment-campaign-field-stock.ts';
export type CareerGrant={kind:'weapon'|'gear'|'supply';id:string;quantity:number};
const GRANTS:Partial<Record<DispatchCareerMilestoneId,readonly CareerGrant[]>>={
 enhanced:[{kind:'weapon',id:'r870-police-synthetic',quantity:1}],
 'enhanced-protection':[{kind:'gear',id:'head-helmet',quantity:1}],
 tactical:[{kind:'weapon',id:'hk-mp5a3',quantity:1},{kind:'supply',id:'flash',quantity:4},{kind:'supply',id:'wedges',quantity:4}],
 special:[{kind:'weapon',id:'ar-m4a1',quantity:1},{kind:'gear',id:'armor-carrier',quantity:1}],
 established:[{kind:'gear',id:'nvg:monocular',quantity:1}]
};
export const careerMilestoneGrants=(id:DispatchCareerMilestoneId)=>GRANTS[id]??[];
export function validCareerGrantReceipt(raw:unknown,receipt?:DispatchProgressionReceipt):raw is CareerGrant[]{
 if(!receipt||!Array.isArray(raw)||raw.length>6)return false;
 const allowed=receipt.milestones.flatMap(careerMilestoneGrants);
 const keys=new Set<string>();
 return raw.every(g=>{
  if(!g||typeof g!=='object'||Object.keys(g).length!==3||!Number.isInteger(g.quantity)||g.quantity<=0)return false;
  const key=g.kind+':'+g.id;if(keys.has(key))return false;keys.add(key);
  return allowed.some(a=>a.kind===g.kind&&a.id===g.id&&g.quantity<=a.quantity);
 });
}
export function applyCareerMilestoneGrants(c:CampaignState,receipt?:DispatchProgressionReceipt):CampaignState{
 if(!c.dispatchCareerProfile||!receipt||!receipt.milestones.length)return c;
 let next=c;const granted:CareerGrant[]=[];
 for(const milestone of receipt.milestones)for(const grant of careerMilestoneGrants(milestone)){
  if(grant.kind==='weapon'){
   const id=grant.id,preset=familyPreset(id),body=initialWeaponFamilyBuild(id),stock=next.inventory.serializedWeapons??[];
   if(!preset||!body||!careerEquipmentAllowed(next,'weapon-preset',id)||stock.length>=MAX_OWNED_WEAPONS)continue;
   const serial=newSerializedWeapon(nextCatalogWeaponSerial(next),preset.weapon,next.day,body);
   next=projectCatalogInventory({...next,inventory:{...next.inventory,serializedWeapons:[...stock,serial]}});
   granted.push(grant);
  }else if(grant.kind==='gear'){
   const changed=grantCampaignGearStock(next,grant.id);if(changed!==next)granted.push(grant);next=changed;
  }else if(grant.id==='flash'||grant.id==='wedges'){
   const key=grant.id,quantity=Math.min(grant.quantity,Math.max(0,FIELD_STOCK_LIMIT-next.supplies[key]));
   if(quantity){next={...next,supplies:{...next.supplies,[key]:next.supplies[key]+quantity}};granted.push({...grant,quantity});}
  }
 }
 // Actual delivered quantities only, not promised rewards or inferred from current stock.
 const latest=next.history.at(-1);
 if(latest?.dispatchProgression===receipt)next={...next,history:[...next.history.slice(0,-1),{...latest,dispatchGrants:granted}]};
 return next;
}
