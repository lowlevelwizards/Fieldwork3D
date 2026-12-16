import {equipmentProcurementProfile,comparisonProfile,isAppearanceEquipment} from '../../equipment-procurement-profile.ts';
import {quoteCampaignSupplyPurchase,type CampaignState} from '../../campaign-state.ts';
import {quoteCampaignSquadRefill} from '../../equipment-campaign-squad-refill.ts';
import {SUPPLY_OFFERS,type SupplyOfferKey} from '../../equipment-supply-offers.ts';
import {fieldQuantity,initialFieldInventory,FIELD_ITEMS} from '../../equipment-field-inventory.ts';
import {campaignCatalogDisposition} from '../../dispatch-campaign-selection.ts';
import {gearOfferings,quoteCampaignGearStock} from '../../campaign-gear-economy.ts';
import {catalogWeaponOfferings} from '../../campaign-weapon-procurement.ts';
import type {CampaignCatalogItem} from './visual-catalog.ts';
const keys=Object.keys(SUPPLY_OFFERS) as SupplyOfferKey[];
const labels:Record<SupplyOfferKey,string>={ammo:'Ammunition',medical:'Medical packs',flash:'Flashbangs',wedges:'Door wedges',smoke:'Smoke grenades',frag:'Frag grenades','door-charge':'Door charges','chem-light':'Chemlights'};
const fieldKey=(key:SupplyOfferKey)=>key==='flash'?'flashbang':key==='wedges'?'wedge':key;
export function projectSupply(c:CampaignState,carryMode?:'unified'){
 const refill=quoteCampaignSquadRefill(c,carryMode);
 const reservedFlash=c.operators.filter(o=>c.squadIds.includes(o.id)&&o.status!=='lost'&&o.status!=='retired').reduce((n,o)=>n+fieldQuantity(o.loadout.fieldInventory??initialFieldInventory(o.loadout),'flashbang'),0);
 const rows=keys.flatMap(key=>{
  const field=fieldKey(key);
  const authorization=key==='ammo'||key==='medical'?null:c.dispatchCareerProfile||c.command?campaignCatalogDisposition(c,'field',field):null;
  const count=c.supplies[key]??0;
  if(key!=='ammo'&&key!=='medical'&&((authorization&&authorization.state!=='available')||!FIELD_ITEMS[field as keyof typeof FIELD_ITEMS]?.usable)&&!count)return [];
  const wanted=key==='ammo'?refill.roundsWanted+(refill.secondary?.wanted??0):key==='medical'?refill.medicalWanted:key==='wedges'?refill.wedgesWanted:key==='flash'?0:refill.utilities?.[key]?.wanted??0;
  const issued=key==='ammo'?refill.cost.ammo:key==='medical'?refill.medicalIssued:key==='wedges'?refill.wedgesIssued:key==='flash'?0:refill.utilities?.[key]?.issued??0;
  const quote=quoteCampaignSupplyPurchase(c,key),short=Math.max(0,(key==='flash'?reservedFlash:wanted)-count);
  return [{key,label:labels[key],count,wanted,issued,short,reserved:key==='flash'?reservedFlash:0,quote,asset:key==='ammo'||key==='medical'?key:'field:'+field}];
 });
 const shortageCost=rows.reduce((sum,r)=>sum+Math.ceil(r.short/r.quote.quantity)*r.quote.cost,0);
 return {refill,rows,shortageCost,needs:rows.filter(r=>r.wanted>0),shortages:rows.filter(r=>r.short>0)};
}
export function projectArmory(c:CampaignState,actions:{buyWeapon:(id:string)=>void;buyGear?:(id:string)=>void}):CampaignCatalogItem[]{
 const members=c.operators.filter(o=>c.squadIds.includes(o.id));
 const comparisons=(id:string)=>members.map(member=>({name:member.callsign,profile:()=>comparisonProfile(id,member)}));
 return [
 ...catalogWeaponOfferings(c).map(q=>{const a=campaignCatalogDisposition(c,'weapon-preset',q.presetId);return {id:'weapon:'+q.presetId,name:q.name,category:'Long guns',asset:'weapon:'+q.presetId,stock:q.stock,issued:q.issued,authorized:a.state==='available',unlock:a.required??null,price:q.priceLabel,reason:q.authorization,enabled:q.canPurchase,unlockLabel:c.dispatchAuthorizations||c.command?a.reason:undefined,profile:()=>equipmentProcurementProfile('weapon:'+q.presetId),comparisons:comparisons('weapon:'+q.presetId),purchase:()=>actions.buyWeapon(q.presetId)};}),
 ...gearOfferings(c).map(q=>{const a=campaignCatalogDisposition(c,q.id.startsWith('sidearm:')?'secondary-model':q.id.startsWith('nvg:')?'night-vision':'equipment',q.id.startsWith('sidearm:')?q.id.slice(8):q.id.startsWith('nvg:')?q.id.slice(4):q.id);return {id:q.id,name:q.name,category:q.id.startsWith('sidearm:')?'Sidearms':q.id.startsWith('nvg:')?'Night vision':q.id.startsWith('armor-')||q.id.startsWith('head-')?'Protection':q.id.startsWith('medical-')?'Medical':q.id.startsWith('utility-')?'Tools':'Equipment',asset:q.id.startsWith('sidearm:')?q.id:q.id.startsWith('nvg:')?undefined:'gear:'+q.id,stock:q.stock,issued:q.issued,authorized:a.state==='available',unlock:a.required??null,price:q.price+' CR',reason:a.state!=='available'?a.reason:c.activeContractId?'Finish current deployment':!c.equipmentEconomy?'Equipment economy unavailable':q.stock>=64?'HQ stock at capacity':q.price>c.funds?'Insufficient funds':!q.eligible?'Unavailable for issue':'Authorized for purchase',condition:q.condition,enabled:!!actions.buyGear&&quoteCampaignGearStock(c,q.id).ok,unlockLabel:c.dispatchAuthorizations||c.command?a.reason:undefined,profile:()=>equipmentProcurementProfile(q.id),appearanceOnly:isAppearanceEquipment(q.id),comparisons:comparisons(q.id),confirmInHandler:true,purchase:()=>actions.buyGear?.(q.id)};})
 ].filter(q=>(q.authorized||q.unlock!==null||q.stock+q.issued>0)&&(!('appearanceOnly' in q)||!q.appearanceOnly||q.stock+q.issued>0));
}
