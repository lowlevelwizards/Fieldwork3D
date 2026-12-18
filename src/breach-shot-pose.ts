import type {ShotEvent} from './breach-game.ts';

export type HeldShotPose=Readonly<{
 x:number;y:number;z:number;yaw:number;pitch:number;weight:number;
}>;

/** Read only disclosed shot evidence; live and replay use the same clock. */
export function heldShotPose(shot:ShotEvent,duration:number):HeldShotPose|undefined{
 const {start,age,shotYaw:yaw,muzzleHeight:y,rayPitch:pitch}=shot;
 if(yaw===undefined||pitch===undefined||y===undefined||
    ![start.x,start.y,age,yaw,y,pitch,duration].every(Number.isFinite)||
    Math.abs(pitch)>Math.PI/2||age<0||age>=duration)return undefined;
 const hold=Math.min(1/60,duration/2);
 const t=Math.max(0,(age-hold)/(duration-hold));
 return {x:start.x,y,z:start.y,yaw,pitch,weight:1-t*t*(3-2*t)};
}

/** Shared presentation tail. The existing flash/ignition fit remains
 * authoritative during the flash. This is a local pitch accent, not a
 * new shot, target lock, recoil stat or ballistic state. */
export const HELD_RECOVERY_TAIL=.17;
export function heldRecoveryPitch(age:number,flashDuration:number):number{
 if(!Number.isFinite(age)||!Number.isFinite(flashDuration)||flashDuration<=0)return 0;
 const elapsed=age-flashDuration;
 if(elapsed<=0||elapsed>=HELD_RECOVERY_TAIL)return 0;
 const smooth=(t:number)=>t*t*(3-2*t);
 const peak=.036;
 return .045*(elapsed<peak?smooth(elapsed/peak):
  1-smooth((elapsed-peak)/(HELD_RECOVERY_TAIL-peak)));
}

/** Modern archives carry the actual world muzzle; old archives lacking a
 * height retain their original rig-socket fallback. No target is inferred. */
export function recordedFlashOrigin(shot:ShotEvent):Readonly<{x:number;y:number;z:number}>|undefined{
 const {x,y:z}=shot.start,y=shot.muzzleHeight;
 if(y===undefined||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return undefined;
 return {x,y,z};
}
