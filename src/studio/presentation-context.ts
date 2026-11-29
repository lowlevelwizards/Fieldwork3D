import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {InspectionPoseId} from '../operator-inspection-poses.ts';
/** Presentation-only context. Never changes the stored operator or game stance. */
export function studioContextPose(slot:LoadoutSlot|null):InspectionPoseId{
 return slot==='armor'||slot==='rig'||slot==='belt'?'high':'low';
}

/** Short, non-accumulating equipment seat and gaze envelopes. All offsets
 * return to exact zero. The live pose owner applies them to canonical values. */
export function studioEquipEnvelope(elapsed:number){
 const t=Math.max(0,elapsed),seat=Math.min(1,t/.34);
 const pop=seat===1?0:Math.cos(seat*Math.PI*2.5)*(1-seat)**2;
 const smooth=(x:number)=>{const n=Math.max(0,Math.min(1,x));return n*n*(3-2*n);};
 const gaze=smooth(t/.22)*(1-smooth((t-.58)/.48));
 return {pop,gaze,done:t>=1.06};
}
