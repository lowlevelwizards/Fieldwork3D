/** SU6.1b: helmet controls use the same requested/effective policies as legacy Studio. */
import type {EquipmentLoadout} from '../equipment-loadouts.ts';
import {wardrobeItemsForSlot,resolvedWardrobe,type WardrobeOptions} from '../operator-wardrobe-data.ts';
import {equipmentSlotForAppearance} from '../operator-wardrobe-unified.ts';
import {ballisticHelmetCut,BALLISTIC_HELMET_CUTS,BALLISTIC_CUT_SHELL} from '../operator-ballistic-helmet-cut.ts';
import {isH1ModernHelmet,readHelmetSetup} from '../operator-helmet-setup-policy.ts';
import {resolveEffectiveHelmetAppearance} from '../operator-helmet-effective-appearance.ts';
import {editHelmetFieldPreferences,editPasgtFieldDress} from '../operator-helmet-appearance-edit.ts';
import {helmetFieldControlState} from '../operator-helmet-control-state.ts';
import {helmetPrerequisiteAction} from '../operator-helmet-prerequisite-actions.ts';
import {readHelmetField,HELMET_FIELD_COLORS,HELMET_FIELD_CONCEALMENT,HELMET_FIELD_GOGGLES,HELMET_FIELD_TILTS,HELMET_FIELD_SIDES,type HelmetFieldOptions} from '../operator-helmet-field-policy.ts';
import {readPasgtDetails,pasgtConcealmentRequiresSlits} from '../operator-pasgt-cover-policy.ts';
import {headwearColorChoices,resolvedHeadwearSolid,HEADWEAR_SOLID_COLORS} from '../operator-headwear-colors.ts';
import {headwearCamoChoices,HEADWEAR_CAMO_RECIPES,nextHeadwearCamoRoll} from '../operator-headwear-camo.ts';
import {M56_DETAILS,M56_NETS} from '../operator-ddr-m56-policy.ts';
import {HELMET_COVER_STYLES,HELMET_BANDS,HELMET_NET_STYLES,HELMET_SCRIM_STYLES,helmetCoverChoices,resolvedM1FieldDress} from '../operator-helmet-cover-policy.ts';
import type {AppearanceChoice,AppearanceGroup} from './appearance-model.ts';

const label=(id:string)=>id.replaceAll('-',' ').replace(/^./,s=>s.toUpperCase());
export function studioHeadwearGroups(kit:EquipmentLoadout,w:WardrobeOptions):AppearanceGroup[]{
 const outfit=resolvedWardrobe(w,kit),shell=outfit.headwear,modern=isH1ModernHelmet(shell),cut=ballisticHelmetCut(shell);
 const groups:AppearanceGroup[]=[];
 const add=(id:string,name:string,choices:AppearanceChoice[],tab:AppearanceGroup['tab']='details')=>{
  if(choices.length)groups.push({id,label:name,tab,choices});
 };
 const options=<T extends string>(id:string,name:string,values:readonly T[],current:T,change:(now:WardrobeOptions,value:T)=>WardrobeOptions)=>{
  add(id,name,values.map(value=>({id:value,label:label(value),selected:current===value,change:now=>change(now,value)})));
 };
 // Physical gear is changed only by Items. Details may choose a representative
 // model within the equipped class, not grant protection or inventory.
 const models=wardrobeItemsForSlot('headwear').filter(item=>
  (!ballisticHelmetCut(item.id)||item.id==='ach')&&equipmentSlotForAppearance('headwear',item.id)?.id===kit.slots.head);
 if(models.length>1)add('head-model','Headwear model',models.map(item=>({
  id:item.id,label:item.name,selected:cut?item.id==='ach':shell===item.id,
  change:now=>({...now,styles:{...now.styles,headwear:item.id}})
 })));
 if(cut)options('helmet-cut','Ballistic helmet cut',BALLISTIC_HELMET_CUTS,cut,(now,value)=>({...now,styles:{...now.styles,headwear:BALLISTIC_CUT_SHELL[value]}}));
 const effective=resolveEffectiveHelmetAppearance({shell,helmetSetup:w.helmetSetup,helmetField:w.helmetField,pasgtDetails:w.pasgtDetails,headwearCamo:w.headwearCamo,headset:outfit.headset,eyewear:outfit.eyewear,facewear:outfit.facewear});
 const colors=headwearColorChoices(shell),prints=headwearCamoChoices(shell);
 add('head-solid',modern?'Shell color':'Headwear finish',colors.map(id=>({
  id,label:HEADWEAR_SOLID_COLORS[id].label,hex:HEADWEAR_SOLID_COLORS[id].hex,
  selected:resolvedHeadwearSolid(shell,w.headwearColor)===id&&(modern||!w.headwearCamo),
  change:now=>({...now,headwearColor:id,headwearCamo:modern?now.headwearCamo:undefined})
 })),'materials');
 if(modern)options('helmet-cover','Fabric cover',['none','fitted'] as const,effective.setup.cover,(now,value)=>({...now,helmetSetup:readHelmetSetup({cover:value})}));
 if(prints.length&&(!modern||effective.cover)){
  const current=w.headwearCamo&&prints.includes(w.headwearCamo)?w.headwearCamo:null;
  const choices:AppearanceChoice[]=[{id:'plain',label:'Plain fabric',selected:!current,change:now=>({...now,headwearCamo:undefined})},
   ...prints.map(id=>({id,label:HEADWEAR_CAMO_RECIPES[id].label,camo:id,selected:current===id,change:(now:WardrobeOptions)=>({...now,headwearCamo:id,headwearCamoRoll:0})}))];
  if(current)choices.push({id:'reroll',label:'Reroll fabric cut',selected:false,change:now=>({...now,headwearCamoRoll:nextHeadwearCamoRoll(now.headwearCamoRoll)})});
  add('head-print',modern?'Cover camouflage':'Headwear camouflage',choices,'materials');
 }
 if(shell==='beret')options('beret-drape','Beret drape',['left','right'] as const,w.beretDrape??'right',(now,value)=>({...now,beretDrape:value}));
 if(shell==='soviet-steel')options('ssh40-strap','Chinstrap',['fastened','unfastened'] as const,w.ssh40Chinstrap??'fastened',(now,value)=>({...now,ssh40Chinstrap:value}));
 if(shell==='ddr-m56'){
  options('m56-shell','Shell details',M56_DETAILS,w.m56Details??'late-smooth',(now,value)=>({...now,m56Details:value}));
  options('m56-net','Helmet net',M56_NETS,w.m56Net??'none',(now,value)=>({...now,m56Net:value}));
 }
 if(shell==='m1-steel'){
  options('m1-strap','Chinstrap',['fastened','unfastened'] as const,w.m1Chinstrap??'fastened',(now,value)=>({...now,m1Chinstrap:value}));
  options('m1-cover','Steel helmet cover',HELMET_COVER_STYLES,w.helmetCover??'none',(now,value)=>({...now,helmetCover:value}));
  if(w.helmetCover&&w.helmetCover!=='none'){
   const values=helmetCoverChoices(shell);
   add('m1-cover-print','Cover camouflage',[
    {id:'plain',label:'Plain fabric',selected:!w.helmetCoverCamo||!values.includes(w.helmetCoverCamo),change:now=>({...now,helmetCoverCamo:undefined})},
    ...values.map(id=>({id,label:HEADWEAR_CAMO_RECIPES[id].label,camo:id,selected:w.helmetCoverCamo===id,change:(now:WardrobeOptions)=>({...now,helmetCoverCamo:id})}))
   ],'materials');
  }
  options('m1-band','Retaining band',HELMET_BANDS,w.helmetBand??'none',(now,value)=>({...now,helmetBand:value}));
  options('m1-net','Coarse net',HELMET_NET_STYLES,w.helmetNet??'none',(now,value)=>({...now,helmetNet:value}));
  const effectiveM1=resolvedM1FieldDress(w);
  add('m1-scrim','Scrim',HELMET_SCRIM_STYLES.map(id=>({
   id,label:label(id),selected:(w.helmetScrim??'none')===id,
   note:id!=='none'&&effectiveM1.helmetBand==='none'&&effectiveM1.helmetNet==='none'?'Requires band or net; preference is saved':undefined,
   change:now=>({...now,helmetScrim:id})
  })));
 }
 if(!modern)return groups;
 const saved=readHelmetField(w.helmetField),field=effective.field;
 const changeField=(now:WardrobeOptions,changes:Partial<HelmetFieldOptions>)=>editHelmetFieldPreferences(now,shell,changes);
 const toggles=(id:string,name:string,entries:readonly (readonly [keyof HelmetFieldOptions,string,boolean?])[])=>{
  const choices:AppearanceChoice[]=[];
  for(const [key,title,available=true] of entries){
   const state=helmetFieldControlState(key,saved,field,effective.availability[key],available);
   choices.push({id:key,label:title,selected:state.pressed,disabled:state.disabled,note:state.note||undefined,
    toggle:true,change:now=>changeField(now,{[key]:saved[key]!==true})});
   if(state.status==='unavailable'||state.status==='saved-inactive'){
    const repair=helmetPrerequisiteAction(key,saved,field);
    if(repair)choices.push({id:key+':repair',label:repair.label,selected:false,change:now=>changeField(now,repair.changes)});
   }
  }
  add(id,name,choices);
 };
 if(shell==='pasgt'){
  const details=effective.pasgt??readPasgtDetails(w.pasgtDetails,w.helmetSetup);
  if(effective.cover&&!pasgtConcealmentRequiresSlits(details.concealment))
   options('pasgt-slits','Foliage slits',['off','on'] as const,details.slits?'on':'off',(now,value)=>editPasgtFieldDress(now,{slits:value==='on'}));
  if(!(effective.cover&&details.concealment==='net'))
   options('pasgt-band','Retaining band',['none','elastic'] as const,details.band,(now,value)=>editPasgtFieldDress(now,{band:value}));
  if(effective.cover)options('pasgt-concealment','Concealment',HELMET_FIELD_CONCEALMENT,details.concealment.startsWith('foliage')?'foliage':details.concealment as HelmetFieldOptions['concealment'],(now,value)=>editPasgtFieldDress(now,{concealment:value}));
 }else{
  toggles('helmet-band','Retaining band',[['band','Elastic band']]);
  if(saved.band||field.band)options('band-color','Band color',HELMET_FIELD_COLORS,saved.bandColor,(now,value)=>changeField(now,{bandColor:value}));
  const concealment=effective.cover?HELMET_FIELD_CONCEALMENT:['none','net'] as const;
  add('helmet-concealment','Concealment',HELMET_FIELD_CONCEALMENT.filter(value=>concealment.some(c=>c===value)||saved.concealment===value).map(value=>({
   id:value,label:label(value),selected:field.concealment===value,disabled:!concealment.some(c=>c===value),note:saved.concealment===value&&field.concealment!==value?'Saved · requires fitted cover':undefined,
   change:now=>changeField(now,{concealment:value})
  })));
 }
 toggles('helmet-retention','Retention',[['fastened','Chinstrap fastened']]);
 options('helmet-tilt','Helmet ride',HELMET_FIELD_TILTS,saved.tilt,(now,value)=>changeField(now,{tilt:value}));
 options('helmet-webbing','Webbing color',HELMET_FIELD_COLORS,saved.webbingColor,(now,value)=>changeField(now,{webbingColor:value}));
 toggles('helmet-structure','Mounting structure',[['shroud','NVG shroud'],['rails',shell==='pasgt'?'Retrofit side rails':'Side rails'],['bungees','Bungees'],['velcro','Velcro panels']]);
 options('helmet-goggles','Goggle stowage',HELMET_FIELD_GOGGLES,saved.goggles,(now,value)=>changeField(now,{goggles:value}));
 if(saved.goggles==='front'||saved.goggles==='rear')toggles('helmet-sleeve','Goggle sleeve',[['goggleSleeve','Fabric sleeve']]);
 toggles('helmet-addons','Field accessories',[['strobe','IR strobe'],['counterweight','Counterweight'],['battery','Battery pack',shell!=='pasgt'],['light','Helmet light'],['camera','Camera'],['chemlight','Chemlight'],['patches','Patch / identifier']]);
 if(saved.camera)options('helmet-camera-side','Camera mount',HELMET_FIELD_SIDES,saved.cameraSide,(now,value)=>changeField(now,{cameraSide:value}));
 if(saved.light)options('helmet-light-side','Light mount',HELMET_FIELD_SIDES,saved.lightSide,(now,value)=>changeField(now,{lightSide:value}));
 return groups;
}
