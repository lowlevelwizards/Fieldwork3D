import {careerSupplyPrice} from './dispatch-career-economy.ts';
import {careerEquipmentAuthorization} from './dispatch-career-equipment.ts';
import type {CampaignState} from './campaign-state.ts';
import {FIELD_ITEMS} from './equipment-field-inventory.ts';
import {FIELD_STOCK_LIMIT,FIELD_STOCK_PACKS} from './equipment-campaign-field-stock.ts';
/** Keep the current game prices until paired balance evidence warrants tuning. */
export const SUPPLY_OFFERS={
 ammo:{name:'60 ROUNDS',quantity:60,price:120,limit:Number.MAX_SAFE_INTEGER},
 medical:{name:'MEDICAL KIT',quantity:1,price:170,limit:Number.MAX_SAFE_INTEGER},
 flash:{name:'2 FLASHBANGS',quantity:2,price:150,limit:FIELD_STOCK_LIMIT},
 wedges:{...FIELD_STOCK_PACKS.wedges,limit:FIELD_STOCK_LIMIT},
 smoke:{name:'2 SMOKE GRENADES',quantity:2,price:150,limit:FIELD_STOCK_LIMIT},
 frag:{name:'2 FRAG GRENADES',quantity:2,price:150,limit:FIELD_STOCK_LIMIT},
 'door-charge':{name:'2 DOOR CHARGES',quantity:2,price:150,limit:FIELD_STOCK_LIMIT},
 'chem-light':{name:'2 CHEMLIGHTS',quantity:2,price:50,limit:FIELD_STOCK_LIMIT}
} as const;
export type SupplyOfferKey=keyof typeof SUPPLY_OFFERS;
export function supplyOfferQuote(c:CampaignState,key:SupplyOfferKey,unlimited:boolean){
 const offer=SUPPLY_OFFERS[key],current=c.supplies[key]??0;
 // Provisional credit balance for the finite-reserve economy. Legacy offers
 // remain unchanged. Replenishment should compete with equipment upgrades.
 const modernPrices:Partial<Record<SupplyOfferKey,number>>={ammo:55,medical:85,flash:80,smoke:80,frag:95,'door-charge':95,'chem-light':35};
 const cost=unlimited?0:careerSupplyPrice(c,key,c.equipmentEconomy?modernPrices[key]??offer.price:offer.price);
 const authorization=key==='ammo'||key==='medical'?null:careerEquipmentAuthorization(c,'field',key==='flash'?'flashbang':key==='wedges'?'wedge':key);
 const reason=c.activeContractId?'Unavailable during an active deployment':
  authorization&&!authorization.allowed?authorization.reason:
  key in FIELD_ITEMS&&!FIELD_ITEMS[key as keyof typeof FIELD_ITEMS].usable?'Equipment not available':
  !Number.isSafeInteger(current)||current<0?'Invalid HQ stock':
  current>offer.limit-offer.quantity?'Reserve at capacity':
  !Number.isFinite(c.funds)||c.funds<cost&&cost>0?'Insufficient campaign funds':null;
 return {ok:reason===null,reason,cost,quantity:offer.quantity,current,name:offer.name};
}
