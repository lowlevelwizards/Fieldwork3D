/** HA12: paired visual expression driven by existing transport samples.
 * The shared patient frame, contact anchors, simulation ownership and
 * transfer duration remain exactly unchanged. */
import type {TransportPatientPose} from './breach-transport-patient-pose.ts';
import type {TransportContact} from './breach-transport-contact.ts';
import type {LoadedTransportPose} from './breach-loaded-carrier-pose.ts';
const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const wave=(n:number)=>Math.sin(Math.PI*unit(n))**2;
export function carrierExpression(load:LoadedTransportPose|undefined,
 contact:TransportContact|undefined,speed:number){
 const t=contact?unit(contact.elapsed/Math.max(.01,contact.duration)):0;
 const transfer=contact?wave(t):0;
 const weight=load?1-unit(load.releaseWeight??0):0;
 const motion=Number.isFinite(load?.patientPose?.motion)?load!.patientPose!.motion:0;
 const mode=load?.mode??contact?.mode;
 return {headPitch:(mode==='drag'?.055:.035)*weight+
  .075*transfer,headRoll:mode==='carry'?.025*motion*weight:0,
  elbowDrop:.32*weight+.18*transfer,
  elbowOutward:(mode==='carry'?.28:.15)*weight,
  moving:unit(speed/24)};
}
export function patientExpression(p:TransportPatientPose){
 const w=p.mode==='carry'?smooth(p.drape??1):1-smooth(p.release);
 const motion=Number.isFinite(p.motion)?Math.max(-1,Math.min(1,p.motion)):0;
 return {weight:w,headPitch:(p.mode==='carry'?.065:.035)*w,
  headRoll:.04*motion*w,
  // Only free limb bend preferences are modified, never the actual
  // shoulder/thigh contact surfaces or ankle/wrist endpoints.
  elbowDrop:.4*w,elbowSway:.2*motion*w,
  kneeForward:.3*motion*w,kneeOutward:.12*w};
}
