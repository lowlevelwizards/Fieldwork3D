import type {OutfitterChoiceOption} from '../ui/outfitter-choice-sources.ts';
/** Display order only; legacy IDs, pack capacity and authorization are untouched. */
export const STUDIO_BACKPACK_ORDER=['backpack-none','backpack-hydration','backpack-panel','backpack-medical','backpack-comms','backpack-day','backpack-assault','backpack-expedition','backpack-field','backpack-civilian'] as const;
export function orderStudioBackpacks<T extends {option:OutfitterChoiceOption}>(cards:readonly T[],_current:string):T[]{
 const physical=(c:T)=>c.option.dataset?.physicalId??c.option.value;
 const rank=(c:T)=>{const i=STUDIO_BACKPACK_ORDER.findIndex(id=>id===physical(c));return i<0?STUDIO_BACKPACK_ORDER.length:i;};
 return [...cards].sort((a,b)=>rank(a)-rank(b));
}
