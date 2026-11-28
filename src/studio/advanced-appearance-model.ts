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
   override('cuffSolid','Cuff fabric override',solidChoicesFor('top').filter(id=>id!=='off-white'),auto);
  }
  if(top==='combat-shirt'){
   const auto=resolvedCombatKnitSolid({print:w.fabricCamo?.top,solid:w.fabricSolids?.top,fallback:'khaki'});
   override('knitSolid','Combat shirt knit override',solidChoicesFor('top'),auto);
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
