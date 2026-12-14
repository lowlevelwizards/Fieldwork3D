import {shieldIsHeld} from './breach-shield-state.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
/** WR8: fixed-step retention gate after physical contact validation. */
import {prepareGroundedPrimary} from './breach-grounded-primary.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {readSlingKind} from './breach-weapon-retention.ts';
import {initialRetentionTransition,requestRetentionTransition,advanceRetentionTransition,
 retentionTransitionSettled} from './breach-weapon-retention-transition.ts';
import {requestSecondarySwitch,advanceSecondarySwitch,initialSecondarySwitch} from './secondary-switching.ts';
export function beginRetentionTick(a:TeamActor,dt:number){
 a.retentionHolstering=false;
 if(a.health<=0||a.surrendered){a.retentionTransition=undefined;return;}
 if(!a.retentionTransition)return;
 const sling=readSlingKind(a.weaponConfiguration?.slots.sling);
 const next=advanceRetentionTransition(a.retentionTransition,dt,sling);
 a.retentionTransition=next.mode||next.desired?{...next,desired:a.carryingId?next.desired:null}:undefined;
}
export function retentionBusy(a:Pick<TeamActor,'retentionTransition'>){
 return !!a.retentionTransition&&(a.retentionTransition.weight>0||!!a.retentionTransition.desired);
}
/** Remember only an actually drawn pistol, and only for the temporary action. */
const redrawAfter=new WeakMap<TeamActor,number>();
export function restoreTemporarySidearm(a:TeamActor,dt:number):boolean{
 const order=redrawAfter.get(a);if(order===undefined)return false;
 const n=a.plan?.[0];
 if(a.health<=0||a.surrendered||!a.equipment?.secondary?.weapon||n?.kind==='switch-weapon'){redrawAfter.delete(a);return false;}
 if(n?.id===order||a.carryingId||a.transportContact||a.treatmentActive||a.traversal||a.reload>0||a.secondaryReload||a.primaryPlacement&&(a.primaryPlacement.kind==='place'||a.primaryPlacement.kind==='retrieve'||a.primaryPlacement.elapsed<.48)||retentionBusy(a)||shieldIsHeld(a.shieldState))return false;
 const primary=hasIssuedPrimary(a.equipment);
 const sw=a.secondarySwitch??initialSecondarySwitch(primary,true);
 a.secondarySwitch=advanceSecondarySwitch(requestSecondarySwitch(sw,'secondary',a.equipment.secondary,true,primary).state,dt,a.equipment.secondary,true,primary);
 a.retentionHolstering=true;a.velocity=0;a.aim=0;
 if(a.secondarySwitch.fraction>=1)redrawAfter.delete(a);
 return true;
}
export function prepareHandsFree(a:TeamActor,dt:number,s?:Session):boolean{
 const order=a.plan?.[0];
 if(order&&a.secondarySwitch?.active==='secondary'&&a.secondarySwitch.fraction>=1)redrawAfter.set(a,order.id);
 // No primary switch or temporary firearm placement for a pistol-only actor.
 if(!hasIssuedPrimary(a.equipment)){
  if(a.secondaryReload)return false;
  a.retentionHolstering=true;a.aim=0;a.velocity=0;
  const sw=a.secondarySwitch??initialSecondarySwitch(false,true);
  if(sw.fraction>0||sw.desired==='secondary'){
   a.secondarySwitch=advanceSecondarySwitch(requestSecondarySwitch(sw,'holstered',a.equipment?.secondary,true,false).state,dt,a.equipment?.secondary,true,false);
   return a.secondarySwitch.fraction<=0;
  }
  return true;
 }
 const sling=readSlingKind(a.weaponConfiguration?.slots.sling);
 if(sling==='none'){
  if(!s)return true;
  if(a.reload>0||a.secondaryReload)return false;
  const sw=a.secondarySwitch??initialSecondarySwitch();
  if(sw.fraction>0){
   const request=requestSecondarySwitch(sw,'primary',a.equipment?.secondary);
   a.retentionHolstering=true;
  a.secondarySwitch=advanceSecondarySwitch(request.state,dt,a.equipment?.secondary);
   a.velocity=0;a.aim=0;return false;
  }
  return prepareGroundedPrimary(s,a,dt);
 }
 a.velocity=0;a.aim=0;
 if(a.reload>0||a.secondaryReload)return false;
 const mode='front-slung';
 a.retentionTransition=requestRetentionTransition(a.retentionTransition??initialRetentionTransition(),mode,sling);
 const sw=a.secondarySwitch??initialSecondarySwitch();
 if(sw.fraction>0){
  const request=requestSecondarySwitch(sw,'primary',a.equipment?.secondary);
  a.retentionHolstering=true;
  a.secondarySwitch=advanceSecondarySwitch(request.state,dt,a.equipment?.secondary);
  return false;
 }
 return retentionTransitionSettled(a.retentionTransition);
}

/** Armed drag reserves one hand for the existing sidearm state machine. */
export function prepareArmedTransport(a:TeamActor,dt:number,s:Session):boolean{
 if(!a.equipment?.secondary?.weapon||a.secondaryReload||a.reload>0)return false;
 const primary=hasIssuedPrimary(a.equipment);
 if(primary&&readSlingKind(a.weaponConfiguration?.slots.sling)==='none'&&!prepareGroundedPrimary(s,a,dt))return false;
 const sw=a.secondarySwitch??initialSecondarySwitch(primary,true);
 const requested=requestSecondarySwitch(sw,'secondary',a.equipment.secondary,true,primary);
 if(!requested.accepted)return false;
 a.secondarySwitch=advanceSecondarySwitch(requested.state,dt,a.equipment.secondary,true,primary);
 a.velocity=0;a.aim=0;
 return a.secondarySwitch.active==='secondary'&&a.secondarySwitch.fraction>=1;
}
