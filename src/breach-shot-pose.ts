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
