/** Fictional utility identities. A missing item on an old FLASH order is
 * interpreted as the original flashbang. Unknown identities fail closed. */
export type ThrowableItem='flashbang'|'smoke'|'frag';
export const THROWABLE_ITEMS=['flashbang','smoke','frag'] as const;
export function throwableItem(value:unknown):ThrowableItem|null{
 return value===undefined?'flashbang':value==='flashbang'||value==='smoke'||value==='frag'?value:null;
}
export function throwableLabel(item:ThrowableItem):string{
 return item==='flashbang'?'FLASH':item==='smoke'?'SMOKE':'FRAG';
}
