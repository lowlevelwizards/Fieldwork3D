/** AI perception-to-intent and posture reconciliation. This never peeks
 * at unseen actors; the calling decision phase supplies only confirmed targets.
 */
import {sessionWorldGeometry} from './breach-world-context.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {bestBelief} from './breach-awareness.ts';
import {chooseAiIntent,hasRecentSound} from './breach-ai-policy.ts';
import {chooseCombatAction} from './breach-ai-combat.ts';
import {directionalCoverFrom} from './breach-cover-direction.ts';
import {settledEnemyPosture} from './breach-ai-posture.ts';
import {assessFireLane} from './breach-fire-safety.ts';
import {aimHeight,eyeHeight,coverImpactFraction} from './breach-cover-height.ts';
export function reconcileEnemyIntent(s:Session,a:TeamActor,visibleCount:number):void{
 // An inspected area is still remembered, but exhausted evidence cannot
 // restart the same task. A newer observation can legitimately reopen it.
 const exhaustedAt=a.suspicion.searchExhaustedAt;
 const belief=bestBelief(a.awareness,Math.max(exhaustedAt,s.seconds-24));
 const recentNoise=a.lastNoiseAt>exhaustedAt&&
   hasRecentSound(s.seconds,a.lastNoiseAt);
  if(visibleCount===0)a.combatChoice=chooseCombatAction({
    visible:false,remembered:!!belief,ammunition:a.magazine,
    laneClear:false,suppression:a.suppression,morale:a.morale,temperament:a.personality});
  a.intent=chooseAiIntent(a.intent,{
    visible:visibleCount>0,hasBelief:!!belief,recentSound:recentNoise,
    suppression:a.suppression,morale:a.morale,
    temperament:a.personality},s.seconds);
  if(visibleCount===0){
    // The controller owns an active search destination. A remembered
    // estimate is evidence, not an instruction to restart that search.
    // Fresh visual, acoustic or delivered report evidence interrupts it
    // explicitly in the decision controller.
    if(a.alert==='investigating'&&a.searchOrigin&&a.contact)return;
    // While committed to a validated route, keep its destination rather
    // than replacing it with the earlier uncertain estimate each tick.
    if(a.alert==='investigating'&&a.contact&&a.nav.length)return;
    if(belief&&belief.lastAt>=s.seconds-24)
      a.contact={...belief.estimate};
    else if(!recentNoise){
      a.contact=null;a.heard=null;a.contacted=false;
      if(a.alert==='investigating')a.alert='idle';
      // Defensive postures may linger after contact, but cease indefinite
      // armed-cover alert when the evidence and suppression have truly faded.
      if(a.alert==='cover'&&a.suspicion.stage==='unaware'&&
         a.suppression<.08&&!a.retreatPoint){
        a.alert='idle';a.defense=null;
      }
    }
  }

}
export function reconcileEnemyPosture(s:Session,a:TeamActor,
 visible:readonly TeamActor[]):void{
 const threat=visible[0]?.p??a.heard??a.contact??a.watch;
 const world=sessionWorldGeometry(s);
 const {walls,cover}=world;
  let desiredPosture=a.posture;
  if(threat&&a.velocity<15&&
    directionalCoverFrom(threat,a.p,cover).crouched&&
    (a.suppression>.26||a.personality==='cautious'||
     a.alert==='cover'||a.combatChoice==='hold'))
    desiredPosture='crouch';
  else if(a.velocity>20||a.suppression<.12||a.alert==='engaging')
    desiredPosture='stand';
  // An unsuppressed observer should not duck below the very approach
  // their position was selected to see. Real pressure can still pin them.
  if(desiredPosture==='crouch'&&!visible.length&&a.alert==='cover'&&
     a.defense&&a.watch&&a.suppression<.26&&a.velocity<10&&
     Math.hypot(a.p.x-a.defense.x,a.p.y-a.defense.y)<=10){
    const watch=a.watch;
    const obscured=(eye:number)=>world.someCoverAlongRay(a.p,watch,
      fixture=>coverImpactFraction(a.p,watch,eye,eyeHeight(false),fixture)!==null);
    if(obscured(eyeHeight(true))&&!obscured(eyeHeight(false)))desiredPosture='stand';
  }
  const settled=settledEnemyPosture(a.posture,desiredPosture,
    s.seconds,a.postureChangedAt??-100);
  if(settled!==a.posture){a.posture=settled;a.postureChangedAt=s.seconds;}
  // Crouching behind chest-high furniture can make a visible contact
  // impossible to shoot. Stand up when that alone restores the muzzle lane.
  if(a.posture==='crouch'&&visible.length){
    const b=visible[0],height=aimHeight(b.posture==='crouch');
    const low=assessFireLane(a.p,18,b.p,height,cover,walls,s.doors);
    const high=assessFireLane(a.p,26,b.p,height,cover,walls,s.doors);
    if(low.blocker==='cover'&&high.blocker==='clear'){
      // The only exception to pose dwell: a verified clear higher muzzle.
      a.posture=settledEnemyPosture(a.posture,'stand',s.seconds,
        a.postureChangedAt??-100,true);
      a.postureChangedAt=s.seconds;
    }
  }

}
