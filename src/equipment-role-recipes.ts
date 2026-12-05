import {setEquipmentChoice,type EquipmentLoadout} from './equipment-loadouts.ts';
import type {EquipmentPreset} from './equipment-presets.ts';
import type {CampaignOperator} from './campaign-state.ts';
import type {ShieldModel} from './equipment-shields.ts';
/** Optional game preparation starting points. They do not grant stock, new
 * abilities, weapon swaps, or class restrictions. Existing recipe authority
 * must validate every resulting choice, including physical fit. */
export const EQUIPMENT_ROLE_RECIPES={
 light:{name:'Lightweight',description:'Smaller issued load and less protection; existing supplies must still fit.'},
 balanced:{name:'General purpose',description:'Balanced carrier and medical capacity; preserve personal weapon and utility choices.'},
 support:{name:'Support',description:'Additional storage and medical capacity; contents still require issue.'},
 protection:{name:'Protection specialist',description:'Heavier protection and optional compact shield; occupies a hand.'}
} as const;
export type EquipmentRoleRecipe=keyof typeof EQUIPMENT_ROLE_RECIPES;
export function roleRecipe(member:CampaignOperator,role:EquipmentRoleRecipe):EquipmentPreset|null{
 if(!Object.hasOwn(EQUIPMENT_ROLE_RECIPES,role))return null;
 let kit:EquipmentLoadout=member.loadout,shieldIntent:ShieldModel|null=member.loadout.shield?.model??null;
 const gear=(slot:Parameters<typeof setEquipmentChoice>[1],id:string)=>{kit=setEquipmentChoice(kit,slot,id);};
 if(role==='light'){gear('armor','armor-none');gear('rig','rig-light');gear('backpack','backpack-none');shieldIntent=null;}
 if(role==='balanced'){gear('armor','armor-soft');gear('rig','rig-light');gear('backpack','backpack-day');gear('medical','medical-basic');shieldIntent=null;}
 if(role==='support'){gear('rig','rig-full');gear('backpack','backpack-field');gear('medical','medical-trauma');}
 if(role==='protection'){gear('armor','armor-carrier');shieldIntent=member.loadout.shield?.model??'compact';}
 // Invalid catalog choices must not silently become a different recipe.
 if(role==='light'&&kit.slots.backpack!=='backpack-none'||role==='support'&&kit.slots.backpack!=='backpack-field')return null;
 return {id:'kit-role-'+role,name:EQUIPMENT_ROLE_RECIPES[role].name,weapon:member.weapon,kit,
  weaponConfiguration:member.weaponConfiguration,shieldIntent};
}
