/** SU9: reusable configuration intent, never an operator inventory snapshot. */
import {LOADOUT_SLOTS,validEquipmentChoice} from '../equipment-catalog.ts';
import {validShieldModel,type ShieldModel} from '../equipment-shields.ts';
import {setEquipmentChoice,setShieldIssue,type EquipmentLoadout} from '../equipment-loadouts.ts';
import {readFieldInventory,initialFieldInventory,FIELD_ITEM_IDS,fieldQuantity,type FieldInventory} from '../equipment-field-inventory.ts';
import {readWardrobe,type WardrobeOptions} from '../operator-wardrobe-data.ts';
import {normalizeStudioPresetName,outfitPresetForKit} from '../operator-studio-presets.ts';
import {setRosterWardrobe,equipRosterCatalogPreset} from '../breach-roster.ts';
import {arsenalRecipeFromLegacy,readArsenalRecipe,type ArsenalRecipeV2} from '../arsenal/recipes.ts';
import {quoteQuickPlayArsenalEdit,applyQuickPlayArsenalEdit} from '../arsenal/quickplay-adapter.ts';
import {resolveCatalogConfiguration,starterWeaponPreset} from '../breach-weapon-issue.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import {readGlockRecipe,type GlockRecipe} from '../arsenal/glock-saved-builds.ts';
import {captureStudioSecondary,proposeStudioSecondary} from './secondary-draft.ts';
import type {StudioRoster,StudioRosterMember,StudioReferenceSource} from './reference-model.ts';

export const KIT_PRESET_KEY='fieldwork3d.studio-kit-presets.v1';
export const KIT_PRESET_LIMIT=24;
export type StudioKitPreset=Readonly<{
 name:string;wardrobe:WardrobeOptions;appearanceSeed:number;slots:EquipmentLoadout['slots'];
 primary:ArsenalRecipeV2;field:FieldInventory;secondary?:GlockRecipe|null;shield?:ShieldModel|null;source?:StudioReferenceSource;
}>;
const object=(raw:unknown):raw is Record<string,unknown>=>!!raw&&typeof raw==='object'&&!Array.isArray(raw);
const strings=(raw:unknown)=>Array.isArray(raw)?raw.filter((x):x is string=>typeof x==='string').slice(0,64).map(x=>x.slice(0,256)):[];
function readSource(raw:unknown):StudioReferenceSource|undefined{
 if(!object(raw)||raw.kind!=='reference-look'&&raw.kind!=='proposal-look'&&raw.kind!=='proposal-equipment')return undefined;
 const id=(v:unknown)=>typeof v==='string'?v.slice(0,128):undefined;
 return {kind:raw.kind,referenceId:id(raw.referenceId),timelineId:id(raw.timelineId),
  year:typeof raw.year==='number'&&Number.isInteger(raw.year)?raw.year:undefined,
  seed:typeof raw.seed==='number'&&Number.isInteger(raw.seed)?raw.seed>>>0:undefined,
  mode:raw.mode==='evidence-backed'||raw.mode==='playable-composite'?raw.mode:undefined,
  historicalIds:strings(raw.historicalIds),sourceIds:strings(raw.sourceIds),warnings:strings(raw.warnings)};
}
export function readKitPreset(raw:unknown):StudioKitPreset|null{
 if(!object(raw)||!object(raw.slots)||!object(raw.wardrobe)||raw.wardrobe.version!==1||
    !object(raw.field)||raw.field.version!==1||!Array.isArray(raw.field.stacks))return null;
 const name=normalizeStudioPresetName(raw.name),primary=readArsenalRecipe(raw.primary);
 if(!name||!primary||typeof raw.appearanceSeed!=='number'||!Number.isInteger(raw.appearanceSeed)||raw.appearanceSeed<0||raw.appearanceSeed>0xffffffff)return null;
 const slots={} as EquipmentLoadout['slots'];
 for(const slot of LOADOUT_SLOTS){
  const id=raw.slots[slot];if(typeof id!=='string'||!validEquipmentChoice(slot,id))return null;
  slots[slot]=id;
 }
 if(slots.primary!=='primary-none'&&slots.primary!=='primary-'+primary.weapon)return null;
 const field=readFieldInventory(raw.field,{version:1,slots});
 // Reject malformed or unrepresentable rows, not just a sanitized smaller load.
 if(raw.field.stacks.some(row=>!object(row)||!FIELD_ITEM_IDS.includes(row.itemId as typeof FIELD_ITEM_IDS[number])||
  typeof row.quantity!=='number'||!Number.isInteger(row.quantity)||row.quantity<1))return null;
 const desired=raw.field.stacks as FieldInventory['stacks'];
 if(FIELD_ITEM_IDS.some(id=>desired.filter(s=>s.itemId===id).reduce((n,s)=>n+s.quantity,0)!==fieldQuantity(field,id)))return null;
 const secondary=raw.secondary===undefined?undefined:raw.secondary===null?null:readGlockRecipe(raw.secondary);
 if(raw.secondary!==undefined&&raw.secondary!==null&&!secondary)return null;
 if(raw.shield!==undefined&&raw.shield!==null&&!validShieldModel(raw.shield))return null;
 const shield=validShieldModel(raw.shield)?raw.shield:raw.shield===null?null:undefined;
 return {name,secondary,...(shield!==undefined?{shield}:{}),wardrobe:readWardrobe(raw.wardrobe),appearanceSeed:raw.appearanceSeed,slots,primary,field,source:readSource(raw.source)};
}
export function captureKitPreset(member:StudioRosterMember,name:string):StudioKitPreset|null{
 return readKitPreset({name,wardrobe:member.wardrobe,appearanceSeed:member.appearanceSeed,slots:member.loadout.slots,
  primary:arsenalRecipeFromLegacy(member.loadout.slots.primary==='primary-none'?resolveCatalogConfiguration(member.weaponConfiguration,member.weapon,starterWeaponPreset(member.id)):member.weaponConfiguration),secondary:captureStudioSecondary(member),shield:member.loadout.shield?.model??null,field:member.loadout.fieldInventory??initialFieldInventory(member.loadout),source:member.studioReference});
}
export function readKitPresets(raw:unknown):StudioKitPreset[]{
 if(typeof raw==='string'){try{raw=JSON.parse(raw);}catch{return [];}}
 if(!object(raw)||raw.version!==1||!Array.isArray(raw.presets))return [];
 const result:StudioKitPreset[]=[],seen=new Set<string>();
 for(const value of raw.presets.slice(0,64)){
  const p=readKitPreset(value);if(!p||seen.has(p.name.toLowerCase()))continue;
  result.push(p);seen.add(p.name.toLowerCase());if(result.length>=KIT_PRESET_LIMIT)break;
 }
 return result;
}
export function commitKitPresets(current:readonly StudioKitPreset[],next:readonly StudioKitPreset[],persist:(raw:string)=>void){
 const presets=readKitPresets({version:1,presets:next});
 try{persist(JSON.stringify({version:1,presets}));return {saved:true,presets};}
 catch{return {saved:false,presets:[...current]};}
}
export function applyStudioAppearancePreset(roster:StudioRoster,id:string,wardrobe:WardrobeOptions):StudioRoster{
 const m=roster.members.find(x=>x.id===id);if(!m)return roster;
 const next=setRosterWardrobe(roster,id,outfitPresetForKit(wardrobe,m.loadout));
 return next===roster?roster:{...next,members:next.members.map(x=>x.id===id?{...x,studioReference:undefined}:x)};
}
/** Standalone only. Rebuild configuration and quote final physical fit atomically.
 * Legacy records without a secondary field retain the existing sidearm. */
export function applyStudioKitPreset(roster:StudioRoster,id:string,raw:StudioKitPreset):StudioRoster{
 const preset=readKitPreset(raw),member=roster.members.find(m=>m.id===id);
 if(!preset||!member||preset.slots.primary!=='primary-none'&&!quoteQuickPlayArsenalEdit(roster,id,preset.primary).valid)return roster;
 const armed=preset.slots.primary==='primary-none'?equipRosterCatalogPreset(roster,id,'primary-none'):applyQuickPlayArsenalEdit(roster,id,preset.primary);
 const m=armed.members.find(x=>x.id===id);if(!m)return roster;
 let kit=m.loadout;
 if(preset.shield!==undefined)kit=setShieldIssue(kit,preset.shield);
 if(preset.secondary!==undefined){const secondary=proposeStudioSecondary(m,preset.secondary);if(!secondary)return roster;kit={...kit,secondary};}
 // Remove a direct-mounted pack before evaluating a new carrier.
 if(kit.slots.backpack==='backpack-panel'&&preset.slots.armor!=='armor-carrier')
  kit=setEquipmentChoice(kit,'backpack','backpack-none');
 for(const slot of LOADOUT_SLOTS){
  if(slot==='primary')continue;
  kit=setEquipmentChoice(kit,slot,preset.slots[slot]);
  if(kit.slots[slot]!==preset.slots[slot])return roster;
 }
 kit={...kit,fieldInventory:preset.field};
 const prepared={...m,loadout:kit,wardrobe:preset.wardrobe,appearanceSeed:preset.appearanceSeed};
 const staged={...armed,members:armed.members.map(x=>x.id===id?prepared:x)};
 const validated=setRosterWardrobe(staged,id,preset.wardrobe);
 if(validated===staged)return roster;
 const checked=validated.members.find(x=>x.id===id)!;
 const q=quoteUnifiedPreparation(checked,{kind:'refit'});
 if(!q.ok)return roster;
 return {...validated,members:validated.members.map(x=>x.id===id?{...x,loadout:q.kit,magazines:q.magazines,studioReference:preset.source}:x)};
}
