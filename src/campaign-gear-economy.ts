import {operationsForce} from './operations-campaign-profile.ts';
import {careerGearPrice} from './dispatch-career-economy.ts';
import {careerEquipmentAllowed,careerEquipmentAuthorization} from './dispatch-career-equipment.ts';
/** Reusable game gear pool. Serialized firearms, shields, attachments and
 * consumables retain their existing owners. Cosmetic choices are free.
 * An absent ledger is a historical save; migration never charges for issued gear. */
import type {CampaignState} from './campaign-state.ts';
import {initialArmorIntegrity} from './equipment-armor.ts';
import {EQUIPMENT_CATALOG,isAppearanceEquipment} from './equipment-catalog.ts';
import {issuedNightVision,type EquipmentLoadout} from './equipment-loadouts.ts';
import {isGlockAppearanceId,GLOCK_APPEARANCE_REFERENCES} from './weapons/geometry/glock-family-silhouettes.ts';
import {effectiveDispatchSetup} from './dispatch-campaign-setup.ts';
import {mayChooseCampaignContent} from './dispatch-campaign-eligibility.ts';
export type CampaignGearEconomy={version:1;stock:Record<string,number>;spent:number;protection:Record<string,number[]>};
export const GEAR_STOCK_CAP=64;
const prices:Readonly<Record<string,number>>={
 'head-bump':40,'head-helmet':100,'armor-soft':125,'armor-carrier':240,
 'rig-light':45,'rig-full':85,'belt-light':20,'belt-standard':35,'belt-battle':65,'belt-padded':75,
 'medical-basic':25,'medical-trauma':65,'utility-light':35,'utility-web-light':55,'utility-ir':95,'utility-camera':120,
 'utility-breach':75,'utility-pry':45,'utility-cutter':55,'utility-wedge':20,'utility-radio':30,
 'nvg:monocular':180,'nvg:dual-tube':360
};
export function gearPrice(id:string):number{
 if(Object.hasOwn(prices,id))return prices[id];
 if(id.startsWith('sidearm:')&&isGlockAppearanceId(id.slice(8)))return 120;
 const item=EQUIPMENT_CATALOG[id];
 return item?.slot==='backpack'&&!id.endsWith('-none')?Math.max(25,Math.round(item.massKg*35)):0;
}
export const campaignGearPrice=(c:CampaignState,id:string)=>careerGearPrice(c,id,gearPrice(id));
export function gearName(id:string):string{
 if(id.startsWith('nvg:'))return id==='nvg:monocular'?'Monocular NVG':'Dual-tube NVG';
 if(id.startsWith('sidearm:'))return GLOCK_APPEARANCE_REFERENCES.find(m=>m.id===id.slice(8))?.name??'Sidearm';
 return EQUIPMENT_CATALOG[id]?.name??id;
}
const protectionLimit=(id:string)=>id==='armor-soft'||id==='head-helmet'?5:id==='armor-carrier'?8:0;
export function validGearEconomy(raw:unknown):raw is CampaignGearEconomy{
 if(!raw||typeof raw!=='object')return false;
 const e=raw as CampaignGearEconomy;
 return e.version===1&&Number.isSafeInteger(e.spent)&&e.spent>=0&&!!e.stock&&typeof e.stock==='object'&&!Array.isArray(e.stock)&&
 Object.keys(e.stock).length<=256&&Object.entries(e.stock).every(([id,count])=>gearPrice(id)>0&&Number.isSafeInteger(count)&&count>0&&count<=GEAR_STOCK_CAP)&&
 !!e.protection&&typeof e.protection==='object'&&!Array.isArray(e.protection)&&
 Object.entries(e.protection).every(([id,values])=>protectionLimit(id)>0&&Array.isArray(values)&&values.length===(e.stock[id]??0)&&values.every(v=>Number.isInteger(v)&&v>=0&&v<=protectionLimit(id)))&&
 Object.entries(e.stock).every(([id,count])=>!protectionLimit(id)||e.protection[id]?.length===count);
}
export const unlimitedGear=(c:CampaignState)=>c.rules?.template==='dispatch'&&effectiveDispatchSetup(c).economy==='unlimited';
export function enableCampaignGearEconomy(c:CampaignState):CampaignState{
 return c.equipmentEconomy||c.activeContractId?c:{...c,equipmentEconomy:{version:1,stock:{},spent:0,protection:{}}};
}
export function issuedGearKeys(kit:EquipmentLoadout):string[]{
 const keys=Object.values(kit.slots).filter(id=>gearPrice(id)>0);
 const nvg=issuedNightVision(kit);if(nvg)keys.push('nvg:'+nvg);
 if(kit.secondary?.weapon)keys.push('sidearm:'+kit.secondary.weapon);
 return keys;
}
export function gearEligible(c:CampaignState,id:string):boolean{
 if(!gearPrice(id))return false;
 if(id.startsWith('nvg:')&&(c.dispatchCareerProfile||operationsForce(c)))return careerEquipmentAllowed(c,'night-vision',id.slice(4));
 if(id.startsWith('nvg:'))return mayChooseCampaignContent(c,'equipment','utility-nvg','utility')&&(id!=='nvg:dual-tube'||effectiveDispatchSetup(c).equipmentScope==='global'||c.rules?.template!=='dispatch');
 if(id.startsWith('sidearm:'))return mayChooseCampaignContent(c,'secondary-model',id.slice(8));
 const item=EQUIPMENT_CATALOG[id];return !!item&&mayChooseCampaignContent(c,'equipment',id,item.slot);
}
export function gearOfferings(c:CampaignState){
 const keys=[...new Set([...Object.keys(prices),...Object.keys(EQUIPMENT_CATALOG).filter(id=>gearPrice(id)>0),...GLOCK_APPEARANCE_REFERENCES.map(m=>'sidearm:'+m.id)])];
 return keys.map(id=>({id,name:gearName(id),price:unlimitedGear(c)?0:campaignGearPrice(c,id),stock:c.equipmentEconomy?.stock[id]??0,
 issued:c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired'&&issuedGearKeys(o.loadout).includes(id)).length,
 condition:c.equipmentEconomy?.protection[id]?.length?Math.max(...c.equipmentEconomy.protection[id]):undefined,
 eligible:gearEligible(c,id),authorization:gearCareerAuthorization(c,id)?.reason??null})).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||a.name.localeCompare(b.name));
}
export function quoteCampaignGearStock(c:CampaignState,id:string){
 const e=c.equipmentEconomy,price=unlimitedGear(c)?0:campaignGearPrice(c,id);
 return {price,ok:!!e&&!c.activeContractId&&gearEligible(c,id)&&c.funds>=price&&(e.stock[id]??0)+(c.logistics?.pending.filter(o=>o.kind==='gear'&&o.item===id).reduce((n,o)=>n+o.quantity,0)??0)<GEAR_STOCK_CAP};
}
export function buyCampaignGearStock(c:CampaignState,id:string):CampaignState{
 const e=c.equipmentEconomy,{price,ok}=quoteCampaignGearStock(c,id);
 if(!e||!ok)return c;
 const max=protectionLimit(id);
 const protection=max?{...e.protection,[id]:[...(e.protection[id]??[]),max]}:e.protection;
 return {...c,funds:c.funds-price,equipmentEconomy:{...e,spent:e.spent+price,stock:{...e.stock,[id]:(e.stock[id]??0)+1},protection}};
}
/** Quote/commit a validated kit mutation, after carry/stock checks.
 * Removed items return to HQ; no cash refund or condition reset. */
export function settleGearExchange(before:CampaignState,after:CampaignState,operatorId:string):CampaignState{
 const ledger=before.equipmentEconomy;
 if(!ledger||before===after)return after;
 const old=before.operators.find(o=>o.id===operatorId),next=after.operators.find(o=>o.id===operatorId);
 if(!old||!next)return before;
 const a=issuedGearKeys(old.loadout),b=next.status==='retired'?[]:issuedGearKeys(next.loadout);
 const stock={...ledger.stock};const protection=Object.fromEntries(Object.entries(ledger.protection).map(([id,values])=>[id,[...values]]));let cost=0;
 const condition={...next.armorCondition};
 const region=(id:string)=>id==='head-helmet'?'head' as const:'torso' as const;
 for(const id of a)if(!b.includes(id)){
  if((stock[id]??0)>=GEAR_STOCK_CAP)return before;stock[id]=(stock[id]??0)+1;
  if(protectionLimit(id))(protection[id]??=[]).push(Math.max(0,Math.min(protectionLimit(id),old.armorCondition[region(id)])));
 }
 for(const id of b)if(!a.includes(id)){
  if(!gearEligible(before,id))return before;
  let durability=protectionLimit(id);
  if(stock[id]){
   if(durability){const values=protection[id];if(!values?.length)return before;values.sort((a,b)=>b-a);durability=values.shift()!;if(!values.length)delete protection[id];}
   if(--stock[id]===0)delete stock[id];
  }else cost+=campaignGearPrice(before,id);
  if(protectionLimit(id))condition[region(id)]=durability;
 }
 const max=initialArmorIntegrity(next.loadout);condition.torso=Math.min(condition.torso,max.torso);condition.head=Math.min(condition.head,max.head);
 if(unlimitedGear(before))cost=0;
 if(after.funds<cost)return before;
 return {...after,funds:after.funds-cost,operators:after.operators.map(o=>o.id===operatorId?{...o,armorCondition:condition}:o),equipmentEconomy:{...ledger,stock,protection,spent:ledger.spent+cost}};
}
export function gearChangeHint(c:CampaignState,next:CampaignState,itemId?:string):string{
 if(!c.equipmentEconomy||c===next)return '';
 const price=Math.max(0,c.funds-next.funds);
 return price?'Buy & equip · '+price+' CR · ':itemId?.endsWith('-none')?'Unequip · ':itemId&&isAppearanceEquipment(itemId)?'Apply · ':'Issue · ';
}

export function grantCampaignGearStock(c:CampaignState,id:string):CampaignState{
 const e=c.equipmentEconomy;if(!e||!gearEligible(c,id)||(e.stock[id]??0)>=GEAR_STOCK_CAP)return c;
 const max=protectionLimit(id),protection=max?{...e.protection,[id]:[...(e.protection[id]??[]),max]}:e.protection;
 return {...c,equipmentEconomy:{...e,stock:{...e.stock,[id]:(e.stock[id]??0)+1},protection}};
}

export function gearCareerAuthorization(c:CampaignState,id:string){
 return id.startsWith('nvg:')?careerEquipmentAuthorization(c,'night-vision',id.slice(4)):
 id.startsWith('sidearm:')?careerEquipmentAuthorization(c,'secondary-model',id.slice(8)):
 careerEquipmentAuthorization(c,'equipment',id,EQUIPMENT_CATALOG[id]?.slot);
}
