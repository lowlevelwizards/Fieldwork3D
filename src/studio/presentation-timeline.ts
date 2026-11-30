import type {InspectionPoseId} from '../operator-inspection-poses.ts';
/** Presentation-only cue sequence. Absolute time and a stable cursor prevent
 * frame-rate dependence, repeated per-frame starts and queued hidden gestures. */
export const STUDIO_AMBIENT_CUES=[
 {kind:'look-left',duration:2.8,rest:8.2,pitch:.02,yaw:.20},
 {kind:'look-down',duration:2.9,rest:10.4,pitch:.13,yaw:-.06},
 {kind:'look-right',duration:3.1,rest:7.6,pitch:-.025,yaw:-.23},
 {kind:'rest',duration:3.0,rest:11.3,pitch:0,yaw:0},
 {kind:'look-up',duration:3.0,rest:9.1,pitch:-.11,yaw:.05},
 {kind:'look-down',duration:2.6,rest:12.0,pitch:.09,yaw:.09}
] as const;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
const period=STUDIO_AMBIENT_CUES.reduce((sum,c)=>sum+c.duration+c.rest,0);
export function sampleStudioAmbient(elapsed:number,enabled:boolean){
 const idle={kind:'rest',pitch:0,yaw:0};
 if(!enabled||!Number.isFinite(elapsed)||elapsed<4)return idle;
 let t=(elapsed-4)%period;
 for(const cue of STUDIO_AMBIENT_CUES){
  if(t<cue.duration){const envelope=smooth(t/.75)*smooth((cue.duration-t)/.85);return {kind:cue.kind,pitch:cue.pitch*envelope,yaw:cue.yaw*envelope};}
  t-=cue.duration;if(t<cue.rest)return idle;t-=cue.rest;
 }
 return idle;
}
const READY_SEQUENCE:readonly InspectionPoseId[]=['ready','low','high','low','ready','high','low'];
const READY_REST=[13,17,11,19,14,16,21] as const;
const WEAPON_SEQUENCE:readonly InspectionPoseId[]=['ready','sight','low','high','low','sight','ready','low'];
const WEAPON_REST=[4,2.8,9,5,8,2.6,4,11] as const;
export function nextStudioReadiness(current:InspectionPoseId,cursor:number,weaponContext=false){
 const sequence=weaponContext?WEAPON_SEQUENCE:READY_SEQUENCE,rest=weaponContext?WEAPON_REST:READY_REST;
 const i=Math.max(0,Math.floor(cursor))%sequence.length;
 const next=sequence[i]===current?(i+1)%sequence.length:i;
 return {pose:sequence[next],cursor:next+1,delay:rest[next]*1000};
}
/** A stopped or hidden timeline resumes from rest rather than replaying
 * missed gestures. Never moves the weapon, hands or skeleton independently. */
export function studioAmbientMayRun(active:boolean,feedback:boolean,moving:boolean,dragging:boolean){return active&&!feedback&&!moving&&!dragging;}
