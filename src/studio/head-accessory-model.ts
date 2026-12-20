import {HEADSET_COLORS,headsetColors,headsetRailAvailable} from '../operator-headset-catalog.ts';
/** SU6.1c: original head accessory and identity choices, with saved/effective separation. */
import type {EquipmentLoadout} from '../equipment-loadouts.ts';
import {resolvedWardrobe,wardrobeItemsForSlot,setWardrobeStyle,type WardrobeOptions} from '../operator-wardrobe-data.ts';
import {SKIN_TONE_IDS,SKIN_TONES,HAIR_STYLE_IDS,HAIR_STYLES,HAIR_TONE_IDS,HAIR_TONES,seededSkinTone,seededHairStyle,seededHairTone} from '../operator-identity-palette.ts';
import {D2_FACEWEAR,D2_EYEWEAR,D2_FACE_SOLIDS,D2_FACE_SOLID_COLORS,D2_MASK_SOLIDS,D2_MASK_COLORS,
 D2_FRAME_SOLIDS,D2_FRAME_COLORS,D2_LENS_TINTS,D2_LENS_MATERIALS,D2_GOGGLE_POSITIONS,
 resolveD2HeadAssembly,effectiveD2FabricMode,type D2AccessoryOptions} from '../operator-head-accessory-catalog.ts';
import {SHEMAGH_PALETTE,resolvedShemaghColor,shemaghPickerColors} from '../operator-shemagh-palette.ts';
import type {AppearanceChoice,AppearanceGroup} from './appearance-model.ts';

const shemaghPositionNames:Record<string,string>={'draped':'Neck wrap','face-wrap':'Lower face wrap','head-wrap':'Full head wrap'};
const title=(value:string)=>value.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
export function studioHeadAccessoryGroups(kit:EquipmentLoadout,w:WardrobeOptions,seed:number):AppearanceGroup[]{
 const outfit=resolvedWardrobe(w,kit),face=outfit.facewear;
 const eye=w.styles.eyewear??outfit.eyewear,comms=w.styles.headset??outfit.headset;
 const groups:AppearanceGroup[]=[];
 const add=(id:string,label:string,choices:AppearanceChoice[],tab:AppearanceGroup['tab']='details')=>{
  if(choices.length)groups.push({id,label,tab,choices});
 };
 const patch=(now:WardrobeOptions,changes:Partial<D2AccessoryOptions>)=>({...now,d2Accessories:{...now.d2Accessories,...changes}});
 const assembly=(eyeId:string,commsId:string)=>resolveD2HeadAssembly({
  facewear:face,headwear:outfit.headwear,eyewear:eyeId,headset:commsId,options:w.d2Accessories,fabricMode:w.d2FaceMode
 });
 for(const slot of ['facewear','eyewear','headset'] as const){
  const selected=slot==='facewear'?face:slot==='eyewear'?eye:comms;
  add(slot,slot==='facewear'?'Facewear':slot==='eyewear'?'Eyewear':'Headset',wardrobeItemsForSlot(slot).map(item=>{
   const proposed=setWardrobeStyle(w,slot,item.id);
   const fit=assembly(slot==='eyewear'?item.id:eye,slot==='headset'?item.id:comms);
   const reason=slot==='eyewear'&&item.id!=='eyes-none'?fit.eyewearHiddenReason:
    slot==='headset'&&item.id!=='comms-none'?fit.headsetHiddenReason??(resolvedWardrobe(proposed,kit).headset!==item.id?'Does not fit this outfit':undefined):undefined;
   return {id:item.id,label:item.name,thumbnail:{slot,id:item.id},selected:selected===item.id,disabled:!!reason&&selected!==item.id,
    note:reason?(selected===item.id?'Saved · ':'')+reason:undefined,change:now=>setWardrobeStyle(now,slot,item.id)};
  }),'items');
 }
 if(comms==='active-comms'||comms==='passive-defenders'){
  const colors=headsetColors(comms);
  const color=w.headsetColor&&colors.includes(w.headsetColor)?w.headsetColor:'black';
  add('headset-color','Headset shell',colors.map(id=>({id,...HEADSET_COLORS[id],selected:color===id,
   change:now=>({...now,headsetColor:id})})),'materials');
 }
 if(comms==='active-comms'){
  const canRail=headsetRailAvailable(outfit.headwear,w.helmetField);
  add('headset-mount','Headset mount',(['headband','rail'] as const).map(id=>({
   id,label:id==='rail'?'Helmet rail':'Headband',selected:(w.headsetMount??'headband')===id,
   disabled:id==='rail'&&!canRail,note:id==='rail'&&!canRail?'Requires side rails on a compatible helmet':undefined,
   change:now=>({...now,headsetMount:id})
  })));
 }
 const descriptor=D2_FACEWEAR.find(x=>x.id===face);
 if(descriptor?.kind==='fabric'){
  const modes=descriptor.modes;
  if(modes.length>1)add('face-wear','Wearing position',modes.filter(id=>id!=='standard').map(id=>({
   id,label:face==='shemagh'?shemaghPositionNames[id]??title(id):title(id),selected:(modes.some(v=>v===w.d2FaceMode)?w.d2FaceMode:modes[0])===id,
   note:effectiveD2FabricMode(face,id,outfit.headwear)!==id?'Uses face wrap with this headgear':undefined,
   change:now=>({...now,d2FaceMode:id as WardrobeOptions['d2FaceMode']})
  })));
  if(face==='shemagh'){
   const current=resolvedShemaghColor(w.shemaghColor,w.d2FaceSolid);
   add('face-fabric','Shemagh weave',shemaghPickerColors(current).map(id=>({
    id,label:SHEMAGH_PALETTE[id].label,shemaghColor:id,selected:current===id,
    change:now=>({...now,shemaghColor:id})
   })),'materials');
  }else add('face-fabric','Facewear fabric',D2_FACE_SOLIDS.map(id=>({id,label:D2_FACE_SOLID_COLORS[id].label,
   hex:D2_FACE_SOLID_COLORS[id].hex,selected:w.d2FaceSolid===id,change:now=>({...now,d2FaceSolid:id})})),'materials');
 }else if(descriptor){
  if(descriptor.modes.length>1)add('mask-construction','Mask construction',descriptor.modes.map(id=>({
   id,label:title(id),selected:(w.d2Accessories?.faceMode??descriptor.modes[0])===id,change:now=>patch(now,{faceMode:id})
  })));
  add('mask-body','Mask body',D2_MASK_SOLIDS.map(id=>({id,label:D2_MASK_COLORS[id].label,hex:D2_MASK_COLORS[id].hex,
   selected:(w.d2MaskColor??'black')===id,change:now=>({...now,d2MaskColor:id})})),'materials');
 }
 const eyes=D2_EYEWEAR.find(x=>x.id===eye),fit=assembly(eye,comms);
 if(eyes&&!fit.eyewearHiddenReason){
  if(eyes.kind==='goggles')add('goggle-position','Goggle position',D2_GOGGLE_POSITIONS.map(id=>({
   id,label:title(id),selected:(w.d2Accessories?.eyePosition??'eyes')===id,
   note:id==='raised'&&resolveD2HeadAssembly({facewear:face,headwear:outfit.headwear,eyewear:eye,headset:comms,options:{eyePosition:id}}).eyewearPlacement==='eyes'?'Brim blocks raised placement':undefined,
   change:now=>patch(now,{eyePosition:id})
  })));
  if(eyes.modes.length>1)add('frame-shape','Frame shape',eyes.modes.map(id=>({
   id,label:title(id),selected:(w.d2Accessories?.eyeMode??eyes.modes[0])===id,change:now=>patch(now,{eyeMode:id})
  })));
  add('eye-frame','Frame color',D2_FRAME_SOLIDS.map(id=>({id,label:D2_FRAME_COLORS[id].label,hex:D2_FRAME_COLORS[id].hex,
   selected:(w.d2Accessories?.eyeFrame??'black')===id,change:now=>patch(now,{eyeFrame:id})})),'materials');
  add('eye-tint','Lens tint',D2_LENS_TINTS.map(id=>({id,label:D2_LENS_MATERIALS[id].label,hex:D2_LENS_MATERIALS[id].hex,
   selected:(w.d2Accessories?.eyeTint??'clear')===id,change:now=>patch(now,{eyeTint:id})})),'materials');
 }
 // Seeded identity stays deterministic when no explicit choice is stored.
 add('identity-skin','Skin tone',SKIN_TONE_IDS.map(id=>({id,label:SKIN_TONES[id].label,hex:SKIN_TONES[id].hex,
  selected:(w.skinTone??seededSkinTone(seed))===id,change:now=>({...now,skinTone:id})})));
 add('identity-hair','Haircut',HAIR_STYLE_IDS.map(id=>({id,label:HAIR_STYLES[id].label,
  selected:(w.hairStyle??seededHairStyle(seed))===id,change:now=>({...now,hairStyle:id})})));
 add('identity-hair-tone','Hair color',HAIR_TONE_IDS.map(id=>({id,label:HAIR_TONES[id].label,hex:HAIR_TONES[id].hex,
  selected:(w.hairTone??seededHairTone(seed))===id,change:now=>({...now,hairTone:id})})));
 return groups;
}
