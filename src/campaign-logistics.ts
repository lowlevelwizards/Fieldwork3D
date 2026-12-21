import {secondaryRoundTotal} from './secondary-equipment.ts';
/** Shared requisition commitments. Existing stock and funds remain authoritative.
 * Optional requests are distinct from immediate purchases; no implicit delay. */
import type {CampaignState,CampaignReport} from './campaign-state.ts';
import {campaignCatalogWeaponPrice} from './campaign-state.ts';
import {operationsForce} from './operations-campaign-profile.ts';
import {operationsContentTier} from './operations-content-foundation.ts';
import {familyPreset} from './equipment-weapon-families.ts';
import {gearEligible,gearPrice,campaignGearPrice,GEAR_STOCK_CAP,issuedGearKeys} from './campaign-gear-economy.ts';
import {MAX_OWNED_WEAPONS} from './equipment-weapon-identity.ts';
import {mayChooseCampaignContent} from './dispatch-campaign-eligibility.ts';
import {deliverCampaignGrant} from './campaign-logistics-core.ts';
import {medicalSupplyCount} from './equipment-medical-supplies.ts';
export type Requisition={id:number;kind:'weapon'|'gear';item:string;quantity:number;unitPrice:number;ordered:number;due:number};
export type LogisticsReceipt={version:1;day:number;id:number;kind:'weapon'|'gear';item:string;quantity:number;event:'delivered'|'cancelled';credits:number};
export type LogisticsState={version:1;nextId:number;pending:Requisition[];receipts:LogisticsReceipt[]};
export type RoutineAllocation={version:1;ammo:number;medical:number;sample?:string};
export const LOGISTICS_PROFILES={operations:{queueLimit:6,quantityLimit:4,receiptLimit:64,leadDays:[0,0,1,1,2,2],roundsPerReturned:60,medicalPerReturned:2}} as const;
const p=LOGISTICS_PROFILES.operations;
export const initialLogistics=():LogisticsState=>({version:1,nextId:1,pending:[],receipts:[]});
const whole=(v:unknown,max=1000000):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const itemKnown=(kind:unknown,id:unknown)=>typeof id==='string'&&(kind==='weapon'?!!familyPreset(id):kind==='gear'&&gearPrice(id)>0);
export function validLogistics(raw:unknown,day:number):raw is LogisticsState{
 if(!raw||typeof raw!=='object')return false;
 const l=raw as LogisticsState;
 if(l.version!==1||!whole(l.nextId)||l.nextId<1||!Array.isArray(l.pending)||l.pending.length>p.queueLimit||!Array.isArray(l.receipts)||l.receipts.length>p.receiptLimit)return false;
 const seen=new Set<number>();
 const cancelled=new Set(l.receipts.filter(r=>r?.event==='cancelled').map(r=>r.id));
 return l.pending.every(o=>{
  if(!o||!whole(o.id)||o.id<1||o.id>=l.nextId||seen.has(o.id)||cancelled.has(o.id)||!itemKnown(o.kind,o.item)||!whole(o.quantity,p.quantityLimit)||o.quantity<1||!whole(o.unitPrice,1000000)||o.unitPrice<1||!whole(o.ordered,day)||o.ordered<1||!whole(o.due)||o.due<o.ordered+1||o.due>o.ordered+2)return false;
  seen.add(o.id);return true;
 })&&l.receipts.every(r=>!!r&&r.version===1&&whole(r.id)&&r.id>0&&r.id<l.nextId&&whole(r.day,day)&&itemKnown(r.kind,r.item)&&whole(r.quantity,p.quantityLimit)&&r.quantity>0&&whole(r.credits,4000000)&&(r.event==='delivered'&&r.credits===0||r.event==='cancelled'));
}
function tierFor(c:CampaignState,kind:Requisition['kind'],id:string){
 const f=operationsForce(c);if(!f)return undefined;
 return operationsContentTier(f,kind==='weapon'?'weapon-preset':id.startsWith('nvg:')?'night-vision':id.startsWith('sidearm:')?'secondary-model':'equipment',kind==='gear'&&id.startsWith('nvg:')?id.slice(4):kind==='gear'&&id.startsWith('sidearm:')?id.slice(8):id);
}
export function quoteRequisition(c:CampaignState,kind:Requisition['kind'],item:string,quantity=1){
 const l=c.logistics??initialLogistics(),tier=tierFor(c,kind,item),days=tier?p.leadDays[tier-1]:0;
 const unitPrice=kind==='weapon'?campaignCatalogWeaponPrice(c,item):campaignGearPrice(c,item);
 const preset=kind==='weapon'?familyPreset(item):undefined;
 const eligible=kind==='weapon'?!!preset&&mayChooseCampaignContent(c,'weapon-preset',item)&&mayChooseCampaignContent(c,'equipment','primary-'+preset.weapon,'primary'):gearEligible(c,item);
 const reserved=l.pending.filter(o=>o.kind===kind&&(kind==='weapon'||o.item===item)).reduce((sum,o)=>sum+o.quantity,0);
 const stock=kind==='weapon'?(c.inventory.serializedWeapons?.length??MAX_OWNED_WEAPONS):(c.equipmentEconomy?.stock[item]??0);
 const cap=kind==='weapon'?MAX_OWNED_WEAPONS:GEAR_STOCK_CAP;
 const cost=unitPrice*quantity;
 const reason=!itemKnown(kind,item)?'Unknown equipment':!operationsForce(c)||!c.logistics||kind==='gear'&&!c.equipmentEconomy?'Requisitions unavailable':c.activeContractId?'Deployment committed':!whole(quantity,p.quantityLimit)||quantity<1?'Invalid quantity':!eligible||!tier||unitPrice<=0?'Not authorized':!days?'Standard stock · immediate purchase':c.day+days>1000000?'Campaign calendar capacity reached':l.pending.length>=p.queueLimit||l.nextId>=1000000?'Request capacity reached':stock+reserved+quantity>cap?'Stock capacity reserved':c.funds<cost?'Insufficient funds':null;
 return {ok:!reason,reason,cost,unitPrice,days,due:c.day+days,quantity};
}
export function requestCampaignRequisition(c:CampaignState,kind:Requisition['kind'],item:string,quantity=1):CampaignState{
 const q=quoteRequisition(c,kind,item,quantity),l=c.logistics;
 if(!q.ok||!l)return c;
 const order:Requisition={id:l.nextId,kind,item,quantity,unitPrice:q.unitPrice,ordered:c.day,due:q.due};
 return {...c,funds:c.funds-q.cost,logistics:{...l,nextId:l.nextId+1,pending:[...l.pending,order]}};
}
export function cancelCampaignRequisition(c:CampaignState,id:number):CampaignState{
 const l=c.logistics,o=l?.pending.find(x=>x.id===id);
 if(!l||!o||c.activeContractId)return c;
 const credits=o.quantity*o.unitPrice;
 const receipt:LogisticsReceipt={version:1,day:c.day,id,kind:o.kind,item:o.item,quantity:o.quantity,event:'cancelled',credits};
 return {...c,funds:c.funds+credits,logistics:{...l,pending:l.pending.filter(x=>x.id!==id),receipts:[...l.receipts,receipt].slice(-p.receiptLimit)}};
}
export function advanceCampaignDeliveries(c:CampaignState):CampaignState{
 const l=c.logistics;if(!l||c.activeContractId||!l.pending.some(o=>o.due<=c.day))return c;
 let state=c;const pending:Requisition[]=[],receipts=[...l.receipts];
 for(const o of l.pending){
  if(o.due>c.day){pending.push(o);continue;}
  const d=deliverCampaignGrant(state,{kind:o.kind,id:o.item,quantity:o.quantity});state=d.state;
  if(d.delivered)receipts.push({version:1,day:c.day,id:o.id,kind:o.kind,item:o.item,quantity:d.delivered,event:'delivered',credits:0});
  if(d.delivered<o.quantity)pending.push({...o,quantity:o.quantity-d.delivered});
 }
 return {...state,logistics:{...l,pending,receipts:receipts.slice(-p.receiptLimit)}};
}
/** Only explicit returned, unchanged primary issue and actual end-state
 * medical receipts qualify; no missing/lost weapon or count-only grant.
 * Credit consumed rounds only when shot count and depletion agree. */
export function routineAllocation(before:CampaignState,after:CampaignState,r:CampaignReport):RoutineAllocation{
 let ammo=0,medicalUsers=0;
 if(!before.logistics||r.operationScore===undefined)return {version:1,ammo,medical:0};
 const returned=new Set([...(r.extractedIds??[]),...(r.evacuatedIds??[])]);
 for(const o of before.operators){
  if(!r.participatingIds.includes(o.id)||!returned.has(o.id)||o.status==='lost'||o.status==='retired')continue;
  const n=after.operators.find(x=>x.id===o.id);if(!n||n.status==='lost'||n.status==='retired')continue;
  const perf=r.performance?.find(x=>x.id===o.id);
  let primary=0;
  if(perf&&o.weaponSerialId&&n.weaponSerialId===o.weaponSerialId&&!r.primaryReceipts?.[o.id]&&whole(perf.shots)&&whole(perf.magazine)&&whole(perf.reserve)){
   const depletion=Math.max(0,Math.min(o.magazine+o.reserve-perf.magazine-perf.reserve,o.magazine+o.reserve-n.magazine-n.reserve));
   primary=Math.min(depletion,perf.shots);
  }
  const oldSide=o.loadout.secondary,newSide=n.loadout.secondary;
  const secondary=r.secondaryRemaining?.[o.id]&&oldSide?.weapon&&newSide?.weapon===oldSide.weapon?Math.max(0,secondaryRoundTotal(oldSide)-secondaryRoundTotal(newSide)):0;
  // The settled secondary receipt has already passed identity and round checks.
  // A shot can only reimburse once across the two pools.
  ammo+=Math.min(p.roundsPerReturned,primary+secondary,perf&&whole(perf.shots)?perf.shots:0);
  if(r.medicalRemaining?.[o.id]&&medicalSupplyCount(n.medicalSupplies)<medicalSupplyCount(o.medicalSupplies))medicalUsers++;
 }
 return {version:1,ammo:Math.min(480,ammo),medical:Math.min(4,Math.ceil(medicalUsers/p.medicalPerReturned))};
}
export function settleCampaignLogistics(before:CampaignState,after:CampaignState,r:CampaignReport):CampaignState{
 if(!before.logistics)return after;
 const a=routineAllocation(before,after,r);
 let next=after;
 for(const [id,quantity] of [['ammo',a.ammo],['medical',a.medical]] as const)if(quantity)next=deliverCampaignGrant(next,{kind:'supply',id,quantity}).state;
 const latest=next.history.at(-1);
 // Newly earned authorization can provide one useful authorized sample, not
 // a new full kit. No retrospective grant on migration or repeated settlement.
 const tier=latest?.commandReceipt?.after.tier??1,prior=latest?.commandReceipt?.before.tier??tier;
 const sample=({2:'utility-radio',3:'head-helmet',4:'armor-carrier',5:'nvg:monocular',6:'nvg:dual-tube'} as Record<number,string>)[tier];
  let deliveredSample:string|undefined;
 if(!latest?.commandReceipt?.after.catalog&&tier>prior&&sample&&!(next.equipmentEconomy?.stock[sample]??0)&&!next.operators.some(o=>o.status!=='lost'&&o.status!=='retired'&&issuedGearKeys(o.loadout).includes(sample))){
  const grant=deliverCampaignGrant(next,{kind:'gear',id:sample,quantity:1});next=grant.state;if(grant.delivered)deliveredSample=sample;
 }

 if(latest?.id===r.id)next={...next,history:[...next.history.slice(0,-1),{...latest,routineAllocation:{version:1,ammo:next.supplies.ammo-after.supplies.ammo,medical:next.supplies.medical-after.supplies.medical,...(deliveredSample?{sample:deliveredSample}:{})}}]};
 return advanceCampaignDeliveries(next);
}
export function validRoutineAllocation(a:unknown):a is RoutineAllocation{
 if(!a||typeof a!=='object')return false;const r=a as RoutineAllocation;
 return Object.keys(r).every(k=>['version','ammo','medical','sample'].includes(k))&&(r.sample===undefined||['utility-radio','head-helmet','armor-carrier','nvg:monocular','nvg:dual-tube'].includes(r.sample))&&r.version===1&&whole(r.ammo,480)&&whole(r.medical,4);
}
