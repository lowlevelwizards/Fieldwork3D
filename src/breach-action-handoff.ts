/** Read existing game action clocks at the fixed step or replay time.
 * The motor/inventory still move actors and items; the rig still places
 * hands. This is their shared veto on combat reclaiming an occupied hand.
 * No timer or saved copy of LOOK/WATCH: the authored order keeps ownership.
 */
import type {TeamActor} from './breach-game.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import {physicalContactWeight} from './breach-physical-contact-anchor.ts';
import {doorGripWeight} from './breach-pose-door-hand.ts';
import {BODY_CONTACT_DURATION,GLASS_BASH_DURATION} from './breach-contact-reactions.ts';

export const THROW_HAND_SECONDS=.70;
export const DOOR_HAND_SECONDS=1.12;
export const KICK_POSE_SECONDS=.76;
export const inActionWindow=(age:number,duration:number)=>age>=0&&age<duration;

type DoorWindow=Partial<Pick<TeamActor,'lastDoorId'|'lastDoorAt'|'lastDoorMethod'|'doorHandContact'>>;
export function doorHandoffOwner(a:DoorWindow,now:number):'door'|'kick'|null{
 const grip=a.doorHandContact;
 if(grip&&(grip.releasedAt===null||doorGripWeight(grip,now)>0))return 'door';
 const kick=a.lastDoorMethod==='kick';
 if(a.lastDoorId&&inActionWindow(now-(a.lastDoorAt??-Infinity),kick?KICK_POSE_SECONDS:DOOR_HAND_SECONDS))
   return kick?'kick':'door';
 return null;
}

type ActionOwner='down'|'reload'|'medical'|'traverse'|'transport'|'switch'|
 'restow'|'kick'|'door'|'tool'|'equipment'|'free';
export function settledActionSidearm(a:TeamActor):boolean{
 return (a.side==='blue'||a.suspectRearmedSecondary===true)&&
  !!a.equipment?.secondary?.weapon&&a.secondarySwitch?.active==='secondary'&&
  a.secondarySwitch.desired==='secondary'&&a.secondarySwitch.fraction>=1;
}
export function actorActionOwner(a:TeamActor,now:number,armedDrag:boolean):ActionOwner{
 if(!activeCombatant(a))return 'down';
 if(a.reload>0||a.secondaryReload)return 'reload';
 if(a.treatmentActive||a.plan[0]?.kind==='treat')return 'medical';
 if(a.traversal||a.squeeze)return 'traverse';
 if(a.transportContact||a.carriedById||a.carryingId&&!armedDrag||
    !a.carryingId&&a.plan[0]?.kind==='evacuate'&&a.plan[0].transportArmed)return 'transport';
 const order=a.plan[0],sw=a.secondarySwitch;
 if(a.retentionHolstering||a.primaryPlacement&&
   (a.primaryPlacement.kind==='place'||a.primaryPlacement.kind==='retrieve'||
    a.primaryPlacement.point&&a.primaryPlacement.elapsed<.48)||
    !armedDrag&&a.retentionTransition&&(a.retentionTransition.weight>0||a.retentionTransition.desired))
   return 'restow';
 if(order?.kind==='switch-weapon'||sw&&
   (sw.fraction>0||sw.active!==sw.desired)&&!settledActionSidearm(a))return 'switch';
 const c=a.physicalContact;
 if(c&&(c.releasedAt===null||physicalContactWeight(c,now)>0)){
   if(c.intent==='tool')return 'tool';
   if(c.intent==='door'||c.intent==='covering'||c.intent==='environment')return 'door';
 }
 const door=doorHandoffOwner(a,now);
 if(door)return door;
 if(inActionWindow(now-a.lastThrowAt,THROW_HAND_SECONDS)||
   a.lastBashRole==='glass'&&inActionWindow(now-a.lastBashAt,GLASS_BASH_DURATION)||
   a.lastBashRole==='push'&&inActionWindow(now-a.lastBashAt,BODY_CONTACT_DURATION))return 'equipment';
 // Approach is not hand contact. Only a running motor action can borrow it.
 // Door queues and sensors also use actionTimer. Only the committed
 // door pose or live contact above can own the hands for a door order.
 if(order&&a.activeNode===order.id&&a.actionTimer>0){
   if(order.kind==='tool')return 'tool';
   if(order.kind==='flash'||order.kind==='interact')return 'equipment';
 }
 return 'free';
}

export function isArmedDragPatient(a:TeamActor,p:{id:string;carriedById?:string|null;transportMode?:string|null}):boolean{
 return p.id===a.carryingId&&p.carriedById===a.id&&p.transportMode==='drag'&&
   a.transportArmed===true&&settledActionSidearm(a);
}
export function hasArmedDrag(a:TeamActor,people:readonly Parameters<typeof isArmedDragPatient>[1][]):boolean{
 return people.some(p=>isArmedDragPatient(a,p));
}
