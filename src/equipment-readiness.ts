import {issuedNightVision} from './equipment-loadouts.ts';
import {FIELD_ITEM_IDS,FIELD_ITEMS,initialFieldInventory,fieldQuantity} from './equipment-field-inventory.ts';
import {kitMedicalSupplies,medicalSupplyCount} from './equipment-medical-supplies.ts';
import {nvgMounted} from './equipment-night-vision.ts';
import {fittedWeaponLight} from './equipment-weapon-light-operations.ts';
import {carriedEquipmentSummary} from './equipment-carried-burden.ts';
import {captureDeploymentInventory,type DeploymentInventorySource} from './equipment-deployment-snapshot.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
export type ReadinessMember=DeploymentInventorySource;
export type AmmoReadiness={issued:boolean;loaded:number;spare:number};
export function deployedAmmoReadiness(snapshot:ReturnType<typeof captureDeploymentInventory>){
 const primary:AmmoReadiness={issued:hasIssuedPrimary(snapshot.equipment),loaded:snapshot.magazine,spare:snapshot.reserve};
 const side=snapshot.equipment.secondary;
 const secondary:AmmoReadiness={issued:!!side?.weapon,loaded:side?.weapon?side.loadedRounds:0,spare:side?.weapon?side.spareMagazines.reduce((n,m)=>n+m.rounds,0):0};
 return {primary,secondary};
}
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
export function equipmentReadiness(members:readonly ReadinessMember[],brief:ReadinessBrief={light:'unknown'},flashStock?:number,carryMode?:'unified'){
 const rows=members.map(m=>{
  // Use the actual deployment projection; no ammunition is granted by a preview.
  let ammo:ReturnType<typeof deployedAmmoReadiness>|null=null;
  let deploymentError:string|null=null;
  try{ammo=deployedAmmoReadiness(captureDeploymentInventory({...m,carryMode}));}
  catch(error){deploymentError=error instanceof Error?error.message:String(error);}
  const inventory=m.loadout.fieldInventory??initialFieldInventory(m.loadout);
  const medical=m.medicalSupplies??kitMedicalSupplies(m.loadout);
  const fields=Object.fromEntries(FIELD_ITEM_IDS.filter(id=>FIELD_ITEMS[id].usable).map(id=>[id,fieldQuantity(inventory,id)]));
  const nvg=!!issuedNightVision(m.loadout)&&nvgMounted({equipment:m.loadout,wardrobe:m.wardrobe});
  const light=m.loadout.slots.utility==='utility-ir'?nvg:m.loadout.slots.utility==='utility-light'||!!fittedWeaponLight({weaponConfiguration:m.weaponConfiguration});
  return {id:m.id,ammo,deploymentError,light,nvg,medical:medicalSupplyCount(medical),fields,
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
 const empty=rows.filter(m=>m.ammo&&[m.ammo.primary,m.ammo.secondary].some(w=>w.issued&&w.loaded+w.spare===0));
 if(empty.length)notes.push(empty.length+' operator(s) with an issued firearm and no ammunition. Review loadout before deploying.');
 if(rows.some(m=>m.deploymentError))notes.push('Some equipment cannot be staged; review the carry layout.');
 if(flashShort)notes.push(flashShort+' requested flash items exceed shared stock.');
 return {rows,count,illumination,medical,flashRequested,flashShort,notes};
}
