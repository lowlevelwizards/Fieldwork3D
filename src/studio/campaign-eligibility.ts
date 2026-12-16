import {operationsForce} from '../operations-campaign-profile.ts';
/** DSE: shared Studio projection; mutations stay with existing mode commands. */
import type {CampaignState} from '../campaign-state.ts';
import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {RosterMember} from '../breach-roster.ts';
import type {WardrobeOptions} from '../operator-wardrobe-data.ts';
import {initialWardrobe} from '../operator-wardrobe-data.ts';
import {campaignCatalogDisposition,type CatalogDisposition} from '../dispatch-campaign-selection.ts';
import {dispatchPilotUnclassifiedEditingEnabled} from '../dispatch-campaign-eligibility.ts';
import {careerWardrobeStyleOffered} from '../dispatch-pilot-appearance.ts';
import {familyPreset} from '../equipment-weapon-families.ts';
import {decodeStudioDetailedGear} from './detailed-gear.ts';
import {studioAppearanceGroups,projectStudioAppearance} from './appearance-model.ts';
import {applyStudioModeCommand,studioModeMembers,type StudioModeState} from './mode-commands.ts';
export function studioCampaignGearCatalog(c:CampaignState,slot:LoadoutSlot,itemId:string,current=false):CatalogDisposition{
 const detail=decodeStudioDetailedGear(slot,itemId);
 if(slot==='utility'&&itemId==='utility-nvg'&&!current)return {state:'excluded',reason:'Issued through night vision control'};
 if(detail&&operationsForce(c)){
  const style=campaignCatalogDisposition(c,'wardrobe-style',detail.itemId,undefined,current);
  if(style.state!=='available')return style;
 }else if(detail&&(c.dispatchCareerProfile?!careerWardrobeStyleOffered(detail.itemId):detail.style!=='gloves'))return {state:current?'retained':'excluded',reason:current?'Current appearance retained':'Outside curated appearance'};
 if(current&&itemId==='catalog-current')return {state:'retained',reason:'Current issue retained'};
 const preset=slot==='primary'?familyPreset(itemId):null;
 return campaignCatalogDisposition(c,preset?'weapon-preset':'equipment',detail?.physicalId??itemId,preset?undefined:slot,current);
}
export function studioCampaignAppearance(state:StudioModeState,m:Pick<RosterMember,'id'|'loadout'|'appearanceSeed'>&{wardrobe?:WardrobeOptions},slot:LoadoutSlot){
 const groups=studioAppearanceGroups(m.loadout,m.wardrobe??initialWardrobe(),slot,m.appearanceSeed);
 if(state.mode!=='campaign'||dispatchPilotUnclassifiedEditingEnabled(state.campaign))return groups;
 return projectStudioAppearance(groups,(group,choice)=>{
  const result=applyStudioModeCommand(state,m.id,{kind:'appearance',slot,group,choice});
  if(!result||result===state)return false;
  const changed=studioModeMembers(result).find(o=>o.id===m.id);
  return !!changed&&(JSON.stringify(changed.wardrobe)!==JSON.stringify(m.wardrobe)||JSON.stringify(changed.loadout)!==JSON.stringify(m.loadout));
 });
}
