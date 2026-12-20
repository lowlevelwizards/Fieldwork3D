import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {AppearanceGroup,AppearanceTab} from './appearance-model.ts';

/** Presentation ownership only. Domain choice IDs and authorization are unchanged. */
export function studioComponentOwner(slot:LoadoutSlot,group:AppearanceGroup):string{
 if(group.tab==='items')return group.id;
 if(slot==='head'){
  if(group.id.startsWith('identity-'))return 'identity';
  if(['face-wear','face-fabric','mask-construction','mask-body'].includes(group.id))return 'facewear';
  if(group.id.startsWith('headset-'))return 'headset';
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

/** Named groups preserve authored setting IDs and only expose available sections. */
export function studioHelmetDetailSection(id:string):string{
 if(id.startsWith('identity-'))return 'Identity';
 if(/^(helmet-cut|m56-shell|beret-drape|helmet-tilt)$/.test(id))return 'Shell & fit';
 if(/cover|slits|concealment|scrim|net/.test(id))return 'Cover & concealment';
 if(/strap|retention|band|webbing/.test(id))return 'Retention';
 if(/goggle|sleeve/.test(id))return 'Goggles';
 if(/structure|addons|camera-side|light-side/.test(id))return 'Mounts & accessories';
 return 'Other';
}
export function studioHelmetDetailSections(groups:readonly AppearanceGroup[]):Map<string,AppearanceGroup[]>{
 const sections=new Map<string,AppearanceGroup[]>();
 for(const group of groups){const section=studioHelmetDetailSection(group.id);const entries=sections.get(section)??[];entries.push(group);sections.set(section,entries);}
 return sections;
}
