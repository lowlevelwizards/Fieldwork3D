import type {GlockRecipe} from '../../arsenal/glock-saved-builds.ts';
import {createCatalogCard} from './visual-catalog.ts';
import {uiNode as node} from '../dom-elements.ts';
export const SIDEARM_VARIANTS={
 finish:[['factory','Factory'],['black','Black'],['coyote','Coyote']],
 optic:[['none','Iron sights'],['micro','Micro red dot']],
 light:[['none','No light'],['compact','Compact light']]
} as const;
export type SidearmAccessorySlot=keyof typeof SIDEARM_VARIANTS;
export function sidearmVariants(recipe:GlockRecipe,slot:SidearmAccessorySlot){
 return SIDEARM_VARIANTS[slot].map(([id,name])=>({id,name,recipe:{...recipe,customization:{...recipe.customization,[slot]:id}} as GlockRecipe}));
}
export function createAttachmentChoice(spec:{name:string;asset?:string;owner?:string;status:string;reason:string;stats?:string;label:string;aria:string;enabled:boolean;selected:boolean;commit:()=>void}){
 const {tile,preview}=createCatalogCard({name:spec.name,asset:spec.asset,owner:spec.asset?spec.owner:undefined});
 tile.classList.add('campaign-cp-attachment-card');tile.dataset.status=spec.status;
 preview.classList.add('campaign-cp-attachment-preview');
 tile.append(node('small','campaign-catalog-status',spec.reason));
 if(spec.stats)tile.append(node('small','campaign-note',spec.stats));
 const action=node('button','',spec.label);action.type='button';action.disabled=!spec.enabled;
 action.setAttribute('aria-label',spec.aria);action.setAttribute('aria-pressed',String(spec.selected));
 action.addEventListener('click',()=>{if(!action.disabled)spec.commit();});tile.append(action);
 return {tile,preview,action};
}
