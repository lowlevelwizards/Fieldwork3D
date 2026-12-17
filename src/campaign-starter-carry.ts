import type {CampaignOperator} from './campaign-state.ts';
import {setEquipmentChoice} from './equipment-loadouts.ts';
import {kitMedicalSupplies} from './equipment-medical-supplies.ts';
import {quoteUnifiedPreparation} from './equipment-unified-preparation.ts';
import {initialWardrobe,resolvedWardrobe,setWardrobeStyle} from './operator-wardrobe-data.ts';

/** Fresh issue only. Try the reference's own carriers first; use an ordinary
 * duty belt/light rig when its reference loadout relies on a pack. */
export function issuePacklessCampaignCarry(operator:CampaignOperator):CampaignOperator{
 const packless=setEquipmentChoice(operator.loadout,'backpack','backpack-none');
 // The bulky trauma bag needs a pack. A fresh medic still gets the basic kit.
 const base=packless.slots.medical==='medical-trauma'?setEquipmentChoice(packless,'medical','medical-basic'):packless;
 const belted=setEquipmentChoice(base,'belt','belt-standard');
 const candidates=[base,belted,setEquipmentChoice(belted,'rig','rig-light')];
 for(const loadout of new Set(candidates)){
  let wardrobe=setWardrobeStyle(operator.wardrobe??initialWardrobe(),'packStyle','no-pack');
  const look=resolvedWardrobe(wardrobe,loadout);
  if(loadout.slots.rig!==operator.loadout.slots.rig)wardrobe=setWardrobeStyle(wardrobe,'rigStyle',look.rigStyle);
  if(loadout.slots.belt!==operator.loadout.slots.belt)wardrobe=setWardrobeStyle(wardrobe,'beltStyle',look.beltStyle);
  const fit=quoteUnifiedPreparation({...operator,loadout,wardrobe},{kind:'refit'});
  if(fit.ok)return {...operator,wardrobe,loadout:fit.kit,magazines:fit.magazines,
   medicalSupplies:loadout.slots.medical===operator.loadout.slots.medical?operator.medicalSupplies:kitMedicalSupplies(loadout)};
 }
 throw Error('Campaign starter gear does not fit without a backpack');
}
