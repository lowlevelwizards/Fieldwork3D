/** SU6.1: contextual choices backed by the original Studio wardrobe policies. */
import type {EquipmentLoadout,LoadoutSlot} from '../equipment-loadouts.ts';
import {resolvedWardrobe,setWardrobeFabricSolid,setWardrobeFabricCamo,rerollWardrobeFabricCamo,
 setWardrobeBeltSolid,sleeveStateOptions,trouserHemOptions,wardrobeItemsForSlot,setWardrobeStyle,type WardrobeOptions} from '../operator-wardrobe-data.ts';
import {fabricCamoChoices,type FabricCamoChannel} from '../operator-fabric-camo-policy.ts';
import {GARMENT_SOLID_COLORS,solidChoicesFor,resolveClothingMaterial,GLOVE_SOLIDS} from '../operator-garment-color-policy.ts';
import {ARMOR_VISUAL_TEXTILES,RIG_VISUAL_TEXTILES} from '../operator-rig-authenticity-policy.ts';
import {HEADWEAR_CAMO_RECIPES,type HeadwearCamoId} from '../operator-headwear-camo.ts';
import {canonicalFootwear,FOOTWEAR,footwearColor,resolveFootwearHem} from '../operator-footwear-catalog.ts';
import {beltSolidChoices} from '../operator-belt-profile.ts';
import {studioHeadwearGroups} from './headwear-model.ts';
import {studioHeadAccessoryGroups} from './head-accessory-model.ts';
import {studioAdvancedAppearanceGroups} from './advanced-appearance-model.ts';

import type {ShemaghColor} from '../operator-shemagh-palette.ts';
export type AppearanceTab='items'|'materials'|'details';
export type AppearanceChoice=Readonly<{
 id:string;label:string;selected:boolean;hex?:number;camo?:HeadwearCamoId;shemaghColor?:ShemaghColor;
 disabled?:boolean;note?:string;toggle?:boolean;
 thumbnail?:Readonly<{slot:'facewear'|'eyewear'|'headset'|'knees'|'wrist';id:string}>;
 change:(wardrobe:WardrobeOptions)=>WardrobeOptions;
}>;
export type AppearanceGroup=Readonly<{id:string;label:string;tab:AppearanceTab;choices:readonly AppearanceChoice[];camoBrowser?:Readonly<{key:string;reference?:HeadwearCamoId|null}>}>;
const CHANNELS:Partial<Record<LoadoutSlot,FabricCamoChannel>>={top:'top',legs:'trousers',armor:'armor',rig:'gear',backpack:'pack'};
const label=(id:string)=>id.replaceAll('-',' ').replace(/^./,s=>s.toUpperCase());
export function studioAppearanceGroups(kit:EquipmentLoadout,w:WardrobeOptions,slot:LoadoutSlot,appearanceSeed=0):AppearanceGroup[]{
 if(slot==='head')return [...studioHeadwearGroups(kit,w),...studioHeadAccessoryGroups(kit,w,appearanceSeed)];
 const outfit=resolvedWardrobe(w,kit);
 const groups:AppearanceGroup[]=[];
 const accessory=slot==='legs'?'knees':slot==='hands'?'wrist':null;
 if(accessory)groups.push({id:accessory,label:accessory==='knees'?'Knee pads':'Wrist accessories',tab:'items',choices:
  wardrobeItemsForSlot(accessory).map(item=>({
   id:item.id,label:item.name,selected:outfit[accessory]===item.id,
   thumbnail:{slot:accessory,id:item.id},
   change:now=>setWardrobeStyle(now,accessory,item.id)
  }))});
 const channel=CHANNELS[slot];
 if(channel&&!(channel==='armor'&&outfit.armorStyle==='armor-bare')&&
    !(channel==='gear'&&outfit.rigStyle==='no-rig')&&!(channel==='pack'&&outfit.packStyle==='no-pack')&&
    !(channel==='top'&&kit.slots.top==='top-none')&&!(channel==='trousers'&&kit.slots.legs==='legs-none')){
  const solids=channel==='armor'?ARMOR_VISUAL_TEXTILES[outfit.armorStyle]?.solids??[]:
   channel==='gear'?RIG_VISUAL_TEXTILES[outfit.rigStyle]?.solids??[]:solidChoicesFor(channel,outfit);
  const prints=fabricCamoChoices(channel,outfit);
  const textile=channel==='top'||channel==='trousers'?resolveClothingMaterial(channel,outfit,w):null;
  const raw=w.fabricCamo?.[channel];
  const pattern=textile?textile.print:raw&&prints.includes(raw)?raw:null;
  const solid=w.fabricSolids?.[channel];
  const manual=solid&&solids.includes(solid)?solid:null;
  const choices:AppearanceChoice[]=textile&&channel==='top'?[]:
   !textile||outfit.trousers==='gorka-trousers'?[{
   id:'auto',label:textile?'Original · Khaki / brown':'Automatic / original',
   selected:textile?textile.specialty:!pattern&&!manual,
   change:now=>({...now,fabricCamo:{...now.fabricCamo,[channel]:undefined},fabricSolids:{...now.fabricSolids,[channel]:undefined}})
  }]:[];
  for(const id of solids)choices.push({id:'solid:'+id,label:GARMENT_SOLID_COLORS[id].label,hex:GARMENT_SOLID_COLORS[id].hex,
   selected:textile?!pattern&&!textile.specialty&&textile.solid===id:!pattern&&manual===id,change:now=>setWardrobeFabricSolid(now,channel,id,outfit)});
  for(const id of prints)choices.push({id:'camo:'+id,label:HEADWEAR_CAMO_RECIPES[id].label,camo:id,
   selected:pattern===id,change:now=>setWardrobeFabricCamo(now,channel,id,outfit)});
  if(pattern)choices.push({id:'reroll',label:'Reroll fabric cut',selected:false,change:now=>rerollWardrobeFabricCamo(now,channel,outfit)});
  if(channel==='top'||channel==='trousers'){
   const other=channel==='top'?'trousers':'top', source=resolveClothingMaterial(other,outfit,w);
   const p=source.print,s=source.specialty?null:source.solid;
   if(p&&prints.includes(p)&&pattern!==p)
    choices.push({id:'match',label:'Match '+other,selected:false,camo:p,change:now=>setWardrobeFabricCamo(now,channel,p,outfit)});
   else if(!p&&s&&solids.includes(s)&&(pattern||textile?.specialty||textile?.solid!==s))
    choices.push({id:'match',label:'Match '+other,selected:false,hex:GARMENT_SOLID_COLORS[s].hex,change:now=>setWardrobeFabricSolid(now,channel,s,outfit)});
  }
  if(solids.length||prints.length)groups.push({id:'fabric',label:'Fabric material',tab:'materials',choices,camoBrowser:prints.length?{key:'studio:'+channel,reference:resolveClothingMaterial('top',outfit,w).print}:undefined});
 }
 if(slot==='belt'){
  const values=beltSolidChoices(outfit.beltStyle);
  if(values.length)groups.push({id:'belt',label:'Belt finish',tab:'materials',choices:[
   {id:'auto',label:'Match gear',selected:!w.beltSolid||!values.includes(w.beltSolid),change:now=>setWardrobeBeltSolid(now,outfit.beltStyle,null)},
   ...values.map(id=>({id,label:GARMENT_SOLID_COLORS[id].label,hex:GARMENT_SOLID_COLORS[id].hex,selected:w.beltSolid===id,
    change:(now:WardrobeOptions)=>setWardrobeBeltSolid(now,outfit.beltStyle,id)}))
  ]});
 }
 if(slot==='hands'&&outfit.gloves!=='gloves-none')groups.push({id:'glove',label:'Glove finish',tab:'materials',choices:[
  {id:'auto',label:'Original',selected:!w.gloveSolid,change:now=>({...now,gloveSolid:undefined})},
  ...GLOVE_SOLIDS.map(id=>({id,label:GARMENT_SOLID_COLORS[id].label,hex:GARMENT_SOLID_COLORS[id].hex,selected:w.gloveSolid===id,
   change:(now:WardrobeOptions)=>({...now,gloveSolid:id})}))
 ]});
 if(slot==='feet'){
  const id=canonicalFootwear(outfit.footwear);
  if(id&&id!=='bare-feet'){
   const profile=FOOTWEAR[id],current=footwearColor(id,w.footwearColor);
   groups.push({id:'footwear',label:'Footwear color',tab:'materials',choices:Object.entries(profile.colors).map(([color,hex])=>({
    id:color,label:label(color),hex,selected:current===color,change:now=>({...now,footwearColor:color})}))});
  }
 }
 if(slot==='top'&&kit.slots.top!=='top-none'){
  const values=sleeveStateOptions(outfit.top);
  if(values.length>1)groups.push({id:'sleeves',label:'Sleeve finish',tab:'details',choices:values.map(id=>({
   id,label:label(id),selected:values.some(v=>v===w.sleeveState)?w.sleeveState===id:id==='unrolled',change:now=>({...now,sleeveState:id})}))});
 }
 if(slot==='legs'&&kit.slots.legs!=='legs-none'){
  const values=trouserHemOptions(outfit.trousers,outfit.footwear);
  if(values.length>1)groups.push({id:'hem',label:'Trouser hem',tab:'details',choices:values.map(id=>({
   id,label:label(id),selected:resolveFootwearHem(outfit.trousers,outfit.footwear,w.trouserHem)===id,
   note:id==='unbloused'&&!values.includes('bloused')&&w.trouserHem==='bloused'?'Bloused preference retained; select boots to restore.':undefined,
   change:now=>({...now,trouserHem:id})}))});
 }
 return [...groups,...studioAdvancedAppearanceGroups(kit,w,slot)];
}
/** Rebuild choices from the CURRENT authorized snapshot. Unknown/stale choices are inert. */
export function editStudioAppearance(kit:EquipmentLoadout,w:WardrobeOptions,slot:LoadoutSlot,groupId:string,choiceId:string,appearanceSeed=0):WardrobeOptions{
 const choice=studioAppearanceGroups(kit,w,slot,appearanceSeed).find(g=>g.id===groupId)?.choices.find(c=>c.id===choiceId);
 return !choice||choice.disabled||(choice.selected&&!choice.toggle)?w:choice.change(w);
}

/** Project through the same staged mutation used by selection; no dead
 * swatches, empty material groups or incompatible accessory thumbnails. */
export function projectStudioAppearance(groups:readonly AppearanceGroup[],allowed:(group:string,choice:string)=>boolean):AppearanceGroup[]{
 return groups.flatMap(group=>{
  const choices=group.choices.filter(c=>c.selected&&!c.toggle||!c.disabled&&allowed(group.id,c.id));
  if(!choices.some(c=>!c.selected||c.toggle))return [];
  return [{...group,choices,camoBrowser:choices.some(c=>c.camo)?group.camoBrowser:undefined}];
 });
}
