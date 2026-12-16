import {operationsAuthorization} from './operations-content-policy.ts';
import {operationsForce} from './operations-campaign-profile.ts';
/** DSE: read-only campaign catalog disposition, not a mutation authority.
 * Career thresholds, setup scope and the existing commit guards own authorization.
 * Permanent exclusions must be resolved before costly transactional quotes. */
import type {CampaignState} from './campaign-state.ts';
import type {EquipmentSlot} from './equipment-catalog.ts';
import {careerEquipmentAuthorization,type CareerEquipmentKind} from './dispatch-career-equipment.ts';
import {isDispatchPilot,mayChooseCampaignContent,mayChooseDispatchSetupContent,dispatchPilotUnclassifiedEditingEnabled} from './dispatch-campaign-eligibility.ts';
import {dispatchCareerProgress,DISPATCH_PATROL_START,DISPATCH_CAREER_CHAPTERS} from './dispatch-career-profile.ts';
import {currentDispatchReference,effectiveDispatchSetup} from './dispatch-campaign-setup.ts';
import {readGlockCustomization} from './weapons/geometry/glock-customization.ts';
import type {GlockRecipe} from './arsenal/glock-saved-builds.ts';
import type {DispatchContentKind} from './dispatch-content-policy.ts';
export type CampaignSelectionKind=DispatchContentKind|CareerEquipmentKind;
export type CatalogDisposition=Readonly<{state:'available'|'future'|'excluded'|'retained';reason:string;required?:number}>;
const available:CatalogDisposition={state:'available',reason:'Authorized'};
const excluded:CatalogDisposition={state:'excluded',reason:'Outside current catalog'};
export function campaignCatalogDisposition(c:CampaignState,kind:CampaignSelectionKind,id:string,slot?:EquipmentSlot,current=false):CatalogDisposition{
 if(kind==='equipment'&&id==='primary-none'&&slot==='primary')return available;
 const operations=operationsAuthorization(c,kind,id,slot);
 if(operations){const result:CatalogDisposition=operations.allowed?{state:'available',reason:operations.reason}:operations.required===null?{state:'excluded',reason:operations.reason}:{state:'future',reason:operations.reason,required:operations.required};return current&&!operations.allowed?{state:'retained',reason:'Current issue retained · '+operations.reason}:result;}
 if(!isDispatchPilot(c))return available;
 const careerKind=['equipment','weapon-preset','secondary-model','attachment','field','shield','night-vision'].includes(kind);
 const auth=careerKind?careerEquipmentAuthorization(c,kind as CareerEquipmentKind,id,slot):null;
 let result:CatalogDisposition;
 if(auth)result=auth.allowed?auth.required&&dispatchCareerProgress(c)?.successful===auth.required?{...available,reason:'Newly authorized'}:available:auth.required===null?excluded:{state:'future',reason:auth.reason,required:auth.required};
 else if(kind==='reference'&&c.dispatchCareerProfile){
  const progress=dispatchCareerProgress(c),tactical=DISPATCH_CAREER_CHAPTERS.find(x=>x.id==='tactical')!;
  result=id===DISPATCH_PATROL_START.referenceId?available:id==='us-swat-2015'?(progress&&progress.chapter.successful>=tactical.successful?available:{state:'future',required:tactical.successful,reason:c.dispatchAuthorizations?'Earn four-officer deployment authorization':'Unlock at '+tactical.successful+' successful operations · '+tactical.label}):excluded;
 }else if(kind==='attachment'||kind==='field'||kind==='shield'||kind==='night-vision'){
  // Existing legacy special-equipment and attachment guards are still decisive.
  result=kind==='attachment'&&!dispatchPilotUnclassifiedEditingEnabled(c)&&
   !(id==='light-none'||id==='light-compact'&&mayChooseCampaignContent(c,'equipment','utility-light','utility'))?excluded:
   kind==='night-vision'&&(!mayChooseCampaignContent(c,'equipment','utility-nvg','utility')||id==='dual-tube'&&!dispatchPilotUnclassifiedEditingEnabled(c))?excluded:available;
 }else if(mayChooseCampaignContent(c,kind,id,slot))result=available;
 else{
  const setup=effectiveDispatchSetup(c);
  const later=!c.dispatchCareerProfile&&(setup.unlockMode==='career'||setup.unlockMode==='both')&&
    mayChooseDispatchSetupContent(setup,currentDispatchReference(c),70,kind,id,slot);
  result=later?{state:'future',reason:'Unlock at department standing 70',required:70}:excluded;
 }
 return current&&result.state!=='available'?{state:'retained',reason:'Current issue retained · '+result.reason}:result;
}
export type SelectionDisposition=CatalogDisposition|Readonly<{state:'equipped'|'purchase'|'unavailable'|'funds';reason:string;cost?:number}>;
export function quoteCatalogDisposition(catalog:CatalogDisposition,current:boolean,quote:()=>{ok:boolean;reason?:string;cost?:number}):SelectionDisposition{
 if(current)return {state:'equipped',reason:catalog.state==='retained'?catalog.reason:'Equipped'};
 if(catalog.state!=='available')return catalog;
 const q=quote();
 return q.ok?q.cost?{state:'purchase',cost:q.cost,reason:'Buy & equip · '+q.cost+' CR'}:q.reason?{...catalog,reason:q.reason}:catalog:
  {state:/insufficient funds/i.test(q.reason??'')?'funds':'unavailable',reason:q.reason??'Stock or physical fit unavailable'};
}
export const catalogVisible=(d:CatalogDisposition)=>d.state!=='excluded';

/** Pistol model, accessory and finish projection. The actual recipe quote
 * still verifies ownership, magazine fit and stock; this is a cheap filter. */
export function campaignSidearmDisposition(c:CampaignState,recipe:GlockRecipe,current:GlockRecipe|null):CatalogDisposition{
 if(!readGlockCustomization(recipe.model,recipe.customization))return excluded;
 const model=campaignCatalogDisposition(c,'secondary-model',recipe.model);
 if(model.state==='excluded')return model;
 if(!operationsForce(c)&&(!isDispatchPilot(c)||dispatchPilotUnclassifiedEditingEnabled(c)))return model;
 if(recipe.customization.finish==='coyote'&&!(current?.model===recipe.model&&current.customization.finish==='coyote'))return excluded;
 const parts=[['optic','micro','optic-reflex'],['light','compact','light-compact']] as const;
 let decision=model;
 for(const [slot,value,part] of parts)if(recipe.customization[slot]===value&&current?.customization[slot]!==value){
  if(!c.dispatchCareerProfile&&!operationsForce(c))return excluded;
  const auth=campaignCatalogDisposition(c,'attachment',part);
  if(auth.state==='excluded')return auth;
  if(auth.state==='future'&&(decision.state!=='future'||(auth.required??0)>(decision.required??0)))decision=auth;
 }
 return decision;
}
