/** Read-only preparation presentation, never stock or equipment authority. */
import {FIELD_ITEMS,FIELD_ITEM_IDS,type FieldItemId} from '../equipment-field-inventory.ts';
export const operationalFieldItems=()=>FIELD_ITEM_IDS.filter(id=>FIELD_ITEMS[id].usable);
export const futureFieldItems=()=>FIELD_ITEM_IDS.filter(id=>!FIELD_ITEMS[id].usable&&id!=='zip-tie');
export function fieldItemEligible(id:FieldItemId,utility:string):boolean{
 return FIELD_ITEMS[id].usable&&(id!=='wedge'||utility==='utility-wedge');
}
export function fieldIssueLimit(id:FieldItemId,current:number,limits:{maxFlash?:number;maxWedges?:number;maxSmoke?:number;maxFrag?:number;maxCharges?:number;maxMarkers?:number}):number{
 const cap=FIELD_ITEMS[id].maxPerOperator;
 // Flash allowance is a total reservation. Wedge stock is unissued HQ stock;
 // the pieces already carried must not be deducted a second time.
 const stock=id==='flashbang'?Math.max(0,limits.maxFlash??cap):
   id==='wedge'?current+Math.max(0,limits.maxWedges??cap):
   id==='smoke'?current+Math.max(0,limits.maxSmoke??cap):
   id==='frag'?current+Math.max(0,limits.maxFrag??cap):id==='door-charge'?current+Math.max(0,limits.maxCharges??cap):id==='chem-light'?current+Math.max(0,limits.maxMarkers??cap):cap;
 return Math.min(cap,stock);
}
