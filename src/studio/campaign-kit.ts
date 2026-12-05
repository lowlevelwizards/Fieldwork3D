/** Campaign configuration recipes never grant a donor's owned weapon or magazines. */
import {applyCampaignKitRecipe,equipCampaignShield,setCampaignWardrobe,type CampaignState} from '../campaign-state.ts';
import {arsenalRecipeToLegacy} from '../arsenal/recipes.ts';
import {readKitPreset,type StudioKitPreset} from './kit-presets.ts';
import {resolvedWardrobe,initialWardrobe} from '../operator-wardrobe-data.ts';
import {rearCarrierMount} from '../operator-equipment-assembly.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import {dispatchPilotUnclassifiedEditingEnabled} from '../dispatch-campaign-eligibility.ts';
import {LOADOUT_SLOTS} from '../equipment-catalog.ts';
export function applyStudioCampaignKit(c:CampaignState,id:string,raw:StudioKitPreset):CampaignState{
 const preset=readKitPreset(raw),member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!preset||!member||c.activeContractId)return c;
 const config=arsenalRecipeToLegacy(preset.primary);if(!config)return c;
 // The existing Campaign recipe transaction verifies exact owned body, stock,
 // field quantities and policy. Secondary equipment always belongs to recipient.
 const prepared=preset.shield!==undefined&&preset.shield!==(member.loadout.shield?.model??null)?equipCampaignShield(c,id,preset.shield,'unified'):c;
 if(preset.shield!==undefined&&((prepared.operators.find(o=>o.id===id)?.loadout.shield?.model??null)!==preset.shield))return c;
 const proposed=applyCampaignKitRecipe(prepared,id,{id:'kit-studio-proposal',name:preset.name,weapon:preset.primary.weapon,
  kit:{version:1,slots:preset.slots,fieldInventory:preset.field},weaponConfiguration:config},'unified');
 if(proposed===prepared)return c;
 const issued=proposed.operators.find(o=>o.id===id)!;
 if(LOADOUT_SLOTS.some(slot=>issued.loadout.slots[slot]!==preset.slots[slot]))return c;
 const wardrobe=setCampaignWardrobe(proposed,id,preset.wardrobe);
 if(wardrobe===proposed)return c;
 const target=wardrobe.operators.find(o=>o.id===id)!;
 if(target.loadout.slots.backpack==='backpack-panel'&&!rearCarrierMount(resolvedWardrobe(target.wardrobe??initialWardrobe(),target.loadout).armorStyle))return c;
 const fit=quoteUnifiedPreparation(target,{kind:'refit'});if(!fit.ok)return c;
 return {...wardrobe,operators:wardrobe.operators.map(o=>o.id===id?{...o,
  appearanceSeed:dispatchPilotUnclassifiedEditingEnabled(c)?preset.appearanceSeed:o.appearanceSeed,
  loadout:fit.kit,magazines:fit.magazines}:o)};
}
