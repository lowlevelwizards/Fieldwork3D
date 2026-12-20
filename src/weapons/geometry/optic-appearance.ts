/** Cosmetic housings for Fieldwork's standard optics. These are not separate
 * equipment items: compatibility, inventory and gameplay use the equipped ID. */
const reflexLooks=[
 {id:'reflex',label:'Open Reflex'},
 {id:'holo',label:'Holo'},
 {id:'holo-magnifier',label:'Holo + Magnifier'},
 {id:'tube-dot',label:'Tube Dot · 1×'}
] as const;
const scopeLooks=[
 {id:'compact-scope',label:'Compact Scope · 4× style'},
 {id:'long-scope',label:'Long Scope · 8× style'}
] as const;
export type OpticAppearance=typeof reflexLooks[number]['id']|typeof scopeLooks[number]['id'];
export function opticAppearanceChoices(opticId:string){
 return opticId==='optic-reflex'?reflexLooks:opticId==='optic-magnified'?scopeLooks:[];
}
/** Keep the implicit default out of old saves, and reject stale styles on swap. */
export function readOpticAppearance(opticId:string,value:unknown):OpticAppearance|undefined{
 return opticAppearanceChoices(opticId).slice(1).find(option=>option.id===value)?.id;
}
