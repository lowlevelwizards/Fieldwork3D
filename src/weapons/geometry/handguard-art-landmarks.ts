/** Existing local visual handguard spans; no assembly or mount dependencies. */
export const AR_HANDGUARD_START=3.55;
export function arHandguardEnd(id:string):number{
 const long=['ar-triangle','ar-round','ar-m5-rail','ar-pri-tube'].includes(id);
 const short=['ar-compact-rail','ar-risii'].includes(id);
 const retro=id==='ar-car15-ribbed'||id==='ar-733-ribbed';
 return id==='ar-pri-tube'?15.70:id==='ar-risii'?13.38:
 id==='ar-733-ribbed'?11.05:long?14.1:retro?11.8:short?15.05:12.2;
}
export const akHandguardStart=(receiver:string)=>receiver==='akcompact'?3.05:3.50;
