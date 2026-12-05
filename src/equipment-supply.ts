import {FIELD_ITEMS} from './equipment-field-inventory.ts';
/** Equipment 12: bounded, deterministic issue of finite flash inventory.
 * The default legacy mission limit is two; explicit physical issue may set a larger bounded mission limit.
 * Unthrown inventory stays in the campaign; only executed throws cost stock.
 */
export function allocateFlashSupply(need:readonly number[],stock:number,limit=2):number[]{
 let remaining=Math.max(0,Math.min(Math.floor(Number.isFinite(stock)?stock:0),
  Math.floor(Number.isFinite(limit)?Math.max(0,limit):0)));
 return need.map(value=>{
  const wanted=Math.max(0,Math.min(FIELD_ITEMS.flashbang.maxPerOperator,Math.floor(Number.isFinite(value)?value:0)));
  const assigned=Math.min(wanted,remaining);
  remaining-=assigned;
  return assigned;
 });
}
export const clampFlashUse=(used:unknown):number=>
 typeof used==='number'&&Number.isFinite(used)?
  Math.max(0,Math.min(32,Math.floor(used))):0;
