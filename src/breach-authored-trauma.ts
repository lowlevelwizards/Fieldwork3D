/** HA10: presentation-only trauma requests. Existing wound facts, fall
 * direction, duration, clearance and casualty ownership remain authoritative. */
import type {WoundRegion,FallPose} from './breach-wounds.ts';
import type {FootTarget} from './breach-footsteps.ts';
export type TraumaEvidence=Readonly<{
 injury:number;region?:WoundRegion;age?:number;severity?:number;
 heading:number;hitYaw?:number;speed:number;feet?:readonly [FootTarget,FootTarget];
 down:boolean;downProgress:number;fall?:FallPose;clearance?:number;
 flash?:boolean;aim?:number;firing?:boolean;exclusive?:boolean;transport?:boolean;
 surrender?:boolean;
}>;
export type TraumaExpression=Readonly<{
 compression:number;supportWeight:number;headPitch:number;headRoll:number;
 kneeForward:readonly [number,number];kneeOutward:readonly [number,number];
 guard:number;fallChestRoll:number;fallHeadPitch:number;
}>;
const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const pulse=(n:number)=>{const t=unit(n);return t===0||t===1?0:Math.sin(Math.PI*t)**2;};
const zero:TraumaExpression=Object.freeze({compression:0,supportWeight:0,
 headPitch:0,headRoll:0,kneeForward:[0,0] as const,kneeOutward:[0,0] as const,
 guard:0,fallChestRoll:0,fallHeadPitch:0});
export function traumaExpression(p:TraumaEvidence):TraumaExpression{
 if(p.transport||p.surrender||!Number.isFinite(p.heading)||!Number.isFinite(p.speed))return zero;
 if(p.down){
  const t=unit(p.downProgress),settle=pulse(t),space=unit(p.clearance??1);
  if(settle===0||space===0)return zero;
  const sign=p.fall==='left'?-1:p.fall==='right'?1:0;
  return {...zero,fallChestRoll:sign*.075*settle*space,
   fallHeadPitch:(p.fall==='back'?-.06:.075)*settle*space};
 }
 if(p.firing||p.exclusive)return zero;
 const aim=1-unit(p.aim??0),age=p.age??100;
 const impact=pulse(age/.5)*unit((p.severity??1)/2);
 const yaw=Number.isFinite(p.hitYaw)?p.hitYaw!:p.heading;
 const side=Math.sin(yaw-p.heading);
 const injury=unit(p.injury/2),guard=p.region!=='leg'&&injury>0?
  pulse(age/1.1)*aim:0;
 const leg=p.region==='leg'?injury:0;
 // Hit direction is not a recorded left/right wound location. Use it only
 // as a transient visual bias; never infer a permanently injured leg.
 const bias=side*impact,move=smooth(p.speed/15);
 const grounded=!!p.feet?.every(f=>f.contact&&f.phase==='planted');
 const kneeForward:[number,number]=[0,0],kneeOutward:[number,number]=[0,0];
 for(const i of [0,1] as const){
  const f=p.feet?.[i],phase=f&&f.phase!=='planted'?pulse(f.progress??0):0;
  const local=(i===0?-1:1)*bias;
  kneeForward[i]=leg*move*phase*(.18+.08*local)*aim;
  kneeOutward[i]=leg*move*phase*(.09+.04*local)*aim;
 }
 return {compression:grounded?(.23*impact+.10*leg)*aim:0,
  supportWeight:grounded?.10*impact*aim:0,
  headPitch:(.035*injury+.065*impact+(p.flash?.045:0))*aim,
  headRoll:side*.07*impact*aim,kneeForward,kneeOutward,guard,
  fallChestRoll:0,fallHeadPitch:0};
}
