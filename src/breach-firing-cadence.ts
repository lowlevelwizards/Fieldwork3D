/** Single auditable acquisition clock for ballistic truth and presentation.
 * Pure: aim readiness still accumulates in fixed-step simulation time.
 */
export function acquisitionSeconds(input:{
 base:number;moving:boolean;skillFactor:number;enemy:boolean;
 attachmentFactor:number;cautious:boolean;range?:number;
}):number{
 const {base,moving,skillFactor,enemy,attachmentFactor,cautious}=input;
 // Independent of whether the observer can see the subject. Longer-range
 // target alignment needs a steadier sight picture, without a new LOS cap.
 const excess=Math.max(0,(input.range??0)-140);
 const rangeScale=1+Math.min(.85,excess/660*.34);
 return Math.max(.05,base*(moving?1.8:1)*skillFactor*
   (enemy?1.65:1)*attachmentFactor*rangeScale+(cautious?.12:0));
}

/** One cooldown and one count of committed shots, never a queued sequence.
 * A gap longer than this starts a fresh group. The guard band keeps cadence
 * classification stable when the cooldown lands between fixed ticks. */
export const CADENCE_GROUP_WINDOW=.48;
const RESET_GAP=CADENCE_GROUP_WINDOW+.025;
const unit=(x:number)=>Math.max(0,Math.min(1,x));

export type FiringRhythm='single'|'pair'|'burst'|'sustained';
type FollowupInput={
 base:number;range:number;optimalRange:number;mode:'point'|'ads';
 platform:'pistol'|'carbine'|'smg'|'rifle'|'shotgun';
 handling:number;recoilControl:number;recoil:number;stability:number;
 burstCount:number;moving:boolean;enemy:boolean;suppression?:number;
};

export function firingRhythm(input:FollowupInput):{rhythm:FiringRhythm;seconds:number}{
 const {base,range,optimalRange,platform,mode,burstCount,moving,enemy}=input;
 const skill=.35*unit(input.handling)+.65*unit(input.recoilControl);
 const recoil=unit(input.recoil),settled=unit(input.stability);
 const minBase=base*(enemy?1.30:1);
 const pressure=unit(input.suppression??0);
 const near=unit(1-range/Math.min(110,optimalRange*.62));
 const strain=recoil*(1.12-skill*.45)+(1-settled)*.10+
   (moving?.10:0)+pressure*.16;
 if(platform==='shotgun')return {rhythm:'single',
   seconds:minBase*(1+Math.max(0,strain-.17)*.32)};

 const automatic=platform==='carbine'||platform==='smg';
 const allowCloseGroup=mode==='point'&&near>.25&&strain<.36&&pressure<.68;
 // Fast strings need both a compact automatic profile and a stable enough
 // firing position. Re-evaluate after every round: strain can end it early.
 const sustained=allowCloseGroup&&automatic&&!moving&&near>.52&&skill>=.72&&
   strain<.24&&pressure<.30;
 const pair=allowCloseGroup||(!moving&&range<=optimalRange*.78&&
   skill>=.55&&strain<.19&&pressure<.55);
 const rhythm:FiringRhythm=sustained?'sustained':
   (allowCloseGroup&&automatic?'burst':pair?'pair':'single');
 const limit=rhythm==='sustained'?5:rhythm==='burst'?3:rhythm==='pair'?2:1;
 if(burstCount<limit){
  const scale=rhythm==='sustained'?.58-near*.25-skill*.14+strain*.55:
    rhythm==='burst'?.82-near*.45-skill*.20+strain*.68:
    allowCloseGroup?.82-near*.45-skill*.20+strain*.68:.73+strain*.55;
  return {rhythm,seconds:Math.min(CADENCE_GROUP_WINDOW-.04,
    Math.max(minBase*.38,minBase*scale))};
 }
 const distance=unit((range/Math.max(1,optimalRange)-.55)*.83);
 const deliberate=minBase*(.94+distance*.24+strain*.54+(1-skill)*.10);
 // Reset after a complete group. Far sighted singles take a deliberate
 // settling gap, not a disguised rapid string on the fastest platforms.
 if(rhythm==='single'&&burstCount<=1&&range<=Math.max(170,optimalRange*.95)&&!(mode==='point'&&near>.25))
  return {rhythm,seconds:deliberate};
 const pause=rhythm==='sustained'?minBase*(1.55+strain):
   rhythm==='burst'?minBase*(1.15+strain):deliberate;
 return {rhythm,seconds:Math.max(RESET_GAP+(rhythm==='single'?distance*.10:0),pause)};
}
