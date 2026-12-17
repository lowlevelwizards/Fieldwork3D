/** D/E: game-facing procurement data derived from existing simulation owners.
 * Never adds a parallel stat table or claims real-world equipment performance.
 * Catalog profiles are immutable, lazy and memoized by item identity. */
import {EQUIPMENT_CATALOG,isAppearanceEquipment} from './equipment-catalog.ts';
import {initialEquipmentLoadout,setEquipmentChoice,issuedNightVision} from './equipment-loadouts.ts';
import {armorGameplayProfile} from './equipment-armor.ts';
import {kitMedicalSupplies,medicalSupplyCount} from './equipment-medical-supplies.ts';
import {SHIELD_PROFILES,type ShieldModel} from './equipment-shields.ts';
import {WEAPON_ATTACHMENTS,resolveWeaponAssembly,type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {issueWeaponPreset} from './breach-weapon-issue.ts';
import {familyPreset} from './equipment-weapon-families.ts';
import {DAMAGE_RATING_CONTEXT,weaponRatingsForConfiguration,sidearmWeaponRatings,type WeaponRatings} from './arsenal/weapon-ratings.ts';
import {SECONDARY_MASS_KG} from './secondary-equipment.ts';
import {isGlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {FIELD_ITEMS,type FieldItemId} from './equipment-field-inventory.ts';
import {roomAwarePerception} from './equipment-sight-lighting.ts';
import type {CampaignOperator} from './campaign-state.ts';
export type ProcurementMetric=Readonly<{id:string;label:string;value:string;score?:number;pips?:number}>;
export type ProcurementProfile=Readonly<{classification:'Appearance'|'Standard issue'|'Family variant'|'Capability'|'Upgrade'|'Consumable'|'Unequipped';purpose:string;tradeoff:string;metrics:readonly ProcurementMetric[]}>;
const metric=(id:string,label:string,value:string,score?:number):ProcurementMetric=>({id,label,value,...(score===undefined?{}:{score})});
const profile=(classification:ProcurementProfile['classification'],purpose:string,tradeoff:string,metrics:ProcurementMetric[]=[]):ProcurementProfile=>({classification,purpose,tradeoff,metrics});
const kg=(n:number)=>metric('mass','Equipment mass',n.toFixed(2)+' kg');
const cache=new Map<string,ProcurementProfile|null>();
function ratedWeaponProfile(v:WeaponRatings,mass:number):ProcurementProfile{
 return profile('Family variant',v.role,v.tradeoff,[
  metric('ammo','Ammo Type',v.ammo),metric('capacity','Capacity',v.capacity),
  ...v.rows.map(row=>({id:row.id,label:row.label,value:row.id==='damage'?DAMAGE_RATING_CONTEXT:
    row.id==='reload'&&v.capacity.endsWith('shells')?'Per shell':'',pips:row.pips})),
  metric('noise','Shot Noise',v.shotNoise),metric('penetration','Cover Penetration',v.penetration),kg(mass)
 ]);
}
export function weaponProcurementProfile(config:WeaponConfiguration):ProcurementProfile{
 return ratedWeaponProfile(weaponRatingsForConfiguration(config),resolveWeaponAssembly(config).massKg);
}
export {isAppearanceEquipment} from './equipment-catalog.ts';
function buildProfile(id:string):ProcurementProfile|null{
 if(id.startsWith('weapon:')){const preset=familyPreset(id.slice(7));return preset?weaponProcurementProfile(issueWeaponPreset(preset.id).weaponConfiguration):null;}
 if(id.startsWith('sidearm:')){const model=id.slice(8);return isGlockAppearanceId(model)?ratedWeaponProfile(sidearmWeaponRatings(model),SECONDARY_MASS_KG[model]):null;}
 if(id==='nvg:monocular'||id==='nvg:dual-tube'){const dual=id==='nvg:dual-tube',optic=dual?'dual-tube':'monocular';return profile(dual?'Upgrade':'Capability','Improves observed low-light recognition with a mounted, active device.','Requires a compatible helmet; no benefit without available light signal. Dual-tube is heavier and more expensive.',[kg(dual?.82:.64),metric('recognition','Sample low-light recognition',Math.round(roomAwarePerception(.08,optic,100).recognition*100)+'%',Math.round(roomAwarePerception(.08,optic,100).recognition*100)),metric('bright','Bright-scene gain',Math.round(roomAwarePerception(1,optic,100).gain*100)+'%')]);}
 if(id.startsWith('shield:')){const s=SHIELD_PROFILES[id.slice(7) as ShieldModel];return s?profile('Capability','Reusable handheld protection.','Additional burden and handling restrictions.',[kg(s.massKg),metric('integrity','Maximum condition',String(s.integrity)),metric('bulk','Bulk',String(s.bulk))]):null;}
 if(id.startsWith('field:')){const item=FIELD_ITEMS[id.slice(6) as FieldItemId];return item?profile('Consumable',item.description,'Finite inventory, consumes carrier space.',[kg(item.massKg),metric('spaces','Carrier spaces',String(item.spaces)),metric('capacity','Per-officer limit',String(item.maxPerOperator))]):null;}
 if(id.startsWith('attachment:')){const part=WEAPON_ATTACHMENTS[id.slice(11)];return part?profile('Upgrade','Compatible '+part.slot+' accessory.','Requires physical fit; handling and mass changes depend on the installed configuration.',[kg(part.massKg)]):null;}
 const item=EQUIPMENT_CATALOG[id];if(!item)return null;
 const metrics=[kg(item.massKg),metric('bulk','Bulk',String(item.bulk))];
 if(id.endsWith('-none'))return profile('Unequipped',item.description,'No added capability or burden.',metrics);
 if(isAppearanceEquipment(id))return profile('Appearance',item.description,id==='head-bump'?'No simulated ballistic protection; adds headgear mass.':id==='utility-radio'?'No simulated communication benefit; occupies a utility slot.':id==='backpack-hydration'?'No simulated hydration benefit or general storage; adds carried mass.':'Appearance choice; modeled mass and fit still apply.',metrics);
 if(item.slot==='armor'||item.slot==='head'){
  const kit=setEquipmentChoice(initialEquipmentLoadout(null),item.slot,id),a=armorGameplayProfile(kit);
  const p=item.slot==='armor'?a.torso:a.head;
  return profile(id==='armor-soft'?'Standard issue':'Capability',item.description,item.slot==='armor'&&id==='armor-carrier'?'Greater mass; front/rear coverage rather than broad torso coverage.':'Protection degrades when struck; no guarantee of immunity.',[...metrics,metric('integrity','Maximum integrity',String(p.integrity)),metric('coverage','Coverage',item.slot==='armor'?a.torso.coverage:p.integrity?'Head':'None')]);
 }
 if(item.slot==='medical'){const kit=setEquipmentChoice(initialEquipmentLoadout(null),'medical',id),s=kitMedicalSupplies(kit);return profile(id==='medical-basic'?'Standard issue':'Upgrade',item.description,'Consumes physical medical supplies; expanded kits add burden.',[...metrics,metric('capacity','Treatment supplies',String(medicalSupplyCount(s))),metric('tourniquets','Tourniquets',String(s.tourniquet)),metric('dressings','Field dressings',String(s['field-dressing'])),metric('trauma','Trauma dressings',String(s['trauma-dressing']))]);}
 if(item.capacity!==undefined)return profile('Upgrade',item.description,'Added storage trades against mass, bulk and access time.',[...metrics,metric('capacity','Carrier spaces',String(item.capacity))]);
 if(id==='tactical-flash'||id==='tactical-smoke'||id==='utility-wedge')return profile('Capability',item.description,'Actual quantity belongs to field inventory; selection does not grant unlimited stock.',metrics);
 if(id==='utility-nvg')return profile('Capability',item.description,'Legacy selector; dedicated device and mount required.',metrics);
 return profile(id==='utility-light'?'Standard issue':item.weapon?'Family variant':'Capability',item.description,'Occupies its equipment slot; adds its modeled burden.',metrics);
}
export function equipmentProcurementProfile(id:string):ProcurementProfile|null{
 if(cache.has(id))return cache.get(id)!;const p=buildProfile(id);cache.set(id,p);return p;
}
export function comparisonProfile(id:string,member:CampaignOperator|undefined):ProcurementProfile|null{
 if(!member)return null;
 if(id.startsWith('weapon:'))return member.loadout.slots.primary==='primary-none'?null:weaponProcurementProfile(member.weaponConfiguration);
 if(id.startsWith('sidearm:'))return member.loadout.secondary?.weapon?equipmentProcurementProfile('sidearm:'+member.loadout.secondary.weapon):null;
 if(id.startsWith('nvg:')){const optic=issuedNightVision(member.loadout);return optic?equipmentProcurementProfile('nvg:'+optic):null;}
 const item=EQUIPMENT_CATALOG[id];
 return item&&item.slot!=='secondary'?equipmentProcurementProfile(member.loadout.slots[item.slot]):null;
}
export function equipmentPurposeHint(id:string){const p=equipmentProcurementProfile(id);return p?p.purpose+' · '+p.tradeoff:'';}
