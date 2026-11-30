/** HA6: visual handling continuity helpers. No weapon or action authority.
 * All bend requests are evaluated by the existing single arm IK owner. */
import * as THREE from 'three';
import {continuousElbowPole} from './breach-unified-upper-body.ts';
const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
/** Rotate the preferred bend around the current shoulder/wrist axis.
 * Never lerp solved elbows or mutate the source/destination vectors.
 * Endpoints remain the original preferred poles. */
export function handlingBendGuide(shoulder:THREE.Vector3,wrist:THREE.Vector3,
 from:THREE.Vector3,to:THREE.Vector3,side:-1|1,phase:number):THREE.Vector3{
 const t=unit(phase);
 if(t===0)return from.clone();
 if(t===1)return to.clone();
 return continuousElbowPole(shoulder,wrist,shoulder.clone().add(from),
  shoulder.clone().add(to),side,t);
}
/** For a stowed primary, restore the existing anatomical rest shoulder
 * at the handoff, then blend toward the pistol's shoulder. Reject a
 * correction that would make the same requested wrist less reachable. */
export function handoffShoulder(shoulder:THREE.Vector3,source:THREE.Vector3,
 wrist:THREE.Vector3,phase:number):THREE.Vector3{
 const t=unit(phase);
 if(t===1)return shoulder;
 const candidate=source.clone().lerp(shoulder,t);
 const allowed=Math.max(19.92,shoulder.distanceTo(wrist));
 return candidate.distanceTo(wrist)<=allowed+1e-7?candidate:shoulder;
}
export function handoffPalmYaw(from:number,to:number,phase:number):number{
 if(!Number.isFinite(from)||!Number.isFinite(to))return 0;
 const t=unit(phase);
 if(t===0)return from;if(t===1)return to;
 return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*t;
}
/** Visual bridges cannot claim an action-owned or active shot pose. */
export function handlingContinuityAllowed(p:Readonly<{
 firing?:boolean;aiming?:boolean;down?:boolean;surrender?:boolean;
 actionOwned?:boolean;unarmed?:boolean;deterministic?:boolean;
}>):boolean{
 return !p.firing&&!p.aiming&&!p.down&&!p.surrender&&!p.actionOwned&&!p.unarmed;
}
