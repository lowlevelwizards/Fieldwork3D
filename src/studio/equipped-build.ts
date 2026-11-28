/** Recipe-only view of the currently equipped primary or secondary. */
import {arsenalRecipeFromLegacy} from '../arsenal/recipes.ts';
import {captureStudioSecondary} from './secondary-draft.ts';
import type {RosterMember} from '../breach-roster.ts';
import type {StudioWeaponSlot} from './navigation.ts';
export function equippedStudioBuild(member:RosterMember|undefined|null,slot:StudioWeaponSlot|null){
 if(!member||!slot)return null;
 if(slot==='primary'){
  const recipe=arsenalRecipeFromLegacy(member.weaponConfiguration);
  return recipe?{kind:'primary' as const,source:{id:'equipped-primary',name:'Equipped primary',recipe}}:null;
 }
 const recipe=captureStudioSecondary(member);return recipe?{kind:'secondary' as const,recipe}:null;
}
