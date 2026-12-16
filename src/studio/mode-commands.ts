import {operationsForce} from '../operations-campaign-profile.ts';
import {hasIssuedPrimary} from '../equipment-loadouts.ts';
import {applyCampaignSecondaryRecipe} from '../equipment-campaign-quick-prep.ts';
/** SU18/19: authorized command projection for actual mode states.
 * Campaign is never converted to a roster for mutation. */
import type {ShieldModel} from '../equipment-shields.ts';
import {equipRosterShield,equipRosterGear,equipRosterCarryGear,equipRosterCatalogPreset,equipRosterFieldInventory,setRosterWardrobe,renameRosterMember,setRosterOperatorColor,cycleRosterAppearance,type RosterState,type RosterMember} from '../breach-roster.ts';
import {equipCampaignShield,equipCampaignGear,equipCampaignCarryGear,equipCampaignOwnedPreset,purchaseAndEquipCatalogWeapon,equipCampaignNightVision,equipCampaignFieldInventory,setCampaignWardrobe,renameCampaignOperator,setCampaignOperatorColor,type CampaignState} from '../campaign-state.ts';
import {initialWardrobe,resolvedWardrobe,setWardrobeStyle,type WardrobeOptions} from '../operator-wardrobe-data.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import {quoteQuickPlayArsenalEdit,applyQuickPlayArsenalEdit} from '../arsenal/quickplay-adapter.ts';
import {quoteCampaignArsenalEdit,commitCampaignArsenalEdit} from '../arsenal/campaign-adapter.ts';
import {catalogWeaponQuote} from '../campaign-weapon-procurement.ts';
import {matchingFamilyPreset} from '../equipment-weapon-families.ts';
import {equipStudioDetailedGear,decodeStudioDetailedGear} from './detailed-gear.ts';
import {matchStudioUniform} from './uniform-set.ts';
import {pairedUniformFor} from '../operator-uniform-pairing.ts';
import {editStudioAppearance} from './appearance-model.ts';
import {applyStudioSecondary,quoteStudioSecondary} from './secondary-draft.ts';
import {initialFieldInventory,type FieldInventory} from '../equipment-field-inventory.ts';
import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {ArsenalRecipeV2} from '../arsenal/recipes.ts';
import type {GlockRecipe} from '../arsenal/glock-saved-builds.ts';
export type StudioModeState={mode:'quick';roster:RosterState}|{mode:'campaign';campaign:CampaignState};
export type StudioCommand=
 {kind:'clear-optional';slots?:readonly LoadoutSlot[]}|
 {kind:'shield';model:ShieldModel|null}|{kind:'night-vision';model:import('../equipment-loadouts.ts').NightVisionModel|null}|{kind:'equip';slot:LoadoutSlot;itemId:string}|{kind:'appearance';slot:LoadoutSlot;group:string;choice:string}|
 {kind:'wardrobe';wardrobe:WardrobeOptions}|{kind:'field';inventory:FieldInventory}|{kind:'refit'}|
 {kind:'primary';recipe:ArsenalRecipeV2}|{kind:'secondary';recipe:GlockRecipe|null}|{kind:'rename';name:string}|{kind:'color';color:string}|{kind:'reroll'};
export function studioModeMembers(state:StudioModeState):(RosterMember&{medicalSupplies?:import('../equipment-medical-supplies.ts').FieldMedicalSupplies})[]{
 if(state.mode==='quick')return state.roster.members;
 // Read-only projection for the existing viewport; never committed as a roster.
 return state.campaign.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').map(o=>({
  id:o.id,callsign:o.callsign,squadColor:o.squadColor,missions:o.missions,successful:o.successful,injuries:o.injuries,recovery:o.recoveryDays,
  weapon:o.weapon,magazine:o.magazine,reserve:o.reserve,fired:o.shotsFired,appearanceSeed:o.appearanceSeed,loadout:o.loadout,
  wardrobe:o.wardrobe??initialWardrobe(),magazines:o.magazines,loadedMagazineId:o.loadedMagazineId,weaponConfiguration:o.weaponConfiguration,medicalSupplies:o.medicalSupplies}));
}
export function quoteStudioModePrimary(state:StudioModeState,id:string,recipe:ArsenalRecipeV2){
 if(state.mode==='campaign')return quoteCampaignArsenalEdit(state.campaign,id,recipe);
 const q=quoteQuickPlayArsenalEdit(state.roster,id,recipe);return {...q,canCommit:q.valid};
}
function quickCommand(roster:RosterState,id:string,c:StudioCommand):RosterState|null{
 const m=roster.members.find(x=>x.id===id);if(!m)return null;
 switch(c.kind){
  case 'clear-optional':return null; // composed atomically at mode boundary
  case 'night-vision':return null;
  case 'shield':return equipRosterShield(roster,id,c.model,'unified');
  case 'equip':return c.itemId.startsWith('look:')?equipStudioDetailedGear(roster,id,c.slot,c.itemId):
   c.slot==='primary'?equipRosterCatalogPreset(roster,id,c.itemId):
   c.slot==='rig'||c.slot==='belt'||c.slot==='backpack'?equipRosterCarryGear(roster,id,c.slot,c.itemId,'unified'):equipRosterGear(roster,id,c.slot,c.itemId,'unified');
  case 'appearance':return c.group==='uniform-set'?matchStudioUniform(roster,id,c.slot,c.choice):
   setRosterWardrobe(roster,id,editStudioAppearance(m.loadout,m.wardrobe,c.slot,c.group,c.choice,m.appearanceSeed));
  case 'wardrobe':return setRosterWardrobe(roster,id,c.wardrobe);
  case 'field':return equipRosterFieldInventory(roster,id,c.inventory,'unified');
  case 'refit':{const q=quoteUnifiedPreparation(m,{kind:'refit'});return q.ok?{...roster,members:roster.members.map(o=>o.id===id?{...o,loadout:q.kit,magazines:q.magazines}:o)}:null;}
  case 'primary':return quoteQuickPlayArsenalEdit(roster,id,c.recipe).valid?applyQuickPlayArsenalEdit(roster,id,c.recipe):null;
  case 'secondary':return quoteStudioSecondary(roster,id,c.recipe).ok?applyStudioSecondary(roster,id,c.recipe):null;
  case 'rename':return renameRosterMember(roster,id,c.name);
  case 'color':return setRosterOperatorColor(roster,id,c.color);
  case 'reroll':return cycleRosterAppearance(roster,id);
 }
}
function campaignEquip(c:CampaignState,id:string,slot:LoadoutSlot,itemId:string):CampaignState|null{
 const m=c.operators.find(o=>o.id===id);if(!m)return null;
 if(slot==='primary'){
  if(itemId==='primary-none'){
   if(!hasIssuedPrimary(m.loadout))return c;
   const next=equipCampaignOwnedPreset(c,id,itemId);return next===c?null:next;
  }
  if(itemId==='catalog-current'||hasIssuedPrimary(m.loadout)&&m.weaponConfiguration.build&&matchingFamilyPreset(m.weaponConfiguration.build)?.id===itemId)return c;
  const issued=equipCampaignOwnedPreset(c,id,itemId);
  if(issued!==c)return issued;
  const offer=c.dispatchCareerProfile||operationsForce(c)?catalogWeaponQuote(c,itemId):undefined;
  if(offer?.canPurchase&&offer.stock===0){const purchased=purchaseAndEquipCatalogWeapon(c,id,itemId);if(purchased!==c)return purchased;}
  return null;
 }
 const target=itemId.startsWith('look:')?decodeStudioDetailedGear(slot,itemId):null;
 if(itemId.startsWith('look:')&&!target)return null;
 const physical=target?.physicalId??itemId;
 const prepared=m.loadout.slots[slot]===physical?c:slot==='rig'||slot==='belt'||slot==='backpack'?
  equipCampaignCarryGear(c,id,slot,physical,'unified'):equipCampaignGear(c,id,slot,physical,'unified');
 const updated=prepared.operators.find(o=>o.id===id)!;
 if(updated.loadout.slots[slot]!==physical)return null;
 if(!target)return prepared;
 const wardrobe=setWardrobeStyle(updated.wardrobe??initialWardrobe(),target.style,target.itemId);
 const next=setCampaignWardrobe(prepared,id,wardrobe);
 const final=next.operators.find(o=>o.id===id)!;
 return resolvedWardrobe(final.wardrobe,final.loadout)[target.style]===target.itemId?next:null;
}
function campaignCommand(c:CampaignState,id:string,cmd:StudioCommand):CampaignState|null{
 const m=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(c.activeContractId||!m)return null;
 switch(cmd.kind){
  case 'clear-optional':return null; // composed atomically at mode boundary
  case 'night-vision':return equipCampaignNightVision(c,id,cmd.model,'unified');
  case 'shield':return equipCampaignShield(c,id,cmd.model,'unified');
  case 'equip':return campaignEquip(c,id,cmd.slot,cmd.itemId);
  case 'appearance':{
   if(cmd.group==='uniform-set'){
    if(cmd.slot!=='top'&&cmd.slot!=='legs')return null;
    const pair=pairedUniformFor(cmd.slot==='top'?'top':'trousers',m.wardrobe??initialWardrobe(),m.loadout);
    return pair?.id===cmd.choice?campaignEquip(c,id,pair.slot==='top'?'top':'legs','look:'+pair.id):null;
   }
   return setCampaignWardrobe(c,id,editStudioAppearance(m.loadout,m.wardrobe??initialWardrobe(),cmd.slot,cmd.group,cmd.choice,m.appearanceSeed));
  }
  case 'wardrobe':return setCampaignWardrobe(c,id,cmd.wardrobe);
  case 'field':return equipCampaignFieldInventory(c,id,cmd.inventory,'unified');
  case 'refit':return equipCampaignFieldInventory(c,id,m.loadout.fieldInventory??initialFieldInventory(m.loadout),'unified');
  case 'primary':{const result=commitCampaignArsenalEdit(c,id,cmd.recipe);return result.quote.canCommit?result.state:null;}
  case 'rename':return renameCampaignOperator(c,id,cmd.name);
  case 'color':return m.squadColor===cmd.color?c:setCampaignOperatorColor(c,id,cmd.color);
  // Campaign secondary issue and seed editing require their own approved authorities.
  case 'secondary':return applyCampaignSecondaryRecipe(c,id,cmd.recipe,'unified');
   case 'reroll':return null;
 }
}
/** Strip only explicitly removable physical equipment. All intermediate
 * changes are detached domain proposals; no partial publication on failure.
 * Retain primary weapon, clothing, footwear and carried stock. A belt may
 * remain necessary for a Campaign sidearm: never silently revoke that issue. */
export function clearStudioOptionalGear(state:StudioModeState,id:string,slots?:readonly LoadoutSlot[]):StudioModeState|null{
 const original=studioModeMembers(state).find(o=>o.id===id);if(!original)return null;
 if(state.mode==='campaign'&&state.campaign.activeContractId)return null;
 const includes=(slot:LoadoutSlot)=>!slots||slots.includes(slot);
 let current=state;
 if(includes('armor')&&original.loadout.shield){const next=applyStudioModeCommand(current,id,{kind:'shield',model:null});if(!next||studioModeMembers(next).find(o=>o.id===id)?.loadout.shield)return null;current=next;}
 if(includes('primary')&&state.mode==='quick'&&original.loadout.secondary?.weapon){
  const next=applyStudioModeCommand(current,id,{kind:'secondary',recipe:null});
  if(!next||studioModeMembers(next).find(o=>o.id===id)?.loadout.secondary?.weapon)return null;current=next;
 }
 const removals=[['head','head-none'],['hands','hands-none'],['medical','medical-none'],['utility','utility-none'],['tactical','tactical-none'],['backpack','backpack-none'],['armor','armor-none'],['rig','rig-none'],['belt','belt-none']] as const;
 for(const [slot,itemId] of removals){
  if(!includes(slot))continue;
  const member=studioModeMembers(current).find(o=>o.id===id);if(!member)return null;
  if(member.loadout.slots[slot]===itemId)continue;
  if(slot==='belt'&&member.loadout.secondary?.weapon)continue;
  const next=applyStudioModeCommand(current,id,{kind:'equip',slot,itemId});
  if(!next||studioModeMembers(next).find(o=>o.id===id)?.loadout.slots[slot]!==itemId)return null;
  current=next;
 }
 const member=studioModeMembers(current).find(o=>o.id===id);if(!member)return null;
 let wardrobe=member.wardrobe??initialWardrobe();
 if(includes('head'))for(const [slot,empty] of [['facewear','face-none'],['eyewear','eyes-none'],['headset','comms-none']] as const)wardrobe=setWardrobeStyle(wardrobe,slot,empty);
 if(includes('hands'))wardrobe=setWardrobeStyle(wardrobe,'wrist','wrist-none');
 if(includes('legs'))wardrobe=setWardrobeStyle(wardrobe,'knees','knee-none');
 if(JSON.stringify(wardrobe)!==JSON.stringify(member.wardrobe??initialWardrobe())){const next=applyStudioModeCommand(current,id,{kind:'wardrobe',wardrobe});if(!next)return null;current=next;}
 return current;
}
export function applyStudioModeCommand(state:StudioModeState,id:string,command:StudioCommand):StudioModeState|null{
 if(command.kind==='clear-optional')return clearStudioOptionalGear(state,id,command.slots);
 if(state.mode==='quick'){
  const next=quickCommand(state.roster,id,command);
  return next===null?null:next===state.roster?state:{mode:'quick',roster:next};
 }
 const next=campaignCommand(state.campaign,id,command);
 return next===null?null:next===state.campaign?state:{mode:'campaign',campaign:next};
}
