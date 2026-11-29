import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {AppearanceGroup,AppearanceTab} from './appearance-model.ts';

/** Presentation ownership only. Domain choice IDs and authorization are unchanged. */
export function studioComponentOwner(slot:LoadoutSlot,group:AppearanceGroup):string{
 if(group.tab==='items')return group.id;
 if(slot==='head'){
  if(['face-wear','face-fabric','mask-construction','mask-body'].includes(group.id))return 'facewear';
  if(['goggle-position','frame-shape','eye-frame','eye-tint'].includes(group.id))return 'eyewear';
 }
 return 'equipment';
}
export function studioComponentGroups(groups:readonly AppearanceGroup[],slot:LoadoutSlot,component:string):AppearanceGroup[]{
 return groups.filter(g=>studioComponentOwner(slot,g)===component);
}
export function studioComponentTabs(groups:readonly AppearanceGroup[]):AppearanceTab[]{
 return ['items',...(['materials','details'] as const).filter(t=>groups.some(g=>g.tab===t&&g.choices.length>0))];
}
