/** Single owner for handling and carry pose transitions.
 * Action clocks remain simulation-owned; this module samples the visible
 * cross-fade and controls its history. Never writes limb/weapon transforms
 * or ballistics. Deterministic replay does not consume render history.
 */
import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import type {Handling,WeaponFit} from './breach-weapon-pose.ts';
import {handlingProfile,type HandlingProfile} from './breach-handling-profiles.ts';
import {blendedHandlingProfile,type HandlingTransition}
 from './breach-handling-transition.ts';
import {interpolateWeaponCarry,lowReadyBlendPhase}
 from './breach-low-ready-transition.ts';

export type HandlingSample={
 active:HandlingTransition|undefined;
 authoredLabSwitch:boolean;profile:HandlingProfile;
};
export function sampleHandlingTransition(
 r:OperatorRig,p:OperatorPose,handling:Handling):HandlingSample{
 // Presentation-only time keeps transitions moving during tactical pause.
 // Simulation action clocks and replay time are never advanced here.
 const visualSeconds=p.deterministic?p.seconds:
   p.idleLifeSeconds??p.seconds;
 // Ease presentation on approach to aim, but not over a committed
 // shot. The outgoing frame cannot keep showing the prior carry pose.
 // Clearance blends are already shared with the simulation.
 const passiveBlend=!p.deterministic&&!p.handlingOverride&&!p.firing&&
   !p.handlingDecision&&p.clearanceCarry===undefined&&!p.down&&!p.surrender;
 if(!p.handlingOverride&&handling!==r.lastHandling){
   if(passiveBlend&&r.lastHandling){
     r.autoHandling={from:r.lastHandling,to:handling,alpha:0,
       at:visualSeconds,
       // Physically blocked short stock responds quickly, but is no
       // longer a one-frame elbow teleport. Urgent aim also stays sharp.
       duration:(handling==='short'||r.lastHandling==='short')?.15:
         p.aiming?.18:.26,
       fromProfile:r.handlingProfile??handlingProfile(r.lastHandling,p.weapon),
       fromBends:p.authoredHandlingPreview?
         [r.arms[0].bend.clone(),r.arms[1].bend.clone()]:undefined,
       fromWeapon:{origin:r.weapon.position.clone(),
         rotation:r.weapon.rotation.clone()}};
   }else r.autoHandling=null;
   r.lastHandling=handling;r.lastHandlingAt=p.seconds;
 }
 const auto=r.autoHandling&&passiveBlend?{
   // Keep a LINEAR time phase; each presentation channel applies the
   // same ease once, avoiding unintentional double-smooth pauses.
   ...r.autoHandling,alpha:Math.max(0,Math.min(1,
     (visualSeconds-r.autoHandling.at)/(r.autoHandling.duration??.26)))}:undefined;
 if(!passiveBlend)r.autoHandling=null;
 if(auto&&auto.alpha>=1)r.autoHandling=null;
 const active=p.handlingTransition??auto;
 const authoredLabSwitch=!!p.poseV3Preview&&
   !!p.handlingTransition?.authoredFrom&&!!p.handlingOverride&&
   !p.down&&!p.surrender&&p.reload<=0;
 const profile=active?
   blendedHandlingProfile(active.from,active.to,active.alpha,p.weapon,
     active.fromProfile):handlingProfile(handling,p.weapon);
 return {active,authoredLabSwitch,profile};
}

type StationaryCarry={
 x:number;z:number;heading:number;bearing:number;posture:OperatorPose['posture'];
 intent:OperatorPose['handlingIntent'];desired:Handling|undefined;courtesy:boolean;
 compactSince?:number;
};
const yawDifference=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
type CarryBlendState={
 lastCoupled:boolean;lastFit:WeaponFit|null;lastWeapon:string|null;
 lastExplicitHandling:Handling|null;
 lastContactMode:string|null;
 pendingMode?:string|null;pendingSince?:number;
 stationary?:StationaryCarry;
 lastConfiguration:OperatorPose['weaponConfiguration'];
 lastGeometry:boolean;lastCompact:boolean;compactBridge:boolean;from:WeaponFit|null;fromBends:[THREE.Vector3,THREE.Vector3]|null;
 fromHands:[THREE.Vector3,THREE.Vector3]|null;
 started:number;duration:number;lastSeconds:number;lastVisualSeconds:number;
};
const carryStates=new WeakMap<OperatorRig,CarryBlendState>();
/** Reuse a displayed fit only within the same live render history. */
export function lastDisplayedCarry(r:OperatorRig,p:OperatorPose):WeaponFit|null{
 const state=carryStates.get(r);
 const elapsed=state?p.seconds-state.lastSeconds:Infinity;
 const visual=p.idleLifeSeconds??p.seconds;
 return state&&elapsed>=-.01&&elapsed<=1.2&&visual>=state.lastVisualSeconds-.01&&
   state.lastWeapon===p.weapon&&state.lastConfiguration===p.weaponConfiguration?state.lastFit:null;
}
export type CarryTransitionSample={
 fit:WeaponFit;active:boolean;alpha:number;compact?:boolean;
 /** No legal two-hand result this frame; the renderer owns the visible hand release. */
 releaseSupport?:boolean;
 bends:[THREE.Vector3,THREE.Vector3]|null;
 hands:[THREE.Vector3,THREE.Vector3]|null;
};
type CarryPath={
 valid:(fit:WeaponFit)=>boolean;
 dt:number;
 accommodation?:boolean;
 project?:(fit:WeaponFit)=>WeaponFit;
 recover?:(fit:WeaponFit)=>WeaponFit|undefined;
 waypoint?:(from:WeaponFit,to:WeaponFit)=>WeaponFit;
};
export function sweepDisplayedCarry(from:WeaponFit,to:WeaponFit,dt:number,urgent:boolean,
 outboard:boolean,valid:CarryPath['valid'],project?:CarryPath['project'],
 recover?:CarryPath['recover']):WeaponFit{
 if(!valid(from)){
   // A small frame-to-frame wall overlap can be corrected at the old
   // orientation before blending; a truly blocked pose still clears now.
   const corrected=project?.(from);
   if(corrected&&corrected.origin.distanceTo(from.origin)<=2.5&&valid(corrected))return corrected;
   const angle=new THREE.Quaternion().setFromEuler(from.rotation).angleTo(new THREE.Quaternion().setFromEuler(to.rotation));
   const distance=from.origin.distanceTo(to.origin);
   const step=Math.min(1,Math.max(0,Math.min(.05,dt))*
     Math.min((urgent?210:68)/Math.max(.0001,distance),(urgent?20:7)/Math.max(.0001,angle)));
   for(const fraction of [.33,.67,1]){
     const t=step*fraction;if(t<=0)break;
     const candidate=interpolateWeaponCarry(from,to,t,outboard,true);
     if(valid(candidate))return candidate;
   }
   // If a moving wall has already overtaken the displayed pose, keep
   // the contacts intact while escaping. Never cross a blocked arc from
   // a valid pose, or defer a friendly or hard emergency.
   if(!urgent&&recover&&step>0){
     const escape=recover(interpolateWeaponCarry(from,to,step,true,true));
     if(escape)return escape;
   }
   return to;
 }
 const distance=from.origin.distanceTo(to.origin);
 const angle=new THREE.Quaternion().setFromEuler(from.rotation)
   .angleTo(new THREE.Quaternion().setFromEuler(to.rotation));
 const delta=Math.max(0,Math.min(.05,dt));
 // Ease only the last small corrections in a compact pose. A moving
 // obstacle and urgent safety corrections still use the full sweep speed.
 const settle=outboard&&!urgent&&distance<.35&&angle<.018&&(distance>.04||angle>.004)
   ?1-Math.exp(-delta*24):1;
 const step=Math.min(settle,delta*(urgent?210:68)/Math.max(.0001,distance),
   delta*(urgent?20:7)/Math.max(.0001,angle));
 if(step<=0)return from;
 // Check intermediate arc samples on every frame, not just the target.
 // Step size is bounded by movement AND rotation; no wall tunneling
 // between sampled frame endpoints on a normal render delta.
 const samples=Math.max(2,Math.min(8,Math.ceil(Math.max(distance*step/.8,angle*step/.065))));
 let accepted=from;
 for(let i=1;i<=samples;i++){
   const candidate=interpolateWeaponCarry(from,to,step*i/samples,outboard,true);
   if(valid(candidate)){accepted=candidate;continue;}
   const projected=project?.(candidate);
   if(!projected||projected.origin.distanceTo(accepted.origin)>1.1||!valid(projected))break;
   accepted=projected;
 }
 return accepted;
}

export function sampleCarryTransition(r:OperatorRig,p:OperatorPose,
 fit:WeaponFit,coupled:boolean,path?:CarryPath):CarryTransitionSample{
 const field=!!p.poseSolids&&!p.handlingOverride;
 const placement=p.handlingDecision?.placement;
 const historyGeometry=!!(path?.accommodation||placement?.visualCompact||placement?.progressiveReady||
  placement?.shoulderPullback||placement?.shoulderOffset||placement?.encountered&&placement.encountered!=='clear');
 const contactMode=field?(p.reload>0?'reload':p.shortRoute??p.clearanceCarry??
  (historyGeometry?'pull':'free')):null;
 let active=false,alpha=1,compact=false;
 let bends:[THREE.Vector3,THREE.Vector3]|null=null;
 let hands:[THREE.Vector3,THREE.Vector3]|null=null;
 if(p.deterministic||p.down||p.surrender||p.firing||(!field&&p.reload>0)||
    (!path&&placement?.blocker==='friendly')||
    p.handlingTransition||p.physicalContact||p.treatmentActive||p.equipmentInteraction||
    p.primaryGrounded||p.unarmedPreview||p.secondaryReload||
    (p.secondarySwitch?.fraction??0)>0||p.transportContact||p.loadedTransport){
   // A deterministic seek or exclusive pose cannot resume a pre-replay or
   // pre-trauma bridge. Re-enter live carry with the current resolved fit.
   carryStates.delete(r);
   return {fit,active,alpha,bends,hands};
 }
 const visualSeconds=p.idleLifeSeconds??p.seconds;
 {
   let bridge=carryStates.get(r);
   if(!bridge){
     bridge={lastCoupled:coupled,lastFit:null,lastWeapon:null,
       lastExplicitHandling:p.handlingOverride??null,lastContactMode:contactMode,lastConfiguration:p.weaponConfiguration,
       lastGeometry:false,lastCompact:false,compactBridge:false,from:null,fromBends:null,fromHands:null,
       started:visualSeconds,duration:.25,lastSeconds:p.seconds,lastVisualSeconds:visualSeconds};
     carryStates.set(r,bridge);
   }
   if(p.seconds<bridge.lastSeconds-.01||
      p.seconds-bridge.lastSeconds>1.2||visualSeconds<bridge.lastVisualSeconds-.01||
      bridge.lastWeapon!==null&&bridge.lastWeapon!==p.weapon||bridge.lastConfiguration!==p.weaponConfiguration){
     bridge.from=null;bridge.fromBends=null;bridge.fromHands=null;
     bridge.lastFit=null;bridge.lastCoupled=coupled;bridge.lastGeometry=false;bridge.lastCompact=false;bridge.compactBridge=false;
     bridge.lastExplicitHandling=p.handlingOverride??null;
     bridge.lastContactMode=contactMode;bridge.pendingSince=undefined;bridge.stationary=undefined;
   }
   // Preserve the actual last presented weapon and both hands when the
   // Lab directly changes its named mode. Live automatic selection uses
   // its existing single transition director; do not double-blend it.
   const directSwitch=!!p.handlingOverride&&!p.handlingTransition&&
     bridge.lastExplicitHandling!==null&&
     bridge.lastExplicitHandling!==p.handlingOverride;
   // In the field, bridge the rigid fit before IK rather than blending
   // independently solved limbs at a clearance or reload handoff.
   const contactHandoff=contactMode!==bridge.lastContactMode;
   const compactTarget=path?fit.handling==='short':!!p.handlingDecision?.placement.visualCompact;
   if(path){
     const from=bridge.lastFit;
     const urgent=placement?.blocker==='friendly'||!!placement?.blocked;
     const previousCompact=bridge.lastCompact;
     const stationary=field&&(!!path.accommodation||
       !!placement?.encountered&&placement.encountered!=='clear')&&p.velocity<.5&&p.reload<=0&&!p.aiming&&
       !p.heldRecoveryPitch&&(p.aimBlend??0)<.20&&!p.handlingDecision?.correction;
     const bearing=p.attentionHeading??p.shotHeading??p.heading;
     const desired=p.handlingDecision?.desired?.handling;
     const courtesy=placement?.blocker==='friendly';
     const held=bridge.stationary;
     // Commit only to an already fitted carry. New orders, real movement,
     // a shift into person clearance, or an invalid grip/geometry release
     // it immediately. This is the same director and full path validator.
     if(stationary&&held&&from&&held.posture===p.posture&&held.intent===p.handlingIntent&&
        held.desired===desired&&held.courtesy===courtesy&&
        Math.hypot(held.x-p.x,held.z-p.z)<.35&&yawDifference(held.heading,p.heading)<.045&&
        yawDifference(held.bearing,bearing)<.035&&path.valid(from)){
       // A fallback can yield to a compact fit only after it remains
       // valid across frames. Once tucked, other valid blocked carries
       // do not pull a stationary actor back out of that tuck.
       const betterCompact=!courtesy&&from.handling!=='short'&&compactTarget&&
         !!placement?.visualCompact&&!placement.blocked&&path.valid(fit);
       held.compactSince=betterCompact?(held.compactSince??visualSeconds):undefined;
       if(held.compactSince===undefined||visualSeconds-held.compactSince<.10){
         bridge.lastSeconds=p.seconds;bridge.lastVisualSeconds=visualSeconds;
         return {fit:from,active:false,alpha:1,compact:previousCompact,bends:null,hands:null};
       }
     }
     bridge.stationary=undefined;
     const target=fit;
     const usePath=!!from&&(historyGeometry||bridge.lastGeometry||bridge.from!==null||
       from.handling!==fit.handling);
     if(from&&usePath){
       // Debounce a proposed route only while the displayed two-hand fit
       // is still legal. Never hold up a shot, reload or obstruction escape.
       if(contactHandoff&&!urgent&&field&&p.reload<=0&&bridge.lastContactMode!=='reload'&&
          (historyGeometry||bridge.lastGeometry)&&path.valid(from)){
         if(bridge.pendingMode!==contactMode||bridge.pendingSince===undefined){
           bridge.pendingMode=contactMode;bridge.pendingSince=visualSeconds;
         }
         if(visualSeconds-bridge.pendingSince<.04){
           bridge.lastSeconds=p.seconds;bridge.lastVisualSeconds=visualSeconds;
           return {fit:from,active:true,alpha:0,compact:previousCompact,
             bends:[r.arms[0].bend.clone(),r.arms[1].bend.clone()],hands:null};
         }
       }
       const useOutboard=compactTarget||previousCompact||from.handling==='short';
       const changeRoute=contactHandoff&&bridge.pendingSince===undefined&&compactTarget&&previousCompact&&!urgent;
       const goal=urgent?fit:path.waypoint?.(from,fit)??fit;
       const next=sweepDisplayedCarry(from,goal,changeRoute?path.dt*.1:path.dt,urgent,
         useOutboard,path.valid,path.project,path.recover);
       active=next!==fit;
       compact=useOutboard&&active;
       if(active)bends=[r.arms[0].bend.clone(),r.arms[1].bend.clone()];
       // Keep a recovery marked active until it reaches the relaxed fit.
       bridge.from=active?from:null;
       alpha=active?.5:1;
       fit=next;
     }else bridge.from=null;
     bridge.pendingSince=undefined;
     const sameTarget=fit===target||fit.handling===target.handling&&
       fit.origin.distanceToSquared(target.origin)<.0025&&
       yawDifference(fit.rotation.x,target.rotation.x)<.006&&
       yawDifference(fit.rotation.y,target.rotation.y)<.006&&
       yawDifference(fit.rotation.z,target.rotation.z)<.006;
     if(stationary&&sameTarget&&path.valid(fit)){
       bridge.stationary={x:p.x,z:p.z,heading:p.heading,bearing,posture:p.posture,
         intent:p.handlingIntent,desired,courtesy};
     }
     bridge.lastGeometry=historyGeometry;
     bridge.lastCompact=compact||compactTarget;
     bridge.lastFit=fit;
     bridge.lastContactMode=contactMode;
     bridge.lastWeapon=p.weapon;bridge.lastConfiguration=p.weaponConfiguration;
     bridge.lastSeconds=p.seconds;bridge.lastVisualSeconds=visualSeconds;
     return {fit,active,alpha,bends,hands,compact,releaseSupport:(historyGeometry||usePath)&&!path.valid(fit)};
   }
   if(bridge.lastFit&&(bridge.lastCoupled!==coupled||directSwitch||contactHandoff)){
     bridge.from=bridge.lastFit;
     bridge.compactBridge=compactTarget||bridge.lastCompact;
     bridge.fromBends=[r.arms[0].bend.clone(),r.arms[1].bend.clone()];
     bridge.fromHands=field?null:[r.arms[0].hand.position.clone(),
       r.arms[1].hand.position.clone()];
     bridge.started=visualSeconds;
     bridge.duration=contactHandoff?.14:coupled?.34:.24;
   }
   bridge.lastContactMode=contactMode;
   bridge.lastCoupled=coupled;
   bridge.lastExplicitHandling=p.handlingOverride??null;
   bridge.lastWeapon=p.weapon;bridge.lastConfiguration=p.weaponConfiguration;
   bridge.lastSeconds=p.seconds;bridge.lastVisualSeconds=visualSeconds;
   if(bridge.from){
     const t=(visualSeconds-bridge.started)/bridge.duration;
     if(t>=1){
       bridge.from=null;bridge.fromBends=null;bridge.fromHands=null;
     }else{
       active=true;
       alpha=lowReadyBlendPhase(t);
       bends=bridge.fromBends;
       hands=bridge.fromHands;
       compact=bridge.compactBridge;
       fit=interpolateWeaponCarry(bridge.from,fit,t,compact);
     }
   }
   bridge.lastFit=fit;bridge.lastCompact=compact||compactTarget;
 }
 return {fit,active,alpha,bends,hands,compact};
}

/** Remember what survived final world/art fitting, not the rejected
 * interpolant. Only live free carry has a bridge to remember. */
export function rememberDisplayedCarry(r:OperatorRig,fit:WeaponFit){
 const state=carryStates.get(r);
 if(state)state.lastFit=fit;
}
