/** Contextual secondary issue for the isolated standalone roster.
 * Existing magazine identities are retained on same-model customization.
 * The unified fit authority determines all actual physical placement. */
import {readGlockRecipe,type GlockRecipe} from '../arsenal/glock-saved-builds.ts';
import {emptySecondaryEquipment,initialSecondaryEquipment,readSecondaryEquipment,SECONDARY_CAPACITY,type SecondaryEquipment} from '../secondary-equipment.ts';
import {normalizeGlockCustomization} from '../weapons/geometry/glock-customization.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import {initialWardrobe,setWardrobeStyle} from '../operator-wardrobe-data.ts';
import {setEquipmentChoice} from '../equipment-loadouts.ts';
import type {RosterMember,RosterState} from '../breach-roster.ts';
export function captureStudioSecondary(member:Pick<RosterMember,'loadout'>):GlockRecipe|null{
 const s=member.loadout.secondary;
 return s?.weapon?{version:1,model:s.weapon,holster:s.holster,spares:s.spareMagazines.map(m=>m.location),
  customization:normalizeGlockCustomization(s.weapon,s.customization)}:null;
}
export function proposeStudioSecondary(member:RosterMember,raw:GlockRecipe|null):SecondaryEquipment|null{
 const before=member.loadout.secondary??emptySecondaryEquipment();
 if(raw===null)return {...emptySecondaryEquipment(),holster:before.holster};
 const recipe=readGlockRecipe(raw);if(!recipe)return null;
 const issued=before.weapon===recipe.model?before:initialSecondaryEquipment(member.id,recipe.model,recipe.holster);
 if(!issued.loadedMagazineId)return null;
 const spareMagazines=issued.spareMagazines.slice(0,recipe.spares.length);
 const prefix=issued.loadedMagazineId.replace(/\/(?:loaded|spare-[0-5])$/,'');
 const occupied=new Set([issued.loadedMagazineId,...issued.spareMagazines.map(m=>m.id)]);
 for(let i=0;i<6&&spareMagazines.length<recipe.spares.length;i++){
  const id=prefix+'/spare-'+i;if(occupied.has(id))continue;
  occupied.add(id);spareMagazines.push({id,rounds:SECONDARY_CAPACITY[recipe.model],location:'belt'});
 }
 if(spareMagazines.length!==recipe.spares.length)return null;
 const requested={...issued,holster:recipe.holster,customization:recipe.customization,spareMagazines};
 const result=readSecondaryEquipment(requested,member.id);
 return result.weapon===recipe.model&&result.spareMagazines.length===recipe.spares.length?result:null;
}
export function quoteStudioSecondary(roster:RosterState,id:string,recipe:GlockRecipe|null):
 {ok:true;member:RosterMember;changesModel:boolean;autoBelt?:'belt-standard'}|{ok:false;reason:string}{
 const m=roster.members.find(x=>x.id===id);if(!m)return {ok:false,reason:'Unknown operator'};
 const secondary=proposeStudioSecondary(m,recipe);if(!secondary)return {ok:false,reason:'Invalid secondary configuration'};
 // Quick Play/standalone issue only. Do not replace an existing belt or
 // discard stock to make the sidearm fit. The entire candidate is quoted.
 const autoBelt=secondary.weapon&&m.loadout.slots.belt==='belt-none'?'belt-standard' as const:undefined;
 const kit=autoBelt?setEquipmentChoice(m.loadout,'belt',autoBelt):m.loadout;
 if(autoBelt&&kit.slots.belt!==autoBelt)return {ok:false,reason:'No compatible belt available'};
 const wardrobe=autoBelt?setWardrobeStyle(m.wardrobe??initialWardrobe(),'beltStyle','duty-belt'):m.wardrobe;
 const candidate={...m,wardrobe,loadout:{...kit,secondary}};
 const q=quoteUnifiedPreparation(candidate,{kind:'refit'});
 return q.ok?{ok:true,member:{...candidate,loadout:q.kit,magazines:q.magazines},changesModel:(m.loadout.secondary?.weapon??null)!==secondary.weapon,autoBelt}:q;
}
export function applyStudioSecondary(roster:RosterState,id:string,recipe:GlockRecipe|null):RosterState{
 const q=quoteStudioSecondary(roster,id,recipe);if(!q.ok)return roster;
 return {...roster,members:roster.members.map(m=>m.id===id?q.member:m)};
}
