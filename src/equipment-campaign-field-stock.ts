import {careerFieldAllowed} from './dispatch-career-equipment.ts';
/** L2.13 F5.2 — finite HQ stock authority for non-flash field pieces.
 *
 * Campaign's saved operator loadout is the only actual carried inventory.
 * A restock layout is merely a player-authored desired *future placement*
 * (never spendable stock). Campaign's supplies own the unissued wedge/cuff
 * reserve, just as the existing ammo and medical resources do.
 *
 * A move between pouches costs zero; a removed item is returned to HQ;
 * every newly equipped physical piece debits exactly one HQ unit.
 */
import type {CampaignState,CampaignOperator} from './campaign-state.ts';
import {quoteUnifiedPreparation} from './equipment-unified-preparation.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {FIELD_ITEMS,FIELD_CARRY_LOCATIONS,fieldQuantity,initialFieldInventory,
 fieldCarryReport,readFieldInventory,type FieldInventory,type FieldItemId,
 type FieldCarryLocation} from './equipment-field-inventory.ts';

export const FIELD_STOCK_LIMIT=1000;
export const FIELD_STOCK_PACKS={
 wedges:{quantity:4,price:100,name:'4 DOOR WEDGES'},
 cuffs:{quantity:6,price:90,name:'6 FLEX CUFF PAIRS'}
} as const;
export type FieldStockKey='wedges'|'cuffs';
export type FieldStockQuote=
 |{ok:true;stock:CampaignState['supplies'];wedgesIssued:number;cuffsIssued:number;
   wedgesReturned:number;cuffsReturned:number}
 |{ok:false;reason:string};

const inventory=(kit:EquipmentLoadout)=>
 kit.fieldInventory??initialFieldInventory(kit);
const count=(kit:EquipmentLoadout,id:FieldItemId)=>
 fieldQuantity(inventory(kit),id);
const integer=(x:number)=>Number.isInteger(x)&&x>=0;
// Restraint is a universal operator action. Keep the persisted HQ cuffs
// field for old saves, but never issue, spend or restock it again.
const ids=[['wedge','wedges']] as const;

/** Net stock changes are one atomic transaction, never two sequential ones.
 * Both acquisition AND return routes must use this same quote.
 */
export function quoteCampaignFieldStockChange(c:CampaignState,
 before:EquipmentLoadout,after:EquipmentLoadout):FieldStockQuote{
 if((after.fieldInventory??initialFieldInventory(after)).stacks.some(row=>row.quantity>0&&!careerFieldAllowed(c,row.itemId)))return {ok:false,reason:'FIELD ITEM NOT AUTHORIZED'};
 const stock={...c.supplies};
 let wedgesIssued=0,cuffsIssued=0,wedgesReturned=0,cuffsReturned=0;
 for(const [id,key] of ids){
  const previous=count(before,id),desired=count(after,id);
  const delta=desired-previous,current=stock[key];
  if(!integer(current)||current>FIELD_STOCK_LIMIT)
   return {ok:false,reason:'INVALID HQ '+key.toUpperCase()+' STOCK'};
  if(delta>current)return {ok:false,reason:'INSUFFICIENT HQ '+key.toUpperCase()};
  if(current-delta>FIELD_STOCK_LIMIT)
   return {ok:false,reason:'HQ '+key.toUpperCase()+' STOCK FULL'};
  stock[key]=current-delta;
  if(key==='wedges'){
   wedgesIssued=Math.max(0,delta);wedgesReturned=Math.max(0,-delta);
  }else{
   cuffsIssued=Math.max(0,delta);cuffsReturned=Math.max(0,-delta);
  }
 }
 for(const key of ['smoke','frag','door-charge','chem-light'] as const){
  const delta=count(after,key)-count(before,key),current=stock[key]??0;
  if(!integer(current)||current>FIELD_STOCK_LIMIT||delta>current||current-delta>FIELD_STOCK_LIMIT)
   return {ok:false,reason:'INSUFFICIENT OR INVALID HQ '+key.toUpperCase()+' STOCK'};
  if(delta!==0){if(!FIELD_ITEMS[key].usable)return {ok:false,reason:'UTILITY UNAVAILABLE'};stock[key]=current-delta;}
 }
 return {ok:true,stock,wedgesIssued,cuffsIssued,
  wedgesReturned,cuffsReturned};
}

export function fieldRestockPreference(kit:EquipmentLoadout):FieldInventory{
 const value=inventory(kit);
 return {version:1,stacks:value.stacks.map(item=>({...item}))};
}
export function sanitizedFieldRestockPreference(
 raw:unknown,kit:EquipmentLoadout):FieldInventory|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||
  (raw as FieldInventory).version!==1||
  !Array.isArray((raw as FieldInventory).stacks))return undefined;
 const parsed=readFieldInventory(raw,kit);
 // A future intended placement is subject to all physical/capacity checks
 // when it is issued, not to historical current magazine availability.
 return {version:1,stacks:parsed.stacks.map(item=>({...item}))};
}

export type FieldRefillQuote={
 result:CampaignState;
 wedgesWanted:number;wedgesIssued:number;wedgesShort:number;
 cuffsWanted:number;cuffsIssued:number;cuffsShort:number;
 /** Insufficient pouch capacity can block an issue even with HQ stock. */
 blockedByCarry:boolean;
 utilities?:Record<'smoke'|'frag'|'door-charge'|'chem-light',{wanted:number;issued:number;short:number}>;
};
function desiredLocations(target:FieldInventory,
 id:FieldItemId):FieldCarryLocation[]{
 const preferred:FieldCarryLocation[]=[];
 for(const row of target.stacks){
  if(row.itemId!==id)continue;
  for(let n=0;n<row.quantity;n++)preferred.push(row.location);
 }
 return preferred;
}
function addOne(kit:EquipmentLoadout,
 magazines:CampaignOperator['magazines'],existing:FieldInventory,
 id:FieldItemId,where:FieldCarryLocation,unified=false):FieldInventory|null{
 const candidate:FieldInventory={version:1,stacks:existing.stacks.map(s=>({...s}))};
 const row=candidate.stacks.find(s=>s.itemId===id&&s.location===where);
 if(row)row.quantity++;
 else candidate.stacks.push({itemId:id,quantity:1,location:where});
 return unified||fieldCarryReport(kit,magazines,candidate).valid?candidate:null;
}
/** Only restores an explicitly remembered/issued layout. Old saves without a
 * prior issued preference are not assigned speculative restraints or wedges.
 */
export function replenishCampaignFieldPieces(c:CampaignState,id:string,carryMode?:'unified'):FieldRefillQuote{
 const member=c.operators.find(o=>o.id===id&&
  o.status!=='lost'&&o.status!=='retired');
 const noChange=()=>({result:c,wedgesWanted:0,wedgesIssued:0,wedgesShort:0,
  cuffsWanted:0,cuffsIssued:0,cuffsShort:0,blockedByCarry:false});
 if(!member||c.activeContractId)return noChange();
 const target=member.fieldRestockLayout??fieldRestockPreference(member.loadout);
 let next=inventory(member.loadout),nextKit=member.loadout,nextMagazines=member.magazines;
 const tryPlace=(kind:FieldItemId,where:FieldCarryLocation):FieldInventory|null=>{
  const candidate=addOne(nextKit,nextMagazines,next,kind,where,carryMode==='unified');
  if(!candidate)return null;
  if(carryMode!=='unified')return candidate;
  const fit=quoteUnifiedPreparation({...member,loadout:nextKit,magazines:nextMagazines},{kind:'field',inventory:candidate});
  if(!fit.ok||!fit.kit.fieldInventory)return null;
  nextKit=fit.kit;nextMagazines=fit.magazines;return fit.kit.fieldInventory;
 };
 let stock={...c.supplies};
 let wedgesWanted=0,cuffsWanted=0,wedgesIssued=0,cuffsIssued=0;
 let blockedByCarry=false;
 for(const [kind,key] of ids){
  if(!careerFieldAllowed(c,kind))continue;
  const current=fieldQuantity(next,kind);
  const locations=desiredLocations(target,kind);
  const wanted=Math.max(0,locations.length-current);
  if(key==='wedges')wedgesWanted=wanted;else cuffsWanted=wanted;
  for(let i=0;i<wanted&&stock[key]>0;i++){
   const best=locations[Math.min(current+i,locations.length-1)];
   const choices=[best,...FIELD_CARRY_LOCATIONS].filter((loc,j,arr)=>
    arr.indexOf(loc)===j&&FIELD_ITEMS[kind].locations.includes(loc));
   let placed:FieldInventory|null=null;
   for(const location of choices){
    placed=tryPlace(kind,location);
    if(placed)break;
   }
   if(!placed){blockedByCarry=true;break;}
   next=placed;
   stock={...stock,[key]:stock[key]-1};
   if(key==='wedges')wedgesIssued++;else cuffsIssued++;
  }
 }
 const utilities={smoke:{wanted:0,issued:0,short:0},frag:{wanted:0,issued:0,short:0},'door-charge':{wanted:0,issued:0,short:0},'chem-light':{wanted:0,issued:0,short:0}};
 for(const item of ['smoke','frag','door-charge','chem-light'] as const){
  if(!careerFieldAllowed(c,item))continue;
  const q=utilities[item],current=fieldQuantity(next,item),locations=desiredLocations(target,item);
  q.wanted=Math.max(0,locations.length-current);
  for(let i=0;i<q.wanted&&(stock[item]??0)>0;i++){
   const choices=[locations[current+i],...FIELD_CARRY_LOCATIONS].filter((loc,j,arr)=>arr.indexOf(loc)===j&&FIELD_ITEMS[item].locations.includes(loc));
   let placed:FieldInventory|null=null;
   for(const location of choices){placed=tryPlace(item,location);if(placed)break;}
   if(!placed){blockedByCarry=true;break;}
   next=placed;stock={...stock,[item]:(stock[item]??0)-1};q.issued++;
  }
  q.short=q.wanted-q.issued;
 }
 const utilityQuote=utilities.smoke.wanted||utilities.frag.wanted||utilities['door-charge'].wanted||utilities['chem-light'].wanted?{utilities}:{};
 if(wedgesIssued===0&&cuffsIssued===0&&!utilities.smoke.issued&&!utilities.frag.issued&&!utilities['door-charge'].issued&&!utilities['chem-light'].issued)
  return {result:c,wedgesWanted,wedgesIssued,wedgesShort:wedgesWanted,
   cuffsWanted,cuffsIssued,cuffsShort:cuffsWanted,blockedByCarry,...utilityQuote};
 const updated:CampaignState={...c,supplies:stock,
  operators:c.operators.map(o=>o.id===id?{...o,loadout:{
   ...nextKit,fieldInventory:next},...(carryMode==='unified'?{magazines:nextMagazines}:{})}:o)};
 return {result:updated,wedgesWanted,wedgesIssued,
  wedgesShort:wedgesWanted-wedgesIssued,
  cuffsWanted,cuffsIssued,cuffsShort:cuffsWanted-cuffsIssued,
  blockedByCarry,...utilityQuote};
}
