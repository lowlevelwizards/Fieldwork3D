/** HA2: authored locomotion audition, sampled against existing foot contacts.
 * Local presentation offsets only. No world root, foot target, weapon, action
 * or scheduler authority. All clips compile once and use the HA1 sampler.
 */
import {compileBodyChoreography,sampleBodyContact,composeBodyLayer,
 type ActiveFootPhase,type BodyChannel,type BodyChoreography,type BodyPose}
 from './breach-body-choreography.ts';
import type {FootTarget} from './breach-footsteps.ts';

export type LocomotionFamily='relaxed'|'controlled'|'urgent'|'run'|
 'cautious'|'crouch'|'strafe'|'reverse'|'squeeze'|'loaded'|'injured';
export type LocomotionProfileInput=Readonly<{
 velocity:number;heading:number;travelYaw:number;
 gait?:'walk'|'run'|'pie'|'squeeze';posture:'stand'|'crouch';
 feet:readonly [FootTarget,FootTarget];injury:number;
 tension?:number;unarmed?:boolean;load?:number;blocked?:boolean;
 suppressed?:boolean;aim?:number;
}>;
const channels=['pelvisY','torsoForward','torsoSide','torsoYaw','chestLift',
 'headPitchCounter','headCounter','kneeLeftOutward','kneeRightOutward'] as const
 satisfies readonly BodyChannel[];
type KeyValues=readonly [number,number,number,number,number,number,number,number,number];
type PhasePeaks=Readonly<Record<ActiveFootPhase,KeyValues>>;
const phases=['unloading','swinging','landing','recovering'] as const;
const zero:KeyValues=[0,0,0,0,0,0,0,0,0];
const key=(values:KeyValues):BodyPose=>Object.fromEntries(
 channels.map((name,i)=>[name,values[i]]));
// Canonical left moving foot. Values are independent authored silhouettes,
// not speed-scaled copies. Negative torsoForward leans into travel.
// Pelvis requests only compress; final reach feasibility is checked in rig.
// Columns: hip down, chest lean/roll/yaw/lift, head pitch/roll, knee L/R guide.
const profiles:Readonly<Record<LocomotionFamily,PhasePeaks>>={
 relaxed:{
  unloading:[-.08,-.018,.027,-.045,.09,.012,-.017,.03,.06],
  swinging:[0,-.008,.043,-.075,.16,.008,-.026,.10,.04],
  landing:[-.42,.018,-.026,.045,-.17,-.012,.016,.10,.04],
  recovering:[-.10,.008,-.014,.023,-.05,-.006,.009,.04,.03]},
 controlled:{
  unloading:[-.14,-.030,.018,-.023,.07,.013,-.011,.07,.05],
  swinging:[0,-.020,.027,-.037,.10,.008,-.017,.10,.06],
  landing:[-.52,.012,-.019,.028,-.16,-.010,.012,.12,.05],
  recovering:[-.14,.006,-.010,.016,-.05,-.005,.006,.05,.04]},
 urgent:{
  unloading:[-.22,-.065,.024,-.038,.11,.022,-.015,.12,.07],
  swinging:[0,-.051,.035,-.055,.18,.020,-.022,.16,.08],
  landing:[-.76,-.017,-.028,.040,-.25,.009,.017,.18,.07],
  recovering:[-.20,-.028,-.012,.020,-.08,.012,.007,.08,.06]},
 run:{
  unloading:[-.36,-.100,.032,-.061,.16,.037,-.020,.16,.10],
  swinging:[0,-.092,.048,-.090,.26,.032,-.030,.24,.10],
  landing:[-1.08,-.042,-.040,.064,-.35,.017,.025,.25,.12],
  recovering:[-.28,-.052,-.019,.034,-.12,.020,.012,.12,.08]},
 cautious:{
  unloading:[-.14,-.020,.009,-.008,.035,.007,-.006,.06,.06],
  swinging:[0,-.016,.014,-.013,.045,.006,-.009,.08,.07],
  landing:[-.26,-.008,-.011,.010,-.075,.003,.007,.10,.06],
  recovering:[-.11,-.006,-.005,.006,-.035,.002,.003,.05,.04]},
 crouch:{
  unloading:[0,-.046,.015,-.012,.035,.016,-.009,.12,.15],
  swinging:[0,-.038,.021,-.021,.06,.014,-.013,.18,.16],
  landing:[0,-.025,-.017,.015,-.09,.009,.011,.20,.14],
  recovering:[0,-.012,-.008,.008,-.035,.005,.005,.10,.09]},
 strafe:{
  unloading:[-.19,-.005,.048,-.025,.035,.002,-.030,.14,.08],
  swinging:[0,0,.075,-.040,.05,0,-.046,.22,.09],
  landing:[-.48,.004,-.052,.030,-.13,-.002,.033,.18,.12],
  recovering:[-.12,.002,-.027,.015,-.04,-.001,.017,.09,.08]},
 reverse:{
  unloading:[-.18,.037,.016,.020,.035,-.013,-.010,.10,.08],
  swinging:[0,.047,.025,.030,.05,-.016,-.016,.15,.08],
  landing:[-.40,.026,-.018,-.022,-.12,-.009,.011,.17,.08],
  recovering:[-.13,.018,-.008,-.011,-.04,-.006,.005,.08,.06]},
 squeeze:{
  unloading:[-.06,-.012,.007,-.004,.015,.004,-.004,.02,.02],
  swinging:[0,-.010,.010,-.007,.025,.003,-.006,.03,.03],
  landing:[-.12,-.005,-.008,.006,-.040,.002,.005,.04,.03],
  recovering:[-.04,-.003,-.004,.003,-.02,.001,.002,.02,.02]},
 loaded:{
  unloading:[-.24,-.052,.019,-.016,.025,.018,-.012,.10,.08],
  swinging:[0,-.045,.028,-.026,.06,.016,-.017,.15,.09],
  landing:[-.66,-.031,-.024,.022,-.22,.011,.015,.18,.10],
  recovering:[-.24,-.026,-.012,.011,-.09,.009,.008,.09,.08]},
 injured:{
  unloading:[-.16,-.025,.020,-.015,.02,.012,-.012,.07,.08],
  swinging:[0,-.022,.030,-.024,.04,.010,-.019,.10,.09],
  landing:[-.44,-.017,-.025,.018,-.15,.006,.016,.11,.08],
  recovering:[-.18,-.012,-.012,.010,-.06,.004,.008,.06,.05]}
};
const families=Object.keys(profiles) as LocomotionFamily[];
const clips=Object.fromEntries(families.map(family=>[family,
 Object.fromEntries(phases.map(phase=>{
  const peak=profiles[family][phase];
  const early=phase==='landing'?.32:phase==='unloading'?.62:.48;
  const clip=compileBodyChoreography({version:1,
   format:'fieldwork-body-choreography',id:'ha2-'+family+'-'+phase,
   duration:1,mode:'additive',timing:{kind:'contact-phase',phase},
   mask:channels,keys:[{at:0,value:key(zero),ease:'smooth'},
    {at:early,value:key(peak),ease:'smooth'},
    {at:1,value:key(zero)}]});
  return [phase,clip];
 }))])) as Record<LocomotionFamily,Record<ActiveFootPhase,BodyChoreography>>;
const unit=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
const smooth=(v:number)=>{const t=unit(v);return t*t*(3-2*t);};
type FamilyWeights=Partial<Record<LocomotionFamily,number>>;
/** Continuous blend of direction and speed; semantic gait/posture override
 * remains caller-owned. Loaded/injured are style overlays, not new physics. */
export function locomotionFamilyWeights(p:LocomotionProfileInput):FamilyWeights{
 const w:FamilyWeights={};
 const blend=(family:LocomotionFamily,amount:number)=>{
  const a=unit(amount);
  if(a===0)return;
  for(const f of families)if(w[f]!==undefined)w[f]=w[f]!*(1-a);
  w[family]=(w[family]??0)+a;
 };
 w[p.unarmed?'relaxed':'controlled']=1;
 blend('urgent',smooth((p.velocity-38)/24));
 blend('run',p.gait==='run'?smooth((p.velocity-22)/30):0);
 const direction=p.travelYaw-p.heading;
 blend('reverse',smooth((-Math.cos(direction)-.20)/.65));
 blend('strafe',smooth((Math.abs(Math.sin(direction))-.28)/.62));
 blend('cautious',p.gait==='pie'?1:unit(p.tension??0)*.70);
 blend('crouch',p.posture==='crouch'?1:0);
 blend('loaded',unit(p.load??0)*.65);
 blend('injured',unit(p.injury/2)*.70);
 blend('squeeze',p.gait==='squeeze'?1:0);
 return w;
}
/** No phase clock, contact edits or retained state. Two active phases are
 * normalized to avoid double amplitude during a step handoff. */
export function sampleAuthoredLocomotion(p:LocomotionProfileInput):BodyPose{
 if(p.blocked||p.suppressed||!Number.isFinite(p.velocity)||
    !Number.isFinite(p.heading)||!Number.isFinite(p.travelYaw)||
    p.velocity<=1)return {};
 const gain=smooth((p.velocity-1)/14);
 const weights=locomotionFamilyWeights(p);
 const result:Partial<Record<BodyChannel,number>>={};
 let phaseWeight=0;
 for(const i of [0,1] as const){
  const foot=p.feet[i];
  if(foot.phase==='planted')continue;
  for(const family of families){
   const w=weights[family]??0;
   if(w<=0)continue;
   const clip=clips[family][foot.phase];
   if(!clip)continue;
   const layer=sampleBodyContact(clip,foot,i,w);
   if(!layer||layer.weight===0)continue;
   phaseWeight+=layer.weight;
   const sample=composeBodyLayer({},layer);
   for(const channel of channels)
    result[channel]=(result[channel]??0)+(sample[channel]??0);
  }
 }
 if(phaseWeight===0)return {};
 const upperGain=(1-unit(p.aim??0))*(1-.35*unit(p.tension??0));
 for(const c of channels){
  const lower=c==='pelvisY'||c.startsWith('knee');
  result[c]=(result[c]??0)*gain/Math.max(1,phaseWeight)*
   (lower?1:upperGain);
 }
 // Crouched and injured root calibration is already special; do not
 // introduce extra hip compression until HA3's lower-body validation.
 if(p.posture==='crouch'||p.injury>0)result.pelvisY=0;
 return result;
}
