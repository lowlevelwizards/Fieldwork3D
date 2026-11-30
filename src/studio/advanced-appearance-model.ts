/** Remaining original Studio material overrides and period rig options.
 * No physical inventory or new art definitions. */
import type {EquipmentLoadout,LoadoutSlot} from '../equipment-loadouts.ts';
import {resolvedWardrobe,type WardrobeOptions} from '../operator-wardrobe-data.ts';
import {GARMENT_SOLID_COLORS,solidChoicesFor,resolvedCuffSolid,resolvedCombatKnitSolid,type GarmentSolidId} from '../operator-garment-color-policy.ts';
import {RIG_VISUAL_TEXTILES,rigColorAssembly} from '../operator-rig-authenticity-policy.ts';
import {topColorwayChoices,resolvedTopColorway,garmentColorValues,isButtonUpFlannel} from '../operator-upper-colorways.ts';
import {M1956_VARIANTS} from '../operator-m1956-policy.ts';
import {ALICE_LC2_LOADS} from '../operator-alice-lc2-policy.ts';
import {identityMarkingChoices,setIdentityMarking,type MarkingSlot} from '../operator-identity-markings.ts';
import {pairedUniformFor} from '../operator-uniform-pairing.ts';
import {coordinateOutfit,suggestOutfitEquipmentSolids} from '../operator-material-coordination.ts';
import {headwearCamoChoices} from '../operator-headwear-camo.ts';
import {isH1ModernHelmet,readHelmetSetup} from '../operator-helmet-setup-policy.ts';
import type {AppearanceChoice,AppearanceGroup} from './appearance-model.ts';

const title=(id:string)=>id.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
export function studioAdvancedAppearanceGroups(kit:EquipmentLoadout,w:WardrobeOptions,slot:LoadoutSlot):AppearanceGroup[]{
 const looks=resolvedWardrobe(w,kit),groups:AppearanceGroup[]=[];
 const add=(id:string,label:string,tab:AppearanceGroup['tab'],choices:AppearanceChoice[])=>{
  if(choices.length)groups.push({id,label,tab,choices});
 };
 const override=(key:'cuffSolid'|'knitSolid'|'pouchSolid'|'strapSolid',label:string,values:readonly GarmentSolidId[],auto?:GarmentSolidId)=>{
  add(key,label,'materials',[
   {id:'auto',label:auto?'Auto · '+GARMENT_SOLID_COLORS[auto].label:'Auto · match rig',selected:!w[key],hex:auto?GARMENT_SOLID_COLORS[auto].hex:undefined,
    change:now=>({...now,[key]:undefined})},
   ...values.map(id=>({id,label:GARMENT_SOLID_COLORS[id].label,hex:GARMENT_SOLID_COLORS[id].hex,selected:w[key]===id,
    change:(now:WardrobeOptions)=>({...now,[key]:id})}))
  ]);
 };
 if(slot==='top'&&kit.slots.top!=='top-none'){
  const top=looks.top;
  if(top==='button-up-shirt'||top==='gorka-jacket'){
   add('top-colorway',top==='button-up-shirt'?'Flannel / plaid':'Mountain two-tone','materials',topColorwayChoices(top).map(([id,label])=>({
    id,label,selected:resolvedTopColorway(top,w.topColorway)===id,
    hex:top==='gorka-jacket'?garmentColorValues(top,id).gorkaBase:undefined,
    change:now=>({...now,topColorway:id,
     ...(top==='button-up-shirt'&&isButtonUpFlannel(id)?{fabricCamo:{...now.fabricCamo,top:undefined},fabricSolids:{...now.fabricSolids,top:undefined}}:{})})
   })));
  }
  if(['bdu-shirt','acu-shirt','combat-shirt','smock-jacket','gorka-jacket','button-up-shirt'].includes(top)){
   const auto=resolvedCuffSolid({print:w.fabricCamo?.top,solid:w.fabricSolids?.top,fallback:'olive-drab'});
   override('cuffSolid','Cuff fabric override',solidChoicesFor('top',looks).filter(id=>id!=='off-white'),auto);
  }
  if(top==='combat-shirt'){
   const auto=resolvedCombatKnitSolid({print:w.fabricCamo?.top,solid:w.fabricSolids?.top,fallback:'khaki'});
   override('knitSolid','Combat shirt knit override',solidChoicesFor('top',looks),auto);
  }
 }
 if(slot==='rig'&&looks.rigStyle!=='no-rig'){
  const rig=looks.rigStyle,assembly=rigColorAssembly(rig),solids=RIG_VISUAL_TEXTILES[rig]?.solids??solidChoicesFor('gear');
  if(assembly.detachablePouches)override('pouchSolid','Pouch fabric override',solids);
  if(assembly.replaceableHarness)override('strapSolid','Harness / webbing override',solids);
  if(rig==='m1956-lce')add('m1956-load','M1956 canvas field load','details',M1956_VARIANTS.map(id=>({
   id,label:title(id),selected:(w.m1956Variant??'late')===id,change:now=>({...now,m1956Variant:id})
  })));
  if(rig==='alice-lc2')add('alice-load','ALICE field load','details',ALICE_LC2_LOADS.map(id=>({
   id,label:title(id),selected:(w.aliceLoad??'standard')===id,change:now=>({...now,aliceLoad:id})
  })));
 }
 if(slot==='top'||slot==='legs'){
  const pair=pairedUniformFor(slot==='top'?'top':'trousers',w,kit);
  if(pair)add('uniform-set','Match uniform cut','details',[{
   id:pair.id,label:'Match '+title(pair.id),selected:looks[pair.slot]===pair.id,
   note:'Matches the garment cut; fabric preferences are retained.',
   // Actual matching can require a physical gear change. Only the roster
   // transaction owner may execute this action.
   change:now=>now
  }]);
 }
 if(slot==='top'&&kit.slots.top!=='top-none'){
  const suggestions=suggestOutfitEquipmentSolids(w,looks,'coordinated');
  if(suggestions.length){
   const note=suggestions.map(x=>x.channel+': '+GARMENT_SOLID_COLORS[x.color].label).join(' · ');
   add('outfit-coordination','Coordinate equipment colors','materials',[
    {id:'fill',label:'Fill unset colors',selected:false,note,change:now=>coordinateOutfit(now,looks,{profile:'coordinated',scope:'unset'})},
    {id:'replace',label:'Apply coordinated palette',selected:false,note:'Replaces manual equipment fabric choices · '+note,change:now=>coordinateOutfit(now,looks,{profile:'coordinated',scope:'replace'})},
    {id:'authentic',label:'Reference-guided finishes',selected:false,note:'Replaces manual equipment fabric choices',change:now=>coordinateOutfit(now,looks,{profile:'authentic',scope:'replace'})}
   ]);
  }
  const print=w.fabricCamo?.top;
  if(print&&headwearCamoChoices(looks.headwear).includes(print)){
   add('outfit-headwear','Match uniform to headwear','materials',[{
    id:'match-cover',label:'Match headwear print',selected:w.headwearCamo===print&&
     (!isH1ModernHelmet(looks.headwear)||readHelmetSetup(w.helmetSetup).cover==='fitted'),
    camo:print,note:'Changes headwear fabric only; shell color and other gear remain unchanged.',
    change:now=>({...now,headwearCamo:print,headwearCamoRoll:now.headwearCamo===print?now.headwearCamoRoll:0,
     helmetSetup:isH1ModernHelmet(looks.headwear)?readHelmetSetup({...now.helmetSetup,cover:'fitted'}):now.helmetSetup})
   }]);
  }
 }
 const markings:readonly (readonly [MarkingSlot,string])[]=slot==='top'?
  [['leftShoulder','Left shoulder patch'],['rightShoulder','Right shoulder patch'],['armband','Field armband']]:
  slot==='armor'?[['chest','Chest label']]:[];
 for(const [key,label] of markings)add('marking:'+key,label,'details',[
  {id:'none',label:'None',selected:!w.markings?.[key],change:now=>({...now,markings:setIdentityMarking(now.markings??{},key,null)})},
  ...identityMarkingChoices(key).map(item=>({
   id:item.id,label:item.label,selected:w.markings?.[key]===item.id,
   note:key==='chest'?'Visible only on supported external armor':undefined,
   change:(now:WardrobeOptions)=>({...now,markings:setIdentityMarking(now.markings??{},key,item.id)})
  }))
 ]);
 return groups;
}
