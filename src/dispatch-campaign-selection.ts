/** DSE: read-only campaign catalog disposition, not a mutation authority.
 * Career thresholds, setup scope and the existing commit guards own authorization.
 * Permanent exclusions must be resolved before costly transactional quotes. */
import type {CampaignState} from './campaign-state.ts';
import type {EquipmentSlot} from './equipment-catalog.ts';
import {careerEquipmentAuthorization,type CareerEquipmentKind} from './dispatch-career-equipment.ts';
import {isDispatchPilot,mayChooseCampaignContent,mayChooseDispatchSetupContent,dispatchPilotUnclassifiedEditingEnabled} from './dispatch-campaign-eligibility.ts';
import {currentDispatchReference,effectiveDispatchSetup} from './dispatch-campaign-setup.ts';
import type {DispatchContentKind} from './dispatch-content-policy.ts';
export type CampaignSelectionKind=DispatchContentKind|CareerEquipmentKind;
export type CatalogDisposition=Readonly<{state:'available'|'future'|'excluded'|'retained';reason:string;required?:number}>;
const available:CatalogDisposition={state:'available',reason:'Authorized'};
const excluded:CatalogDisposition={state:'excluded',reason:'Outside current catalog'};
export function campaignCatalogDisposition(c:CampaignState,kind:CampaignSelectionKind,id:string,slot?:EquipmentSlot,current=false):CatalogDisposition{
 if(!isDispatchPilot(c))return available;
 const careerKind=['equipment','weapon-preset','secondary-model','attachment','field','shield','night-vision'].includes(kind);
 const auth=careerKind?careerEquipmentAuthorization(c,kind as CareerEquipmentKind,id,slot):null;
 let result:CatalogDisposition;
 if(auth)result=auth.allowed?available:auth.required===null?excluded:{state:'future',reason:auth.reason,required:auth.required};
 else if(kind==='attachment'||kind==='field'||kind==='shield'||kind==='night-vision'){
  // Existing legacy special-equipment and attachment guards are still decisive.
  result=kind==='attachment'&&!dispatchPilotUnclassifiedEditingEnabled(c)&&
   !(id==='light-none'||id==='light-compact'&&mayChooseCampaignContent(c,'equipment','utility-light','utility'))?excluded:available;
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
 return q.ok?q.cost?{state:'purchase',cost:q.cost,reason:'Buy & equip · '+q.cost+' CR'}:catalog:
  {state:/insufficient funds/i.test(q.reason??'')?'funds':'unavailable',reason:q.reason??'Stock or physical fit unavailable'};
}
export const catalogVisible=(d:CatalogDisposition)=>d.state!=='excluded';
