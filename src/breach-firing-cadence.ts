import {normalizedShootingSkill} from './breach-skills.ts';
import {clampUnit,type WeaponCondition} from './breach-combat-handling.ts';

/** Single auditable acquisition clock for ballistic truth and presentation.
 * Pure: aim readiness still accumulates in fixed-step simulation time.
 */
export function acquisitionSeconds(input:{
 base:number;moving:boolean;skillFactor:number;enemy:boolean;
 attachmentFactor:number;cautious:boolean;range?:number;condition?:WeaponCondition;
}):number{
 const {base,moving,skillFactor,enemy,attachmentFactor,cautious}=input;
 // Independent of whether the observer can see the subject. Longer-range
 // target alignment needs a steadier sight picture, without a new LOS cap.
 const excess=Math.max(0,(input.range??0)-140);
 const rangeScale=1+Math.min(.85,excess/660*.34);
 const conditionScale=input.condition?
   1+Math.min(.78,input.condition.disturbance*1.07):(moving?1.8:1);
 return Math.max(.05,base*conditionScale*skillFactor*
   (enemy?1.65:1)*attachmentFactor*rangeScale+(cautious?.12:0));
}

/** One cooldown and one count of committed shots, never a queued sequence.
 * A gap longer than this starts a fresh group. The guard band keeps cadence
 * classification stable when the cooldown lands between fixed ticks. */
export const CADENCE_GROUP_WINDOW=.48;
const RESET_GAP=CADENCE_GROUP_WINDOW+.025;
const unit=clampUnit;

/** Game balance only: share a service-rifle rhythm by catalog feed without
 * changing ammo, receiver compatibility, damage, or the base fire-rate stat. */
export function serviceRifleCadence(feed:string|undefined,marksmanOrSupport=false):boolean{
 return !marksmanOrSupport&&(feed==='stanag'||feed==='ak545'||feed==='hk556'||
   feed==='fnc556'||feed==='g36poly556'||feed==='ak762');
}

export type FiringRhythm='single'|'pair'|'burst'|'sustained';
type FollowupInput={
 base:number;range:number;optimalRange:number;mode:'point'|'ads';
 platform:'pistol'|'carbine'|'smg'|'rifle'|'shotgun';
 handling:number;recoilControl:number;recoil:number;stability:number;
 burstCount:number;enemy:boolean;condition:WeaponCondition;serviceRifle?:boolean;
};

export function firingRhythm(input:FollowupInput):{rhythm:FiringRhythm;seconds:number;resetGroup?:boolean}{
 const {base,range,optimalRange,platform,mode,burstCount,enemy,condition}=input;
 const skill=.35*normalizedShootingSkill(input.handling)+.65*normalizedShootingSkill(input.recoilControl);
 const recoil=unit(input.recoil),settled=unit(input.stability);
 const minBase=base*(enemy?1.30:1);
 const near=unit(1-range/Math.min(110,optimalRange*.62));
 // The shared state already carries prior disturbance. Use the larger of
 // present disturbance or accumulated instability; don't add both again.
 const strain=Math.max(recoil*.87+(1-settled)*.12,condition.disturbance*.38);
 if(platform==='shotgun')return {rhythm:'single',
   seconds:minBase*(1+Math.max(0,strain-.17)*.32)};

 const compact=platform==='carbine'||platform==='smg';
 const burstCapable=compact||(platform==='rifle'&&input.serviceRifle===true);
 const allowCloseGroup=mode==='point'&&near>.25&&strain<.36&&condition.disturbance<.72;
 // Fast strings need both a compact automatic profile and a stable enough
 // firing position. Re-evaluate after every round: strain can end it early.
 const sustained=allowCloseGroup&&compact&&near>.52&&skill>=.72&&
   strain<.24&&condition.disturbance<.20;
 const pair=allowCloseGroup||(range<=optimalRange*.88&&
   skill>=.43&&strain<.26&&condition.disturbance<.35);
 const rhythm:FiringRhythm=sustained?'sustained':
   (allowCloseGroup&&burstCapable?'burst':pair?'pair':'single');
 const limit=rhythm==='sustained'?5:rhythm==='burst'?3:rhythm==='pair'?2:1;
 if(burstCount<limit){
  const scale=rhythm==='sustained'?.58-near*.25-skill*.14+strain*.55:
    rhythm==='burst'?.82-near*.45-skill*.20+strain*.68:
    allowCloseGroup?.82-near*.45-skill*.20+strain*.68:.59+strain*.49;
  return {rhythm,seconds:Math.min(CADENCE_GROUP_WINDOW-.04,
    Math.max(minBase*.33,minBase*scale*.91))};
 }
 const distance=unit((range/Math.max(1,optimalRange)-.55)*.83);
 const deliberate=minBase*(.78+distance*.40+strain*.54+(1-skill)*.10);
 // Reset after a complete group. Far sighted singles take a deliberate
 // settling gap, not a disguised rapid string on the fastest platforms.
 if(rhythm==='single'&&burstCount<=1&&range<=Math.max(170,optimalRange*.95)&&!(mode==='point'&&near>.25))
  return {rhythm,seconds:deliberate};
 const pause=rhythm==='sustained'?minBase*(1.55+strain):
   rhythm==='burst'?minBase*(1.15+strain):deliberate;
 const reset=Math.max(RESET_GAP+(rhythm==='single'?distance*.10:0),pause);
 // A committed close contact can start a fresh group before the normal
 // elapsed-time boundary. Loss of control blends back to deliberate pacing.
 // Reset the group explicitly: otherwise a shorter gap keeps the previous
 // count alive and every subsequent shot winds up stuck in the reset branch.
 const urgency=allowCloseGroup&&rhythm!=='single'?
   unit((99-range)/49)*unit(1-condition.disturbance/.46)*unit((.37-strain)/.21):0;
 if(urgency>0){
  const quick=Math.max(base*.78,.30+(1-skill)*.09+strain*.11)*(enemy?1.30:1);
  return {rhythm,seconds:reset-Math.max(0,reset-quick)*urgency,resetGroup:true};
 }
 return {rhythm,seconds:reset};
}
