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

/** Stylized visual identity, independent of simulation and stock. */
export function utilityVisualProfile(item:ThrowableItem){
 return item==='smoke'?{x:.94,y:1.12,z:.94,color:0x9ba9a8}:
  item==='frag'?{x:1.10,y:.65,z:1.10,color:0x687b55}:
  {x:1,y:1,z:1,color:0x879184};
}
