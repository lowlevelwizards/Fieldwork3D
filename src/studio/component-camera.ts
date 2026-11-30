import type {PreviewCarryLocation} from '../equipment-preview-carry-focus.ts';
import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {EquipmentPreviewFocus} from '../equipment-preview.ts';
export type StudioComponentFrame=Readonly<{key:string;area:EquipmentPreviewFocus;height:number;span:number;width:number;azimuth:number;headOffset?:number;anchor?:'hands';rise:number}>;
/** Prefer the last explicit edit only while it still exists in the current group. */
export function studioDetailCameraChoice(choices:readonly {id:string;selected:boolean;disabled?:boolean}[],remembered=''):string{
 if(remembered&&choices.some(c=>c.id===remembered&&!c.disabled))return remembered;
 return choices.find(c=>c.selected&&!c.disabled)?.id??'';
}
/** Relative crops are presentation-only. Head anchor is the actual posed head joint. */
export function studioComponentFrame(slot:LoadoutSlot,component='equipment',detail='',choice=''):StudioComponentFrame{
 const f=(key:string,area:EquipmentPreviewFocus,height:number,span:number,width:number,azimuth=.72,rise=.12,headOffset?:number):StudioComponentFrame=>({key,area,height,span,width,azimuth,rise,headOffset});
 if(slot==='head'){
  const rear=choice==='counterweight'||choice==='battery'||(detail==='helmet-goggles'&&choice==='rear');
  const side=detail==='helmet-structure'&&choice==='rails'||detail==='helmet-camera-side'||detail==='helmet-light-side'||component==='headset';
  const top=/concealment|slits|scrim|net/.test(detail);
  const front=component==='facewear'||component==='eyewear'||choice==='shroud'||detail==='identity-skin'||detail==='helmet-goggles'&&choice==='front';
  const direction=rear?'rear':side?'side':top?'top':front?'front':'three-quarter';
  const angle=rear?Math.PI+.4:side?(choice==='left'?-Math.PI/2:Math.PI/2):front?0:.72;
  const offset=component==='facewear'?-1.5:2;
  return f('head:'+component+':'+direction,'head',.85,component==='facewear'?.49:.40,.34,angle,top?.65:.12,offset);
 }
 if(slot==='primary'&&component==='secondary')return f('sidearm','weapon',.56,.62,.66,1.0);
 if(slot==='feet')return f('feet','legs',.10,.30,.40);
 if(slot==='legs'&&component==='knees')return f('knees','legs',.25,.36,.45);
 if(slot==='legs')return f('legs','legs',.27,.65,.48);
 if(slot==='hands'&&component==='wrist')return {...f('wrist','torso',.50,.42,.52,1.0,.22),anchor:'hands'};
 if(slot==='hands')return {...f('hands','torso',.50,.48,.58,1.0,.22),anchor:'hands'};
 if(slot==='backpack')return f('pack','back',.60,.72,.63,Math.PI+.45);
 if(slot==='belt'||slot==='medical'||slot==='utility'||slot==='tactical')return f(slot,'belt',.45,.50,.66);
 if(slot==='top'||slot==='armor'||slot==='rig')return f(slot,'torso',.63,.66,.70);
 return f('weapon','weapon',.53,.92,1);
}

/** Carry markers are separate visual contexts; keep inventory authority untouched. */
export function studioCarryComponentFrame(location:PreviewCarryLocation):StudioComponentFrame{
 const profiles:Record<PreviewCarryLocation,{height:number;span:number;width:number;azimuth:number}>={rig:{height:.62,span:.68,width:.70,azimuth:.72},armor:{height:.68,span:.70,width:.72,azimuth:.55},belt:{height:.45,span:.58,width:.72,azimuth:.72},pocket:{height:.34,span:.62,width:.62,azimuth:1.15},backpack:{height:.60,span:.76,width:.70,azimuth:Math.PI+.45}};
 return {key:'carry:'+location,area:'carry',rise:.12,...profiles[location]};
}
