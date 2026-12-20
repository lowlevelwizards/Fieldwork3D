import {HEADSET_IDS,HEADSET_NAMES,HEADSET_COLORS,headsetFitReason,type HeadsetColor,type HeadsetMount} from './operator-headset-catalog.ts';
import {isShemaghColor,type ShemaghColor} from './operator-shemagh-palette.ts';
import {FOOTWEAR,FOOTWEAR_IDS,canonicalFootwear,footwearForEquipment,footwearColorChoices,footwearHemOptions} from './operator-footwear-catalog.ts';
import {BELT_PROFILES,beltStyleForEquipment,canonicalBeltStyle,beltSolidChoices} from './operator-belt-profile.ts';
/** Tactical Wardrobe 2.0: style recipes, not new weapons or magic inventory.
 * Physical protection, carrying capacity, costs and ownership remain in
 * equipment-catalog / equipment-loadouts / campaign-state.
 */
import {PACK_PROFILES,packStylesForEquipment,packDefaultForEquipment,migratePackAppearance} from './operator-backpack-catalog.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {readHelmetSetup,type HelmetSetupV1} from './operator-helmet-setup-policy.ts';
import {readHelmetField,type HelmetFieldOptions} from './operator-helmet-field-policy.ts';
import {canonicalBallisticHelmet} from './operator-ballistic-helmet-cut.ts';
import {readPasgtDetails,type PasgtDetails} from './operator-pasgt-cover-policy.ts';
import {isPoliceVisorPosition,isPoliceVisorTint,isPoliceVisorFrame,type PoliceVisorOptions} from './operator-police-visor-policy.ts';
import {isM56Details,isM56Net,type M56Options} from './operator-ddr-m56-policy.ts';
import {isM1956Variant,type M1956Variant} from './operator-m1956-policy.ts';
import {isAliceLc2Load,type AliceLc2Load} from './operator-alice-lc2-policy.ts';
import {readHelmetCoverConfig,type HelmetCoverConfig} from './operator-helmet-cover-policy.ts';
import {readIdentityMarkings,type IdentityMarkings} from './operator-identity-markings.ts';
import {isSkinToneId,isHairStyleId,isHairToneId,
 type SkinToneId,type HairStyleId,type HairToneId} from './operator-identity-palette.ts';
import {wardrobeMount} from './operator-wardrobe-mounts.ts';
import {validArmorSolid,validRigSolid}
 from './operator-rig-authenticity-policy.ts';
import {isGarmentColorway,topColorwayChoices} from './operator-upper-colorways.ts';
import {isGarmentSolidId,isGloveSolid,FABRIC_SOLID_CHOICES,solidChoicesFor,type GloveSolidId,type GarmentSolidId}
 from './operator-garment-color-policy.ts';
import {initialWardrobeAccessories,readWardrobeAccessories,
 type WardrobeAccessoryConfiguration} from './operator-wardrobe-accessories.ts';
import {isHeadwearSolidColorId,type HeadwearSolidColorId} from './operator-headwear-colors.ts';
import {isD2FaceSolid,isD2MaskSolid,migrateD2Eyewear,readD2AccessoryOptions,
 isFullFaceMask,migrateD2Facewear,type D2FaceSolid,type D2MaskSolid,type D2AccessoryOptions} from './operator-head-accessory-catalog.ts';
import {isHeadwearCamoId,type HeadwearCamoId,nextHeadwearCamoRoll} from './operator-headwear-camo.ts';
import {FABRIC_CAMO_CHANNELS,fabricCamoCompatible,type FabricCamoChannel,type CamoOutfit}
 from './operator-fabric-camo-policy.ts';
export const WARDROBE_SLOTS=[
 'headwear','facewear','eyewear','headset','top','trousers','footwear',
 'armorStyle','rigStyle','beltStyle','packStyle','gloves','knees','wrist'
] as const;
export type WardrobeSlot=typeof WARDROBE_SLOTS[number];
export type WardrobeItem={
 id:string;slot:WardrobeSlot;name:string;
 family:string;style:string;onlyWith?:readonly string[];
};
const ITEMS:WardrobeItem[]=[];
function add(slot:WardrobeSlot,family:string,records:readonly (readonly [string,string])[],
 onlyWith?:readonly string[]){
 for(const [id,name] of records)ITEMS.push({id,slot,name,family,style:id,onlyWith});
}
add('headwear','bare',[['bare','Uncovered']]);
// Register only actually supported headwear. Ballistic cuts live in Details.
add('headwear','soft',[
 ['patrol-cap','Patrol Cap'],['beanie','Beanie'],['boonie','Boonie Hat'],
 ['beret','Military Beret']
]);
add('headwear','ballistic',[
 ['soviet-steel','Steel Helmet'],['pasgt','PASGT-Style Helmet'],
 ['ach','Ballistic Helmet'],['mich-2001','High-Cut Helmet'],['mich-2002','Mid-Cut Helmet'],
 ['m1-steel','US M1 Steel Helmet'],['ddr-m56','East German M56 Steel Helmet'],
]);
add('facewear','face',[
 ['face-none','Uncovered'],['balaclava-one','One-Opening Balaclava'],
 ['balaclava-three','Three-Hole Balaclava'],
 ['balaclava-open','Open-Face Balaclava'],['gaiter','Neck Gaiter'],
 ['shemagh','Shemagh / Field Scarf'],['bandana','Bandana'],
 ['half-mask','Tactical Half-Mask'],
 ['respirator-half','Half-Face Respirator'],
 ['gas-gp5','Hood Gas Mask'],['gas-m17','Cheek-Filter Gas Mask'],
 ['gas-m40','Canister Gas Mask'],['gas-m50','Panoramic Gas Mask']
]);
add('eyewear','eyewear',[
 ['eyes-none','None'],['glasses-standard','Standard Glasses'],
 ['glasses-aviator','Aviator Sunglasses'],
 ['glasses-wrap','Shooting Glasses'],
 ['glasses-shield','Ballistic Eyeshield'],
 ['goggles-low','Low-Profile Tactical Goggles'],
 ['goggles-field','Bulky Field Goggles'],
 ['goggles-retro','Vintage Motor Goggles']
]);
add('headset','headset',[['comms-none','None'],...HEADSET_IDS.map(id=>[id,HEADSET_NAMES[id]] as const)]);
// The clothed base rig is an internal foundation, not a selectable legacy cut.
// Stage 3B: only the two approved prototype families remain in the active catalog.
add('top','uniform',[
 ['bdu-shirt','Classic Field Blouse'],['acu-shirt','Modern Utility Blouse'],
 ['combat-shirt','Combat Shirt'],['smock-jacket','Windproof Field Smock'],
 ['gorka-jacket','Mountain / Gorka Jacket'],
 ['t-shirt','T-Shirt'],['button-up-shirt','Button-Up Shirt'],
 ['polo-shirt','Polo Shirt'],['tank-top','Tank Top'],['hoodie','Hooded Sweatshirt'],['casual-jacket','Casual Zip Jacket']
]);
// Bare-short placeholders are no longer visible wardrobe options.
// Unremodeled lower-body pieces are represented by one honest foundation.
add('trousers','uniform',[
 ['bdu-trousers','Classic Field Trousers'],
 ['acu-trousers','Modern Utility Trousers'],
 ['gorka-trousers','Mountain / Gorka Trousers']
]);
add('trousers','civilian',[['jeans','Jeans'],['civilian-cargo','Civilian Cargo Trousers'],['cargo-shorts','Cargo Shorts'],['track-pants','Track Pants']]);
for(const id of FOOTWEAR_IDS){const p=FOOTWEAR[id];add('footwear',p.height==='bare'?'unshod':p.height==='low'?'light':'boots',[[id,p.name]]);}
add('armorStyle','none',[['armor-bare','No Armor']]);
add('armorStyle','soft',[
 ['soft-slick','Concealable Soft Armor'],
 ['soft-vest','External Police / Tactical Vest'],
 ['soft-flak','Traditional Fragmentation Vest']
]);
add('armorStyle','plates',[
 ['plate-slick','Slick Plate Carrier'],
 ['plate-jpc','Lightweight Plate Carrier'],
 ['plate-standard','Standard Plate Carrier'],
 ['plate-heavy','Heavy Assault Plate Carrier'],
 ['plate-legacy','Full-Coverage Military Armor']
]);
add('rigStyle','none',[['no-rig','None']]);
add('rigStyle','light',[
 ['micro-rig','Micro Chest Rig'],
 ['light-rig','Classic X-Harness Chest Rig'],
 ['chest-placard','Triple Magazine Placard'],
 ['chicom-rig','Classic Three-Cell Canvas Rig'],
 ['bandolier','Minimal Bandolier']
]);
add('rigStyle','full',[
 ['field-webbing','Field Webbing'],['alice-lc2','US ALICE LC-2 Webbing'],
 ['m1956-lce','US M1956 Canvas Field Webbing'],
 ['lbv','Load-Bearing Vest'],
 ['full-chest','Full Bib / Patrol Rig'],
 ['split-front','Split-Front Chest Rig'],
 ['sadf-webbing','Bush / SADF-Style Webbing']
]);
add('beltStyle','none',[['no-belt',BELT_PROFILES['no-belt'].name]]);
add('beltStyle','light',[['plain-belt',BELT_PROFILES['plain-belt'].name]]);
add('beltStyle','standard',[['duty-belt',BELT_PROFILES['duty-belt'].name]]);
add('beltStyle','battle',[['battle-belt',BELT_PROFILES['battle-belt'].name]]);
add('beltStyle','padded',[['padded-belt',BELT_PROFILES['padded-belt'].name]]);
add('packStyle','none',[['no-pack',PACK_PROFILES['no-pack'].label]]);
add('packStyle','day',[
 ['hydration',PACK_PROFILES['hydration'].label],['admin-pack',PACK_PROFILES['assault-panel'].label],
 ['day-pack',PACK_PROFILES['day-pack'].label],['assault-pack',PACK_PROFILES['assault-pack'].label],
 ['civilian-pack',PACK_PROFILES['civilian-pack'].label]
]);
add('packStyle','field',[
 ['field-pack',PACK_PROFILES['field-pack'].label],['rucksack',PACK_PROFILES['rucksack'].label],
 ['medic-pack',PACK_PROFILES['medic-pack'].label],['comms-pack',PACK_PROFILES['comms-pack'].label]
]);
add('gloves','gloves',[['gloves-none','Bare Hands'],
 ['gloves-field','Field Gloves']]);
add('knees','knees',[['knee-none','None'],
 ['knee-hard','Hard Knee Pads']]);
add('wrist','wrist',[
 ['wrist-none','None'],['watch','Field Watch'],
 ['wrist-nav','Wrist Navigation Device']
]);
export const WARDROBE_ITEMS:readonly WardrobeItem[]=ITEMS;
export const wardrobeItemsForSlot=(slot:WardrobeSlot)=>
 WARDROBE_ITEMS.filter(x=>x.slot===slot);
export const wardrobeItem=(slot:WardrobeSlot,id:string)=>
 WARDROBE_ITEMS.find(x=>x.slot===slot&&x.id===id);
export const SLEEVE_STATES=['unrolled','cuffed','rolled','short'] as const;
export type SleeveState=typeof SLEEVE_STATES[number];
export const TROUSER_HEMS=['unbloused','bloused','cuffed'] as const;
export type TrouserHem=typeof TROUSER_HEMS[number];
export const sleeveStateOptions=(top:string)=>top==='button-up-shirt'?SLEEVE_STATES:
 top==='bdu-shirt'||top==='acu-shirt'||top==='combat-shirt'?
 SLEEVE_STATES.filter(state=>state!=='short'):['unrolled'] as const;
export const trouserHemOptions=(trousers:string,footwear?:string)=>footwear?footwearHemOptions(trousers,footwear):trousers==='bdu-trousers'||
 trousers==='acu-trousers'||trousers==='gorka-trousers'?TROUSER_HEMS:['unbloused'] as const;
export type WardrobeOptions=HelmetCoverConfig&{
 /** Optional additive H1 modern modular helmet configuration. */
 helmetSetup?:HelmetSetupV1;
 /** H7 independent, appearance-only helmet field customization. */
 helmetField?:HelmetFieldOptions;
 /** PASGT-family field-dress options; saved separately from modern mounts. */
 pasgtDetails?:PasgtDetails;
 version:1;styles:Partial<Record<WardrobeSlot,string>>;
 /** East German helmet details are appearance-only. */
 m56Details?:M56Options['m56Details'];m56Net?:M56Options['m56Net'];
 policeVisorPosition?:PoliceVisorOptions['policeVisorPosition'];
 policeVisorTint?:PoliceVisorOptions['policeVisorTint'];
 policeVisorFrame?:PoliceVisorOptions['policeVisorFrame'];
 /** Optional explicit identity; missing values retain the historical seeded look. */
 skinTone?:SkinToneId;hairStyle?:HairStyleId;hairTone?:HairToneId;
 /** D2 balaclava topology variant: mouth shown (three-hole) or covered (two-hole). */
 d2FaceMode?:'three-hole'|'two-hole'|'lowered'|'mouth'|'nose'|
  'draped'|'face-wrap'|'head-wrap'|'raised';
 d2FaceSolid?:D2FaceSolid;
 shemaghColor?:ShemaghColor;
 headsetColor?:HeadsetColor;headsetMount?:HeadsetMount;
 d2MaskColor?:D2MaskSolid;
 /** Eyewear frame, lens and subtype stay independent of the physical model. */
 d2Accessories?:D2AccessoryOptions;
 headwearColor?:HeadwearSolidColorId;headwearCamo?:HeadwearCamoId;
 headwearCamoRoll?:number;
 /** R5C visual drape, not a separate helmet or equipment class. */
 beretDrape?:'left'|'right';
 /** Approved original prints on verified textile channels. */
 fabricCamo?:Partial<Record<FabricCamoChannel,HeadwearCamoId>>;
 /** Saved individual fabric-cut seeds; never regenerated during animation. */
 fabricCamoRoll?:Partial<Record<FabricCamoChannel,number>>;
 /** Last selected approved print, remembered even when a solid is active. */
 lastFabricCamo?:Partial<Record<FabricCamoChannel,HeadwearCamoId>>;
 /** Contextual solid fabric per physical channel; hidden when that channel
  * has an active approved camouflage, but retained for later restoring. */
 fabricSolids?:Partial<Record<FabricCamoChannel,GarmentSolidId>>;
 /** Optional manual knitted/rolled cuff and combat-shirt body colors. */
 cuffSolid?:GarmentSolidId;
 knitSolid?:GarmentSolidId;
 /** Advanced pouch-only solid override; absent means inherit rig textile. */
 pouchSolid?:GarmentSolidId;
 /** Independent belt dye; an absent value inherits existing gear appearance. */
 beltSolid?:GarmentSolidId;
 /** Independent visual glove dye. No relation to the selected shirt fabric. */
 gloveSolid?:GloveSolidId;
 /** Replaceable harness material; ignored on sewn/integrated rigs. */
 strapSolid?:GarmentSolidId;
 sleeveState:SleeveState;trouserHem:TrouserHem;
 footwearColor?:string;
 /** Optional visual load size; actual supply and ammunition are unchanged. */
 aliceLoad?:AliceLc2Load;
 /** Cotton-canvas H-suspender load, visual only. */
 m1956Variant?:M1956Variant;
 /** Contextual new-garment materials, never the abolished global palette. */
 topColorway:string;
 accessories:WardrobeAccessoryConfiguration;
 /** R5 cosmetic-only, optional markings. Empty means no extra emblems. */
 markings?:IdentityMarkings;
 mounts:{medical?:string;utility?:string;magazineOrder:'left-right'|'right-left'};
};
const DEFAULTS:Record<WardrobeSlot,string>={
 headwear:'ach',facewear:'face-none',eyewear:'eyes-none',headset:'comms-none',
 top:'bdu-shirt',trousers:'bdu-trousers',footwear:'combat-boots',
 armorStyle:'soft-vest',rigStyle:'light-rig',beltStyle:'duty-belt',
 packStyle:'day-pack',gloves:'gloves-field',knees:'knee-none',
 wrist:'wrist-none'
};
export const initialWardrobe=():WardrobeOptions=>({
 version:1,styles:{},sleeveState:'unrolled',trouserHem:'bloused',
 topColorway:'standard',
 accessories:initialWardrobeAccessories(),
 mounts:{magazineOrder:'left-right'}
});
export function readWardrobe(raw:unknown):WardrobeOptions{
 const result=initialWardrobe();
 if(!raw||typeof raw!=='object')return result;
 const v=raw as Partial<WardrobeOptions>;
 if(v.version!==1)return result;
 if(isSkinToneId(v.skinTone))result.skinTone=v.skinTone;
 if(isHairStyleId(v.hairStyle))result.hairStyle=v.hairStyle;
 if(isHairToneId(v.hairTone))result.hairTone=v.hairTone;
 if(['three-hole','two-hole','lowered','mouth','nose',
     'draped','face-wrap','head-wrap','raised'].includes(v.d2FaceMode??''))
  result.d2FaceMode=v.d2FaceMode;
 if(isD2FaceSolid(v.d2FaceSolid))result.d2FaceSolid=v.d2FaceSolid;
 if(isShemaghColor(v.shemaghColor))result.shemaghColor=v.shemaghColor;
 if(typeof v.headsetColor==='string'&&Object.hasOwn(HEADSET_COLORS,v.headsetColor))result.headsetColor=v.headsetColor;
 if(v.headsetMount==='rail'||v.headsetMount==='headband')result.headsetMount=v.headsetMount;
 if(isD2MaskSolid(v.d2MaskColor))result.d2MaskColor=v.d2MaskColor;
 if(v.styles&&typeof v.styles==='object'&&!Array.isArray(v.styles)){
  for(const slot of WARDROBE_SLOTS){
   const id=v.styles[slot];
   // Retired near-duplicates migrate to their closest approved silhouette.
   const upgraded=slot==='footwear'?canonicalFootwear(id):slot==='packStyle'?migratePackAppearance(id):slot==='beltStyle'?canonicalBeltStyle(id):
     id==='soft-paca'?'soft-slick':
    id==='belt-harness'?'field-webbing':
    slot==='facewear'&&['scarf','gas-mask'].includes(id??'')?
     migrateD2Facewear(id).style:
    slot==='eyewear'&&['clear-glasses','sunglasses','safety-glasses',
     'goggles-down','goggles-up'].includes(id??'')?
     migrateD2Eyewear(id).style:id;
    // D7: old police shell in saves becomes the current high-cut ballistic
    // helmet. This is visual-only; never change issued protection.
    const mapped=slot==='headwear'&&upgraded==='police-helmet'?
     'mich-2001':slot==='headwear'&&typeof upgraded==='string'?
     canonicalBallisticHelmet(upgraded):upgraded;
    if(typeof mapped==='string'&&wardrobeItem(slot,mapped))
     result.styles[slot]=mapped;
    else if(slot==='headwear'&&typeof mapped==='string'&&
      (v.helmetSetup||v.helmetField))
     // Unknown historical helmet metadata can only map to a CURRENT shell.
     // Never restore retired models or their unused modular geometry.
     result.styles.headwear='ach';
  }
 }
 if(typeof v.footwearColor==='string'&&FOOTWEAR_IDS.some(id=>footwearColorChoices(id).includes(v.footwearColor!)))result.footwearColor=v.footwearColor;
 // Additive version-1 config. Unknown/incorrect eyewear options are discarded.
 const d2Options=readD2AccessoryOptions(v.d2Accessories,
  result.styles.facewear??'face-none',result.styles.eyewear??'eyes-none');
 const oldEye=v.styles?.eyewear;
 if(oldEye&&['clear-glasses','sunglasses','safety-glasses'].includes(oldEye)&&
    !d2Options.eyeTint)
  d2Options.eyeTint=migrateD2Eyewear(oldEye).eyeTint;
 if(oldEye&&['goggles-up','goggles-down'].includes(oldEye)&&
    !d2Options.eyePosition)
  d2Options.eyePosition=migrateD2Eyewear(oldEye).eyePosition;
 if(Object.keys(d2Options).length)result.d2Accessories=d2Options;
 if(v.fabricCamo&&typeof v.fabricCamo==='object'&&!Array.isArray(v.fabricCamo)){
  for(const channel of FABRIC_CAMO_CHANNELS){
   const id=v.fabricCamo[channel];
   if(isHeadwearCamoId(id)){
    (result.fabricCamo??={})[channel]=id;
   }
  }
 }
 if(v.lastFabricCamo&&typeof v.lastFabricCamo==='object'&&!Array.isArray(v.lastFabricCamo)){
  for(const channel of FABRIC_CAMO_CHANNELS){
   const id=v.lastFabricCamo[channel];
   if(isHeadwearCamoId(id))
    (result.lastFabricCamo??={})[channel]=id;
  }
 }
 if(v.fabricCamoRoll&&typeof v.fabricCamoRoll==='object'&&!Array.isArray(v.fabricCamoRoll)){
  for(const channel of FABRIC_CAMO_CHANNELS){
   const roll=v.fabricCamoRoll[channel];
   if(Number.isInteger(roll)&&roll!>=0&&roll!<4096)
    (result.fabricCamoRoll??={})[channel]=roll;
  }
 }
 if(v.fabricSolids&&typeof v.fabricSolids==='object'&&!Array.isArray(v.fabricSolids)){
  for(const channel of FABRIC_CAMO_CHANNELS){
   const color=v.fabricSolids[channel];
   if(isGarmentSolidId(color)&&FABRIC_SOLID_CHOICES[channel].includes(color))
    (result.fabricSolids??={})[channel]=color;
  }
 }
 if(isGarmentSolidId(v.cuffSolid))result.cuffSolid=v.cuffSolid;
 if(isGarmentSolidId(v.knitSolid))result.knitSolid=v.knitSolid;
 if(isGarmentSolidId(v.pouchSolid))result.pouchSolid=v.pouchSolid;
 if(isGarmentSolidId(v.beltSolid))result.beltSolid=v.beltSolid;
 if(isGloveSolid(v.gloveSolid))result.gloveSolid=v.gloveSolid;
 if(isHeadwearSolidColorId(v.headwearColor))result.headwearColor=v.headwearColor;
 if(v.beretDrape==='left'||v.beretDrape==='right')result.beretDrape=v.beretDrape;
 if(isM56Details(v.m56Details))result.m56Details=v.m56Details;
 if(isM56Net(v.m56Net))result.m56Net=v.m56Net;
 if(isPoliceVisorPosition(v.policeVisorPosition))result.policeVisorPosition=v.policeVisorPosition;
 if(isPoliceVisorTint(v.policeVisorTint))result.policeVisorTint=v.policeVisorTint;
 if(isPoliceVisorFrame(v.policeVisorFrame))result.policeVisorFrame=v.policeVisorFrame;
 if(isAliceLc2Load(v.aliceLoad))result.aliceLoad=v.aliceLoad;
 if(isM1956Variant(v.m1956Variant))result.m1956Variant=v.m1956Variant;
 Object.assign(result,readHelmetCoverConfig(v));
 if(v.helmetSetup&&typeof v.helmetSetup==='object')
  result.helmetSetup=readHelmetSetup(v.helmetSetup);
 if(v.helmetField&&typeof v.helmetField==='object')
  result.helmetField=readHelmetField(v.helmetField);
 if(v.pasgtDetails&&typeof v.pasgtDetails==='object')
  result.pasgtDetails=readPasgtDetails(v.pasgtDetails,v.helmetSetup);
 if(isHeadwearCamoId(v.headwearCamo))result.headwearCamo=v.headwearCamo;
 if(Number.isInteger(v.headwearCamoRoll)&&v.headwearCamoRoll!>=0&&v.headwearCamoRoll!<4096)
  result.headwearCamoRoll=v.headwearCamoRoll;
 if(SLEEVE_STATES.includes(v.sleeveState as SleeveState))
  result.sleeveState=v.sleeveState as SleeveState;
 if(TROUSER_HEMS.includes(v.trouserHem as TrouserHem))
  result.trouserHem=v.trouserHem as TrouserHem;
 if(isGarmentColorway(v.topColorway))result.topColorway=v.topColorway;
 result.accessories=readWardrobeAccessories(v.accessories);
 const markings=readIdentityMarkings(v.markings);
 if(Object.keys(markings).length)result.markings=markings;
 if(v.mounts&&typeof v.mounts==='object'){
  const incoming=v.mounts;
  for(const kind of ['medical','utility'] as const){
   const id=incoming[kind];
   if(typeof id==='string'&&wardrobeMount(id)?.kind===kind)
    result.mounts[kind]=id;
  }
  result.mounts.magazineOrder=incoming.magazineOrder==='right-left'?
   'right-left':'left-right';
 }
 return result;
}
export const setWardrobeStyle=(wardrobe:WardrobeOptions,slot:WardrobeSlot,id:string)=>
 wardrobeItem(slot,id)?{...wardrobe,styles:{...wardrobe.styles,[slot]:id}}:wardrobe;
export function setWardrobeTopColorway(w:WardrobeOptions,top:string,id:string):WardrobeOptions{
 if(!topColorwayChoices(top).some(([key])=>key===id))return w;
 return {...w,topColorway:id,
  fabricSolids:{...w.fabricSolids,top:undefined},
  lastFabricCamo:{...w.lastFabricCamo,top:w.fabricCamo?.top??w.lastFabricCamo?.top},
  fabricCamo:{...w.fabricCamo,top:undefined}};
}
/** Set solid fabric and remove only that channel's active print. Do not
 * erase the prior material selection in any other channel. */
export function setWardrobeFabricSolid(wardrobe:WardrobeOptions,
 channel:FabricCamoChannel,id:GarmentSolidId,
 outfit?:CamoOutfit):WardrobeOptions{
 if(!solidChoicesFor(channel,outfit).includes(id))return wardrobe;
 if(outfit&&channel==='armor'&&!validArmorSolid(outfit.armorStyle,id))
  return wardrobe;
 if(outfit&&channel==='gear'&&outfit.rigStyle!=='no-rig'&&
  !validRigSolid(outfit.rigStyle,id))return wardrobe;
 return {...wardrobe,
  topColorway:channel==='top'&&(outfit?.top==='button-up-shirt'||outfit?.top==='gorka-jacket')?'standard':wardrobe.topColorway,
  fabricSolids:{...wardrobe.fabricSolids,[channel]:id},
  lastFabricCamo:{...wardrobe.lastFabricCamo,
   [channel]:wardrobe.fabricCamo?.[channel]??wardrobe.lastFabricCamo?.[channel]},
  fabricCamo:{...wardrobe.fabricCamo,[channel]:undefined}};
}
export function setWardrobeFabricCamo(wardrobe:WardrobeOptions,
 channel:FabricCamoChannel,id:HeadwearCamoId|null,
 outfit:CamoOutfit):WardrobeOptions{
 if(id===null){
  if(!wardrobe.fabricCamo?.[channel])return wardrobe;
  return {...wardrobe,fabricCamo:{...wardrobe.fabricCamo,[channel]:undefined}};
 }
 if(!isHeadwearCamoId(id)||!fabricCamoCompatible(id,channel,outfit))
  return wardrobe;
 return {...wardrobe,
  topColorway:channel==='top'&&(outfit.top==='button-up-shirt'||outfit.top==='gorka-jacket')?'standard':wardrobe.topColorway,
  lastFabricCamo:{...wardrobe.lastFabricCamo,[channel]:id},
  fabricCamo:{...wardrobe.fabricCamo,[channel]:id},
  fabricCamoRoll:{...wardrobe.fabricCamoRoll,
   [channel]:wardrobe.fabricCamo?.[channel]===id?
    nextHeadwearCamoRoll(wardrobe.fabricCamoRoll?.[channel]):0}};
}
export function rerollWardrobeFabricCamo(wardrobe:WardrobeOptions,
 channel:FabricCamoChannel,outfit:CamoOutfit):WardrobeOptions{
 const id=wardrobe.fabricCamo?.[channel];
 if(!id||!fabricCamoCompatible(id,channel,outfit))return wardrobe;
 return setWardrobeFabricCamo(wardrobe,channel,id,outfit);
}
export function matchWardrobeUniformCamo(wardrobe:WardrobeOptions,
 outfit:CamoOutfit,selected:HeadwearCamoId):WardrobeOptions{
 let next=wardrobe;
 for(const channel of ['top','trousers'] as const)
  if(fabricCamoCompatible(selected,channel,outfit)&&
   next.fabricCamo?.[channel]!==selected)
   next=setWardrobeFabricCamo(next,channel,selected,outfit);
 return next;
}

/** Keep combat truth authoritative: styles incompatible with a real equipped
 * item are replaced by a representative look, never by a magical item swap.
 */
export function resolvedWardrobe(wardrobe:WardrobeOptions|undefined,
 kit?:EquipmentLoadout):Record<WardrobeSlot,string>{
 const desired={...DEFAULTS,...(wardrobe?.styles??{})};
 const migrated=migratePackAppearance(desired.packStyle);
 if(typeof migrated==='string'&&wardrobeItem('packStyle',migrated))desired.packStyle=migrated;
 else desired.packStyle=DEFAULTS.packStyle;
 desired.footwear=canonicalFootwear(desired.footwear)??'combat-boots';
 if(!kit)return desired;
 // Cosmetic defaults follow the *actual* selected kit when a user hasn't
 // explicitly chosen a style. Choosing light boots must never show field
 // boots merely because an empty WardrobeOptions object exists.
 if(!wardrobe?.styles.top)
  desired.top='bdu-shirt';
 if(!wardrobe?.styles.trousers)
  desired.trousers='bdu-trousers';
 if(!wardrobe?.styles.footwear)
  desired.footwear=footwearForEquipment(kit.slots.feet);
 if(!wardrobe?.styles.gloves)
  desired.gloves=kit.slots.hands==='hands-none'?'gloves-none':'gloves-field';
 const slots=kit.slots;
 const choose=(slot:WardrobeSlot,allowed:readonly string[],fallback:string)=>{
  if(!allowed.includes(desired[slot]))desired[slot]=fallback;
 };
 // Headwear is an explicitly cosmetic Studio choice, independent of the
 // equipment loadout's helmet/cap protection. The real kit stays authoritative
 // for weight, inventory and injury; never silently swap it from a look edit.
 // When no style was chosen, the initial look still follows the real kit.
 if(!wardrobe?.styles.headwear){
  desired.headwear=slots.head==='head-helmet'?'ach':
   slots.head==='head-bump'?'bump-helmet':
   slots.head==='head-cap'?'patrol-cap':'bare';
 }
 // Existing saved preferences remain intact when a mask or shell prevents a fit.
 if(desired.facewear==='gas-mask'||isFullFaceMask(desired.facewear))desired.eyewear='eyes-none';
 if(headsetFitReason(desired.headset,desired.headwear,desired.facewear,wardrobe?.d2FaceMode))
  desired.headset='comms-none';
 choose('armorStyle',slots.armor==='armor-carrier'?
  ['plate-slick','plate-jpc','plate-standard','plate-heavy','plate-legacy']:
  slots.armor==='armor-soft'?
  ['soft-slick','soft-vest','soft-flak']:['armor-bare'],
  slots.armor==='armor-carrier'?'plate-standard':
  slots.armor==='armor-soft'?'soft-vest':'armor-bare');
 choose('rigStyle',slots.rig==='rig-full'?
  ['field-webbing','alice-lc2','m1956-lce','lbv','full-chest','split-front','sadf-webbing']:
  slots.rig==='rig-light'?['micro-rig','light-rig','chest-placard',
   'chicom-rig','bandolier']:
  ['no-rig'],slots.rig==='rig-full'?'field-webbing':
    slots.rig==='rig-light'?'light-rig':'no-rig');
 desired.beltStyle=beltStyleForEquipment(slots.belt,desired.beltStyle);
 choose('packStyle',[...packStylesForEquipment(slots.backpack)],packDefaultForEquipment(slots.backpack));
 if(desired.packStyle==='admin-pack'&&!['plate-jpc','plate-standard'].includes(desired.armorStyle))desired.packStyle=slots.backpack==='backpack-panel'?'no-pack':'day-pack';
 choose('trousers',['bdu-trousers','acu-trousers','gorka-trousers','jeans','civilian-cargo','cargo-shorts','track-pants'],
  'bdu-trousers');
 desired.footwear=footwearForEquipment(slots.feet,desired.footwear);
 // Gloves are a cosmetic layer: explicit on/off stays independent of
 // the combat kit's hands slot, with the loadout used only as default.
 return desired;
}
/** Physical issue is an explicit player equipment edit. Synchronize the
 * changed cosmetic layer in that transaction, without rewriting unrelated
 * styles or legacy appearance-only Studio edits. */
export function wardrobeAfterIssuedGearChange(wardrobe:WardrobeOptions|undefined,
 before:EquipmentLoadout,after:EquipmentLoadout):WardrobeOptions|undefined{
 let next=wardrobe;
 if(before.slots.head!==after.slots.head){
  const head=after.slots.head;
  const style=head==='head-helmet'?'ach':head==='head-bump'?'bump-helmet':head==='head-cap'?'patrol-cap':'bare';
  next=setWardrobeStyle(next??initialWardrobe(),'headwear',style);
 }
 if(before.slots.hands!==after.slots.hands)
  next=setWardrobeStyle(next??initialWardrobe(),'gloves',after.slots.hands==='hands-none'?'gloves-none':'gloves-field');
 return next;
}
export function wardrobeConflicts(w:WardrobeOptions,kit:EquipmentLoadout){
 const r=resolvedWardrobe(w,kit);
 return WARDROBE_SLOTS.filter(slot=>w.styles[slot]&&w.styles[slot]!==r[slot]);
}

/** Belt finish is cosmetic; invalid swatches never alter the outfit. */
export function setWardrobeBeltSolid(wardrobe:WardrobeOptions,style:string,id:GarmentSolidId|null):WardrobeOptions{
 if(id!==null&&!beltSolidChoices(style).includes(id))return wardrobe;
 return {...wardrobe,beltSolid:id??undefined};
}
