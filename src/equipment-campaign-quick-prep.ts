import {settleGearExchange} from './campaign-gear-economy.ts';
/** Campaign quick preparation: pure, stock-aware transactions. The owner
 * commits and saves the returned campaign exactly once. No world mutation. */
import type {CampaignState,CampaignOperator} from './campaign-state.ts';
import {mayChooseCampaignContent} from './dispatch-campaign-eligibility.ts';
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
 return candidate?settleGearExchange(c,commit(c,candidate,{...c.supplies,ammo:stock-issued}),id):c;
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
