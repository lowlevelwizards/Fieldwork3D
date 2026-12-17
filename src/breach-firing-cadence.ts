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

/** Spacing between committed Fieldwork rounds; use the existing burst count
 * and cooldown, not a queued burst. Each following shot reacquires permission
 * and repeats the same physical clearance checks. */
export const CADENCE_GROUP_WINDOW=.48;
const unit=(x:number)=>Math.max(0,Math.min(1,x));
export function followupSeconds(input:{
 base:number;range:number;optimalRange:number;mode:'point'|'ads';
 platform:'pistol'|'carbine'|'smg'|'rifle'|'shotgun';
 handling:number;recoilControl:number;recoil:number;stability:number;
 burstCount:number;moving:boolean;enemy:boolean;
}):number{
 const {base,range,optimalRange,platform,mode,burstCount,moving,enemy}=input;
 const skill=.35*unit(input.handling)+.65*unit(input.recoilControl);
 const recoil=unit(input.recoil),settled=unit(input.stability);
 const minBase=base*(enemy?1.30:1);
 const near=unit(1-range/Math.min(110,optimalRange*.62));
 const strain=recoil*(1.12-skill*.45)+(1-settled)*.10+(moving?.10:0);
 if(platform==='shotgun')return minBase*(1+Math.max(0,strain-.17)*.32);
 const shortGroup=mode==='point'&&near>.25;
 const pair=!shortGroup&&range<=optimalRange*.72&&skill>=.58&&recoil<.19;
 if(shortGroup){
  const maxGroup=platform==='carbine'||platform==='smg'?(near>.48?5:3):3;
  const group=Math.max(2,Math.min(maxGroup,Math.round(2+skill*near*5-strain*4)));
  if(burstCount<group&&strain<.37)
   return Math.max(minBase*.38,minBase*(.82-near*.45-skill*.20+strain*.68));
  return Math.max(CADENCE_GROUP_WINDOW+.025,minBase*(1+strain*.65));
 }
 if(pair&&burstCount<2)
  return minBase*(.73+strain*.55);
 const distance=unit((range/Math.max(1,optimalRange)-.55)*.83);
 const deliberate=minBase*(.94+distance*.24+strain*.54+(1-skill)*.10);
 return pair?Math.max(CADENCE_GROUP_WINDOW+.025,deliberate):deliberate;
}
