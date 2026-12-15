import {operationsForce} from './operations-campaign-profile.ts';
import {readGlockRecipe,type GlockRecipe} from './arsenal/glock-saved-builds.ts';
import {normalizeGlockCustomization} from './weapons/geometry/glock-customization.ts';
import {careerEquipmentAuthorization} from './dispatch-career-equipment.ts';
import {campaignAttachmentPrice} from './equipment-weapon-inventory.ts';
import {effectiveDispatchSetup} from './dispatch-campaign-setup.ts';
import {settleGearExchange} from './campaign-gear-economy.ts';
/** Campaign quick preparation: pure, stock-aware transactions. The owner
 * commits and saves the returned campaign exactly once. No world mutation. */
import type {CampaignState,CampaignOperator} from './campaign-state.ts';
import {mayChooseCampaignContent} from './dispatch-campaign-eligibility.ts';
import {campaignSidearmDisposition} from './dispatch-campaign-selection.ts';
import {initialSecondaryEquipment,emptySecondaryEquipment,secondaryRoundTotal,SECONDARY_CAPACITY,placeSecondaryMagazines,type SecondaryEquipment} from './secondary-equipment.ts';
import {isGlockAppearanceId,type GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {secondaryCarrierSpace,hasIssuedPrimary} from './equipment-loadouts.ts';
import {quoteUnifiedPreparation} from './equipment-unified-preparation.ts';
import {stageMagazines,secondaryCarryClaim} from './equipment-magazine-placement.ts';
import {fieldCarryReport,initialFieldInventory} from './equipment-field-inventory.ts';
import {liveMagazineCapacity,standardReserveRounds} from './arsenal/live-magazine-capacity.ts';
import {addReserveRounds} from './equipment-magazine-persistence.ts';
import {kitMedicalSupplies,medicalSupplyCount,type FieldMedicalSupplies,type MedicalSupplyId} from './equipment-medical-supplies.ts';

type Mode='unified'|undefined;
const member=(c:CampaignState,id:string)=>c.activeContractId?undefined:
 c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
const commit=(c:CampaignState,op:CampaignOperator,supplies:CampaignState['supplies']):CampaignState=>
 ({...c,supplies,operators:c.operators.map(o=>o.id===op.id?op:o)});
function fit(op:CampaignOperator,mode:Mode):CampaignOperator|null{
 if(mode==='unified'){
  const q=quoteUnifiedPreparation(op,{kind:'refit'});
  return q.ok?{...op,loadout:q.kit,magazines:q.magazines}:null;
 }
 let kit=op.loadout;
 if(kit.secondary?.weapon){
  const secondary=placeSecondaryMagazines(kit.secondary,secondaryCarrierSpace(kit));
  kit={...kit,secondary};
  if(!secondaryCarryClaim(kit).valid||secondary.spareMagazines.some(m=>m.location==='overflow'))return null;
 }
 const magazines=stageMagazines(op.magazines,kit);
 return fieldCarryReport(kit,magazines,kit.fieldInventory??initialFieldInventory(kit)).valid?
  {...op,loadout:kit,magazines}:null;
}
export function primaryAmmoTarget(o:CampaignOperator):number{
 return hasIssuedPrimary(o.loadout)?liveMagazineCapacity(o.weapon,o.weaponConfiguration)+standardReserveRounds(o.weapon,o.weaponConfiguration):0;
}
/** Return loose rounds to the existing generic HQ ammunition pool or issue
 * exactly the requested delta; the loaded magazine is filled first. */
export function setCampaignPrimaryRounds(c:CampaignState,id:string,total:number,mode?:'unified'):CampaignState{
 const o=member(c,id);if(!o||!hasIssuedPrimary(o.loadout)||!Number.isSafeInteger(total)||total<0)return c;
 const previous=o.magazine+o.reserve;
 if(total===previous||total>Math.max(previous,primaryAmmoTarget(o))||total-previous>c.supplies.ammo)return c;
 const magazine=Math.min(total,liveMagazineCapacity(o.weapon,o.weaponConfiguration));
 const reserve=total-magazine;
 let remaining=reserve;
 const retained=o.magazines.flatMap(m=>{
  const rounds=Math.min(remaining,m.rounds);remaining-=rounds;
  return rounds>0?[{...m,rounds}]:[];
 });
 const magazines=addReserveRounds(o.id,o.weapon,retained,remaining,liveMagazineCapacity(o.weapon,o.weaponConfiguration));
 // A previously inserted refill magazine must not be reused as a spare ID.
 const ids=new Set(magazines.map(m=>m.id));
 for(let i=0;i<magazines.length;i++){
  if(magazines[i].id!==o.loadedMagazineId)continue;
  let n=0;while(ids.has(o.id+'/prep/'+n))n++;
  magazines[i]={...magazines[i],id:o.id+'/prep/'+n};ids.add(magazines[i].id);
 }
 const candidate=fit({...o,magazine,reserve,magazines},mode);
 return candidate?commit(c,candidate,{...c.supplies,ammo:c.supplies.ammo-(total-previous)}):c;
}
/** Sidearms follow the existing nonserialized issued-gear model. Restricted
 * Dispatch model choices use the authored secondary-model eligibility policy.
 * Changing a model returns existing rounds and issues only stock-backed rounds. */
export function equipCampaignSecondary(c:CampaignState,id:string,model:GlockAppearanceId|null,mode?:'unified'):CampaignState{
 const o=member(c,id);if(!o||model===null&&!hasIssuedPrimary(o.loadout)||model!==null&&(!isGlockAppearanceId(model)||!mayChooseCampaignContent(c,'secondary-model',model)))return c;
 const before=o.loadout.secondary??emptySecondaryEquipment();
 if(before.weapon===model)return c;
 if(model&&o.loadout.slots.belt==='belt-none')return c;
 const fresh=initialSecondaryEquipment(o.id,model,before.holster);
 const stock=c.supplies.ammo+secondaryRoundTotal(before);
 const issued=model?Math.min(stock,SECONDARY_CAPACITY[model]):0;
 const secondary:SecondaryEquipment={...fresh,loadedRounds:issued,spareMagazines:[]};
 const candidate=fit({...o,loadout:{...o.loadout,secondary}},mode);
 if(!candidate)return c;
 const exchanged=settleGearExchange(c,commit(c,candidate,{...c.supplies,ammo:stock-issued}),id);
 if(exchanged===c||!c.dispatchCareerProfile&&!operationsForce(c)||!before.weapon)return exchanged;
 const attachments={...exchanged.inventory.attachments};
 for(const part of sidearmAccessoryKeys(before)){
  if((attachments[part]??0)>=999)return c;
  attachments[part]=(attachments[part]??0)+1;
 }
 return {...exchanged,inventory:{...exchanged.inventory,attachments}};
}
export function secondaryAmmoTarget(o:CampaignOperator):number{
 const weapon=o.loadout.secondary?.weapon;
 return weapon?SECONDARY_CAPACITY[weapon]*3:0;
}
export function setCampaignSecondaryRounds(c:CampaignState,id:string,total:number,mode?:'unified'):CampaignState{
 const o=member(c,id),before=o?.loadout.secondary;
 if(!o||!before?.weapon||!before.loadedMagazineId||!Number.isSafeInteger(total)||total<0)return c;
 const previous=secondaryRoundTotal(before),cap=SECONDARY_CAPACITY[before.weapon];
 if(total===previous||total>Math.max(previous,secondaryAmmoTarget(o))||total-previous>c.supplies.ammo)return c;
 const loadedRounds=Math.min(total,cap);
 let remaining=total-loadedRounds;
 const spares=before.spareMagazines.flatMap(m=>{
  const rounds=Math.min(remaining,cap);remaining-=rounds;
  return rounds?[{...m,rounds}]:[];
 });
 const prefix=before.loadedMagazineId.replace(/\/(?:loaded|spare-[0-5])$/,'');
 const ids=new Set([before.loadedMagazineId,...before.spareMagazines.map(m=>m.id)]);
 for(let i=0;i<6&&remaining>0;i++){
  const id=prefix+'/spare-'+i;if(ids.has(id))continue;
  const rounds=Math.min(cap,remaining);remaining-=rounds;
  spares.push({id,rounds,location:'belt'});ids.add(id);
 }
 if(remaining)return c;
 const candidate=fit({...o,loadout:{...o.loadout,secondary:{...before,loadedRounds,spareMagazines:spares}}},mode);
 return candidate?commit(c,candidate,{...c.supplies,ammo:c.supplies.ammo-(total-previous)}):c;
}
/** HQ medical stock is whole packs, not an invented loose-supply currency.
 * Increasing one or more counts consumes one pack; decreasing never refunds
 * a pack. Exact counts remain within the selected kit's existing capacity. */
export function setCampaignMedicalQuantities(c:CampaignState,id:string,desired:FieldMedicalSupplies):CampaignState{
 const o=member(c,id);if(!o||!desired)return c;
 const capacity=kitMedicalSupplies(o.loadout),kinds=Object.keys(capacity) as MedicalSupplyId[];
 if(kinds.some(k=>!Number.isSafeInteger(desired[k])||desired[k]<0||desired[k]>capacity[k]))return c;
 if(kinds.every(k=>desired[k]===o.medicalSupplies[k]))return c;
 const cost=kinds.some(k=>desired[k]>o.medicalSupplies[k])?1:0;
 if(cost>c.supplies.medical||medicalSupplyCount(desired)>medicalSupplyCount(capacity))return c;
 const medicalSupplies={...o.medicalSupplies};
 for(const k of kinds)medicalSupplies[k]=desired[k];
 return commit(c,{...o,medicalSupplies},{...c.supplies,medical:c.supplies.medical-cost});
}

/** Best achievable stock-backed refill. Increasing counts never requires
 * fewer physical carriers; binary search avoids a per-round fit loop. */
function bestRefill(c:CampaignState,current:number,target:number,quote:(n:number)=>CampaignState):CampaignState{
 const top=Math.min(target,current+c.supplies.ammo);
 if(top<=current)return c;
 const full=quote(top);if(full!==c)return full;
 let low=current,high=top-1,result=c;
 while(low<high){
  const mid=Math.ceil((low+high)/2),candidate=quote(mid);
  if(candidate===c)high=mid-1;
  else {low=mid;result=candidate;}
 }
 return result;
}
export function refillCampaignPrimaryRounds(c:CampaignState,id:string,mode?:'unified'):CampaignState{
 const o=member(c,id);if(!o)return c;
 return bestRefill(c,o.magazine+o.reserve,primaryAmmoTarget(o),n=>setCampaignPrimaryRounds(c,id,n,mode));
}
export function refillCampaignSecondaryRounds(c:CampaignState,id:string,mode?:'unified'):CampaignState{
 const o=member(c,id);if(!o?.loadout.secondary?.weapon)return c;
 return bestRefill(c,secondaryRoundTotal(o.loadout.secondary),secondaryAmmoTarget(o),n=>setCampaignSecondaryRounds(c,id,n,mode));
}

/** Compact light and reflex-sight inventory are existing abstract equipment
 * categories. Sidearm geometry remains model-specific. Legacy saves did not
 * track purchased pistol modules: never refund or monetize their old art. */
function sidearmAccessoryKeys(s:SecondaryEquipment):string[]{
 if(!s.weapon)return [];
 const x=normalizeGlockCustomization(s.weapon,s.customization);
 return [...(x.optic==='micro'?['optic-reflex']:[]),...(x.light==='compact'?['light-compact']:[])];
}
type SidearmQuote={ok:true;result:CampaignState;cost:number}|{ok:false;reason:string};
export function quoteCampaignSecondaryRecipe(c:CampaignState,id:string,raw:GlockRecipe|null,mode?:'unified'):SidearmQuote{
 const o=member(c,id);if(!o)return {ok:false,reason:'Equipment locked or operator unavailable'};
 const fail=(reason:string):SidearmQuote=>({ok:false,reason});
 if(raw===null){
  if(!hasIssuedPrimary(o.loadout))return fail('A patrol officer must retain a service pistol');
  if(!o.loadout.secondary?.weapon)return {ok:true,result:c,cost:0};
  const next=equipCampaignSecondary(c,id,null,mode);
  return next===c?fail('Cannot return sidearm'): {ok:true,result:next,cost:c.funds-next.funds};
 }
 const recipe=readGlockRecipe(raw);if(!recipe)return fail('Incompatible sidearm configuration');
 if(!mayChooseCampaignContent(c,'secondary-model',recipe.model))return fail(careerEquipmentAuthorization(c,'secondary-model',recipe.model)?.reason??'Outside current department catalog');
 const existing=o.loadout.secondary;
 const catalog=campaignSidearmDisposition(c,recipe,existing?.weapon?{version:1,model:existing.weapon,holster:existing.holster,spares:existing.spareMagazines.map(m=>m.location),customization:normalizeGlockCustomization(existing.weapon,existing.customization)}:null);
 if(catalog.state!=='available')return fail(catalog.reason);
 let next=o.loadout.secondary?.weapon===recipe.model?c:equipCampaignSecondary(c,id,recipe.model,mode);
 let current=next.operators.find(x=>x.id===id)!;
 const before=current.loadout.secondary;if(before?.weapon!==recipe.model)return fail('Sidearm unavailable · funds or carry fit');
 const old=normalizeGlockCustomization(recipe.model,before.customization);
 const proposed={...before,holster:recipe.holster,customization:recipe.customization};
 const from=sidearmAccessoryKeys(before),to=sidearmAccessoryKeys(proposed);
 if(!c.dispatchCareerProfile&&!operationsForce(c)&&JSON.stringify(from)!==JSON.stringify(to))return fail('Paid pistol hardware is not enabled in this legacy campaign');
 const stock={...next.inventory.attachments};let cost=0;
 for(const part of from)if(!to.includes(part)){
  if((stock[part]??0)>=999)return fail('Attachment stock full');
  stock[part]=(stock[part]??0)+1;
 }
 for(const part of to)if(!from.includes(part)){
  const authorization=careerEquipmentAuthorization(c,'attachment',part);
  if(authorization&&!authorization.allowed)return fail(authorization.reason);
  if((stock[part]??0)>0)stock[part]--;else cost+=campaignAttachmentPrice(c,part);
 }
 const unlimited=c.rules?.template==='dispatch'&&effectiveDispatchSetup(c).economy==='unlimited';
 if(!unlimited&&next.funds<cost)return fail('Insufficient funds');
 // Spare changes are actual ammunition transfers; recipes never clone donor IDs.
 const wanted=recipe.spares.length;
 if(wanted!==before.spareMagazines.length){
  const retained=before.spareMagazines.slice(0,wanted),cap=SECONDARY_CAPACITY[recipe.model];
  const target=before.loadedRounds+retained.reduce((n,m)=>n+m.rounds,0)+Math.max(0,wanted-retained.length)*cap;
  const refilled=setCampaignSecondaryRounds(next,id,target,mode);
  if(refilled===next)return fail('Insufficient ammunition or carry space');
  next=refilled;current=next.operators.find(x=>x.id===id)!;
  if(current.loadout.secondary?.spareMagazines.length!==wanted)return fail('Requested spare magazines do not fit');
 }
 const actual=current.loadout.secondary!;
 const candidate=fit({...current,loadout:{...current.loadout,secondary:{...actual,holster:recipe.holster,customization:recipe.customization}}},mode);
 if(!candidate)return fail('Incompatible carry space');
 if(next===c&&before.holster===recipe.holster&&JSON.stringify(old)===JSON.stringify(recipe.customization)&&wanted===before.spareMagazines.length)return {ok:true,result:c,cost:0};
 const result=commit({...next,funds:unlimited?next.funds:next.funds-cost,inventory:{...next.inventory,attachments:stock}},candidate,next.supplies);
 return {ok:true,result,cost:c.funds-result.funds};
}
export function applyCampaignSecondaryRecipe(c:CampaignState,id:string,recipe:GlockRecipe|null,mode?:'unified'):CampaignState{
 const q=quoteCampaignSecondaryRecipe(c,id,recipe,mode);return q.ok?q.result:c;
}
