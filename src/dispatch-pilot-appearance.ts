/** D6 narrow, visual-only Dispatch pilot appearance policy.
 * Preserve everything outside explicitly authorized appearance fields.
 * A real helmet, armor, clothing cut, insignia and equipment stay unchanged.
 */
import {readWardrobe,resolvedWardrobe,WARDROBE_SLOTS,type WardrobeOptions}
 from './operator-wardrobe-data.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {equipmentSlotForAppearance} from './operator-wardrobe-unified.ts';
import {FABRIC_CAMO_CHANNELS} from './operator-fabric-camo-policy.ts';
import {evaluateDispatchContent} from './dispatch-content-policy.ts';
import {DISPATCH_PILOT_REFERENCE_ID} from './dispatch-content-foundation.ts';
import {DISPATCH_STARTER_CHOICES} from './dispatch-starter-choices.ts';
import {isGloveSolid,isGarmentSolidId,solidChoicesFor} from './operator-garment-color-policy.ts';
import {isSkinToneId,isHairStyleId,isHairToneId}
 from './operator-identity-palette.ts';

export const DISPATCH_APPEARANCE_SOLIDS=['black','navy','charcoal'] as const;
export const DISPATCH_GLOVE_STYLES=['gloves-field','gloves-none'] as const;
export const dispatchAppearanceSolids=(referenceId:string):readonly string[]=>
 DISPATCH_STARTER_CHOICES[referenceId]?.available['solid-color']??
 DISPATCH_APPEARANCE_SOLIDS;
const policy=(kind:'solid-color'|'wardrobe-style',id:string,
 referenceId:string)=>
 evaluateDispatchContent({kind,id,context:{
  mode:'dispatch',referenceId
 }}).selectable;
const same=(left:unknown,right:unknown)=>JSON.stringify(left)===JSON.stringify(right);
const allowedSolid=(value:string|undefined,channel:'top'|'trousers',look:WardrobeOptions,kit:EquipmentLoadout,referenceId:string)=>
 value===undefined||(
  isGarmentSolidId(value)&&dispatchAppearanceSolids(referenceId).includes(value)&&
  solidChoicesFor(channel,resolvedWardrobe(look,kit)).includes(value)&&
  policy('solid-color',value,referenceId));

/** Exact validated diff; normalize current and candidate, then reject ANY
 * unapproved changed key. Legacy unsupported choices are retained, not edited.
 */
export function dispatchPilotAppearanceAllowed(original:WardrobeOptions,
 candidate:WardrobeOptions,kit:EquipmentLoadout,
 referenceId:string=DISPATCH_PILOT_REFERENCE_ID):boolean{
 const before=readWardrobe(original),after=readWardrobe(candidate);
 // Identity attributes only; uniforms retain their modeled cut and markings.
 if(after.skinTone!==undefined&&!isSkinToneId(after.skinTone)||
  after.hairStyle!==undefined&&!isHairStyleId(after.hairStyle)||
  after.hairTone!==undefined&&!isHairToneId(after.hairTone))return false;
 if(after.sleeveState!==before.sleeveState&&
  !['unrolled','cuffed','rolled'].includes(after.sleeveState))return false;
 if(after.trouserHem!==before.trouserHem&&
  !['unbloused','bloused','cuffed'].includes(after.trouserHem))return false;
 if(after.styles.gloves!==before.styles.gloves){
  const id=after.styles.gloves;
  if(!id||!DISPATCH_GLOVE_STYLES.some(item=>item===id)||
    !policy('wardrobe-style',id,referenceId)||
    resolvedWardrobe(after,kit).gloves!==id)return false;
 }
 if(after.gloveSolid!==before.gloveSolid&&
  (!after.gloveSolid||!isGloveSolid(after.gloveSolid)||
   !dispatchAppearanceSolids(referenceId).includes(after.gloveSolid)||
   !policy('solid-color',after.gloveSolid,referenceId)))return false;
 for(const channel of ['top','trousers'] as const){
  if(after.fabricSolids?.[channel]!==before.fabricSolids?.[channel]&&
   (!after.fabricSolids?.[channel]||after.fabricCamo?.[channel]||
    !allowedSolid(after.fabricSolids?.[channel],channel,after,kit,referenceId)))return false;
 }
 // Compare canonical copies after stripping ONLY D6-owned fields. This
 // prevents a partial or malicious Studio save changing helmet setup, patches,
 // visor, camera, accessory mounts or another operator's look.
 const strip=(w:WardrobeOptions)=>{
  const {skinTone,hairStyle,hairTone,sleeveState,trouserHem,gloveSolid,
   styles,fabricSolids,...rest}=w;
  const {gloves,...otherStyles}=styles;
  const {top,trousers,...otherSolids}=fabricSolids??{};
  return {...rest,styles:otherStyles,fabricSolids:otherSolids};
 };
 return same(strip(before),strip(after));
}

/** DSE: modern Career uses a curated police visual palette, not the old
 * single SWAT reference lock. Physical issue is checked independently. */
export const CAREER_WARDROBE_STYLES=new Set([
 'bare','patrol-cap','ach','mich-2001','mich-2002','bump-helmet',
 'polo-shirt','bdu-shirt','acu-shirt','combat-shirt','bdu-trousers','acu-trousers','civilian-cargo',
 'soft-vest','soft-slick','armor-bare','plate-slick','plate-jpc','plate-standard','plate-heavy',
 'no-rig','micro-rig','light-rig','chest-placard','full-chest','split-front',
 'no-belt','plain-belt','duty-belt','battle-belt','padded-belt',
 'no-pack','day-pack','hydration','admin-pack','assault-pack',
 'gloves-none','gloves-field','hiking-shoes','hiking-boots','combat-boots','sneakers',
 'face-none','eyes-none','glasses-standard','glasses-aviator','glasses-wrap','glasses-shield',
 'comms-none','earpiece','over-ear','boom-headset','helmet-ears','knee-none','knee-hard','wrist-none','watch'
]);
export function careerWardrobeStyleOffered(id:string){return CAREER_WARDROBE_STYLES.has(id);}
export function careerWardrobeAppearanceAllowed(original:WardrobeOptions,candidate:WardrobeOptions,kit:EquipmentLoadout,mayIssue:(slot:import('./equipment-loadouts.ts').LoadoutSlot,id:string)=>boolean):boolean{
 const before=readWardrobe(original),after=readWardrobe(candidate),looks=resolvedWardrobe(after,kit);
 for(const slot of WARDROBE_SLOTS){
  const id=after.styles[slot];if(id===before.styles[slot])continue;
  if(!id||!careerWardrobeStyleOffered(id)||looks[slot]!==id)return false;
  const physical=equipmentSlotForAppearance(slot,id);
  if(physical?.slot&&physical.id&&(kit.slots[physical.slot]!==physical.id||!mayIssue(physical.slot,physical.id)))return false;
 }
 const palette=(value:string|undefined)=>value===undefined||['black','navy','charcoal'].includes(value);
 for(const channel of FABRIC_CAMO_CHANNELS){
  const color=after.fabricSolids?.[channel];
  if(color!==before.fabricSolids?.[channel]&&(!palette(color)||color&&!solidChoicesFor(channel,looks).includes(color)))return false;
  if(after.fabricCamo?.[channel]!==before.fabricCamo?.[channel]&&after.fabricCamo?.[channel]!==undefined)return false;
  if(after.lastFabricCamo?.[channel]!==before.lastFabricCamo?.[channel]&&after.lastFabricCamo?.[channel]!==before.fabricCamo?.[channel])return false;
 }
 for(const key of ['headwearColor','gloveSolid','beltSolid','cuffSolid','knitSolid','pouchSolid','strapSolid'] as const)
  if(after[key]!==before[key]&&!palette(after[key]))return false;
 if(after.footwearColor!==before.footwearColor&&after.footwearColor!==undefined&&!['black','grey','navy'].includes(after.footwearColor))return false;
 if(after.headwearCamo!==before.headwearCamo&&after.headwearCamo!==undefined)return false;
 if(after.markings!==before.markings){
  for(const key of ['leftShoulder','rightShoulder','armband','chest'] as const){
   const id=after.markings?.[key];if(id!==before.markings?.[key]&&id!==undefined&&id!=='label-police'&&id!=='label-swat')return false;
  }
 }
 // Only named visual fields are editable. Mounts, medical, physical gear,
 // hidden toggles and every unknown legacy preference remain untouched.
 const strip=(w:WardrobeOptions)=>{
  const {styles,skinTone,hairStyle,hairTone,sleeveState,trouserHem,gloveSolid,
   fabricSolids,fabricCamo,lastFabricCamo,headwearColor,headwearCamo,beltSolid,
   cuffSolid,knitSolid,pouchSolid,strapSolid,footwearColor,markings,...rest}=w;
  return rest;
 };
 return same(strip(before),strip(after));
}
