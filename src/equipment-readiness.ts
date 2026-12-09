import {issuedNightVision,type EquipmentLoadout} from './equipment-loadouts.ts';
import {FIELD_ITEM_IDS,FIELD_ITEMS,initialFieldInventory,fieldQuantity} from './equipment-field-inventory.ts';
import {kitMedicalSupplies,medicalSupplyCount,type FieldMedicalSupplies} from './equipment-medical-supplies.ts';
import {nvgMounted} from './equipment-night-vision.ts';
import {fittedWeaponLight} from './equipment-weapon-light-operations.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import {carriedEquipmentSummary} from './equipment-carried-burden.ts';
export type ReadinessMember={id:string;loadout:EquipmentLoadout;weaponConfiguration?:WeaponConfiguration;wardrobe?:WardrobeOptions;magazine:number;reserve:number;loadedMagazineId?:string;magazines:readonly {rounds:number}[];medicalSupplies?:FieldMedicalSupplies};
/** Only explicitly disclosed facts may affect advice. No session/site access. */
export type ReadinessBrief={light:'reported-low'|'reported-normal'|'unknown'};
/** Accept only the already published environment claim, never inspect live rooms or circuits. */
export function readinessFromDisclosedEnvironment(text?:string):ReadinessBrief{
 const value=text?.split('.')[0].toLowerCase()??'';
 if(!value)return {light:'unknown'};
 if(/night|evening|power outage|partial power|emergency backup/.test(value))return {light:'reported-low'};
 if(value.includes('daylight')&&value.includes('power available'))return {light:'reported-normal'};
 return {light:'unknown'};
}
export function equipmentReadiness(members:readonly ReadinessMember[],brief:ReadinessBrief={light:'unknown'},flashStock?:number){
 const rows=members.map(m=>{
  const inventory=m.loadout.fieldInventory??initialFieldInventory(m.loadout);
  const medical=m.medicalSupplies??kitMedicalSupplies(m.loadout);
  const fields=Object.fromEntries(FIELD_ITEM_IDS.filter(id=>FIELD_ITEMS[id].usable).map(id=>[id,fieldQuantity(inventory,id)]));
  const nvg=!!issuedNightVision(m.loadout)&&nvgMounted({equipment:m.loadout,wardrobe:m.wardrobe});
  const light=m.loadout.slots.utility==='utility-ir'?nvg:m.loadout.slots.utility==='utility-light'||!!fittedWeaponLight({weaponConfiguration:m.weaponConfiguration});
  return {id:m.id,light,nvg,medical:medicalSupplyCount(medical),fields,
   burden:carriedEquipmentSummary(m.loadout,m.weaponConfiguration,{magazine:m.magazine,reserve:m.reserve,insertedMagazineId:m.loadedMagazineId,spareMagazines:m.magazines,medicalSupplies:medical}),
   shield:!!m.loadout.shield&&m.loadout.shield.condition>0};
 });
 const count=rows.length,illumination=rows.filter(m=>m.light||m.nvg).length,medical=rows.filter(m=>m.medical>0).length;
 const flashRequested=rows.reduce((n,m)=>n+(m.fields.flashbang??0),0);
 const flashShort=flashStock===undefined?0:Math.max(0,flashRequested-Math.max(0,flashStock));
 const notes:string[]=[];
 if(brief.light==='reported-low'&&illumination<count)notes.push('Reported low-light or uncertain power conditions: some operators have no fitted illumination.');
 if(brief.light==='unknown')notes.push('Lighting unknown; equipment coverage is not a prediction.');
 if(medical<count)notes.push('Some operators have no issued medical contents.');
 if(flashShort)notes.push(flashShort+' requested flash items exceed shared stock.');
 return {rows,count,illumination,medical,flashRequested,flashShort,notes};
}
