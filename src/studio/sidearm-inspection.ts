import type {OperatorPose} from '../breach-operator-animation-contract.ts';
export type StudioSidearmFrame=Pick<OperatorPose,'labPistolStance'|'labPistolStanceBlend'|'labPistolPitch'|'aimBlend'>;
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
/** Visual presentation only. Uses existing canonical sidearm pose inputs,
 * starts/ends at the existing low pose, without changing held item state. */
export function sampleStudioSidearmInspection(elapsed:number):StudioSidearmFrame|null{
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>=4)return null;
 const w=smooth(elapsed/1.1)*smooth((4-elapsed)/1.1);
 return {labPistolStance:'low',labPistolStanceBlend:1-w,labPistolPitch:.10*w,aimBlend:.14*w};
}
