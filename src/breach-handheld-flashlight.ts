/** C5 fixed-step flashlight ownership. The issued utility slot is not a
 * second world inventory; an owner-bound drop suppresses held emission until
 * the same physical item is recovered. */
import type {Pt} from './breach-core.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {handheldLightHeld,portableLightFitted,primaryLightHeld} from './equipment-weapon-light-operations.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {shieldIsHeld} from './breach-shield-state.ts';
export const FLASHLIGHT_RECOVERY_REACH=24;
export function dropHandheldFlashlight(s:Session,a:TeamActor):boolean{
 if(a.droppedFlashlight||!handheldLightHeld(a,s.seconds))return false;
 a.droppedFlashlight={p:{...a.p},heading:a.heading,on:true};
 a.weaponLightOn=false;
 s.illuminationRevision=(s.illuminationRevision??0)+1;
 return true;
}
export function canRetrieveHandheldFlashlight(s:Session,a:TeamActor,from:Pt,observed:(p:Pt)=>boolean):boolean{
 const item=a.droppedFlashlight;
 return !!item&&a.side==='blue'&&a.health>0&&!a.surrendered&&!a.restrained&&
  portableLightFitted(a)&&!a.carryingId&&!a.carriedById&&!a.treatmentActive&&!a.traversal&&!a.squeeze&&
  !primaryLightHeld(a)&&!shieldIsHeld(a.shieldState)&&
  Math.hypot(from.x-item.p.x,from.y-item.p.y)<=FLASHLIGHT_RECOVERY_REACH&&observed(item.p)&&
  sweptBodyClear(from,item.p,s.doors,1.5,sessionWorldGeometry(s));
}
export function retrieveHandheldFlashlight(s:Session,a:TeamActor,observed:(p:Pt)=>boolean):boolean{
 if(!canRetrieveHandheldFlashlight(s,a,a.p,observed))return false;
 a.weaponLightOn=a.droppedFlashlight!.on;a.droppedFlashlight=null;
 s.illuminationRevision=(s.illuminationRevision??0)+1;
 return true;
}
