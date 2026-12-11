import {familyPreset,type WeaponFamily} from '../equipment-weapon-families.ts';
import type {WeaponId} from '../breach-combat.ts';
import type {OutfitterChoiceOption} from '../ui/outfitter-choice-sources.ts';
/** Presentation labels for canonical catalog families, never inferred from display names. */
export const STUDIO_WEAPON_FAMILIES:Readonly<Record<WeaponFamily,string>>={ar:'AR-15',ak:'AK',hk:'HK roller-delayed',fal:'FAL',fnc:'FNC',g36:'G36',r870:'Remington 870'};
export type StudioWeaponBrowse={mode:'class'|'family'|'favorites';classId:WeaponId|'all';familyId:WeaponFamily|'other'|'all';query:string;sort:'catalog'|'az'};
export const defaultStudioWeaponBrowse=():StudioWeaponBrowse=>({mode:'class',classId:'all',familyId:'all',query:'',sort:'catalog'});
type Equipped={id:string;weapon:WeaponId;family?:WeaponFamily};
export function studioWeaponMetadata(option:OutfitterChoiceOption,current:Equipped){
 const preset=familyPreset(option.value),equipped=option.value===current.id;
 const family=option.value==='primary-none'?undefined:preset?.family??(equipped?current.family:undefined);
 const weapon=option.value==='primary-none'?undefined:preset?.weapon??(equipped?current.weapon:undefined);
 return {family:family??'other',weapon,name:option.dataset?.catalogName??preset?.name??option.value,familyLabel:family?STUDIO_WEAPON_FAMILIES[family]:'Other'};
}
export function studioWeaponOptions(options:readonly OutfitterChoiceOption[],current:Equipped,state:StudioWeaponBrowse,favorites:ReadonlySet<string>):OutfitterChoiceOption[]{
 const query=state.query.trim().toLowerCase();
 const visible=options.filter(o=>{
  if(o.value==='primary-none')return true;
  const m=studioWeaponMetadata(o,current);
  if(state.classId!=='all'&&m.weapon!==state.classId)return false;
  if(state.familyId!=='all'&&m.family!==state.familyId)return false;
  if(state.mode==='favorites'&&!favorites.has(o.value))return false;
  return !query||[m.name,m.familyLabel,m.weapon??'',o.value].some(s=>s.toLowerCase().includes(query));
 });
 if(state.sort==='az')visible.sort((a,b)=>studioWeaponMetadata(a,current).name.localeCompare(studioWeaponMetadata(b,current).name,'en',{numeric:true,sensitivity:'base'})||a.value.localeCompare(b.value));
 return visible;
}
const FAVORITES_KEY='fieldwork3d.studio-weapon-favorites.v1';
export function readStudioWeaponFavorites(storage:Pick<Storage,'getItem'>|undefined):Set<string>{
 try{const raw=JSON.parse(storage?.getItem(FAVORITES_KEY)??'[]');return new Set(Array.isArray(raw)?raw.filter((id):id is string=>typeof id==='string'&&!!familyPreset(id)):[]);}catch{return new Set();}
}
export function writeStudioWeaponFavorites(storage:Pick<Storage,'setItem'>|undefined,ids:ReadonlySet<string>):void{
 try{storage?.setItem(FAVORITES_KEY,JSON.stringify([...ids].filter(id=>!!familyPreset(id))));}catch{/* optional preference, never blocks equipment */}
}

/** Sidearm browsing is presentation-only; the caller supplies canonical model IDs. */
const SECONDARY_FAVORITES_KEY='fieldwork3d.studio-secondary-favorites.v1';
export function readStudioSecondaryFavorites(storage:Pick<Storage,'getItem'>|undefined,valid:ReadonlySet<string>):Set<string>{
 try{const raw=JSON.parse(storage?.getItem(SECONDARY_FAVORITES_KEY)??'[]');return new Set(Array.isArray(raw)?raw.filter((id):id is string=>typeof id==='string'&&valid.has(id)):[]);}catch{return new Set();}
}
export function writeStudioSecondaryFavorites(storage:Pick<Storage,'setItem'>|undefined,ids:ReadonlySet<string>,valid:ReadonlySet<string>):void{
 try{storage?.setItem(SECONDARY_FAVORITES_KEY,JSON.stringify([...ids].filter(id=>valid.has(id))));}catch{/* preference only */}
}
export function studioSecondaryOptions<T extends {id:string;name:string}>(models:readonly T[],query:string,favoritesOnly:boolean,favorites:ReadonlySet<string>):T[]{
 const q=query.trim().toLowerCase();return models.filter(m=>(!favoritesOnly||favorites.has(m.id))&&(!q||[m.id,m.name].some(v=>v.toLowerCase().includes(q))));
}
