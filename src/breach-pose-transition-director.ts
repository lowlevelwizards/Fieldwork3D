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
   p.clearanceCarry===undefined&&!p.down&&!p.surrender;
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

type CarryBlendState={
 lastCoupled:boolean;lastFit:WeaponFit|null;lastWeapon:string|null;
 lastExplicitHandling:Handling|null;
 lastContactMode:string|null;
 lastConfiguration:OperatorPose['weaponConfiguration'];
 lastCompact:boolean;compactBridge:boolean;from:WeaponFit|null;fromBends:[THREE.Vector3,THREE.Vector3]|null;
 fromHands:[THREE.Vector3,THREE.Vector3]|null;
 started:number;duration:number;lastSeconds:number;lastVisualSeconds:number;
};
const carryStates=new WeakMap<OperatorRig,CarryBlendState>();
export type CarryTransitionSample={
 fit:WeaponFit;active:boolean;alpha:number;compact?:boolean;
 bends:[THREE.Vector3,THREE.Vector3]|null;
 hands:[THREE.Vector3,THREE.Vector3]|null;
};
export function sampleCarryTransition(r:OperatorRig,p:OperatorPose,
 fit:WeaponFit,coupled:boolean):CarryTransitionSample{
 const field=!!p.poseSolids&&!p.handlingOverride;
 const contactMode=field?(p.reload>0?'reload':p.shortRoute??p.clearanceCarry??'free'):null;
 let active=false,alpha=1,compact=false;
 let bends:[THREE.Vector3,THREE.Vector3]|null=null;
 let hands:[THREE.Vector3,THREE.Vector3]|null=null;
 if(p.deterministic||p.down||p.surrender||p.firing||(!field&&p.reload>0)||
    p.handlingDecision?.placement.blocker==='friendly'||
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
       lastCompact:false,compactBridge:false,from:null,fromBends:null,fromHands:null,
       started:visualSeconds,duration:.25,lastSeconds:p.seconds,lastVisualSeconds:visualSeconds};
     carryStates.set(r,bridge);
   }
   if(p.seconds<bridge.lastSeconds-.01||
      p.seconds-bridge.lastSeconds>1.2||visualSeconds<bridge.lastVisualSeconds-.01||
      bridge.lastWeapon!==null&&bridge.lastWeapon!==p.weapon||bridge.lastConfiguration!==p.weaponConfiguration){
     bridge.from=null;bridge.fromBends=null;bridge.fromHands=null;
     bridge.lastFit=null;bridge.lastCoupled=coupled;bridge.lastCompact=false;bridge.compactBridge=false;
     bridge.lastExplicitHandling=p.handlingOverride??null;
     bridge.lastContactMode=contactMode;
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
   const compactTarget=!!p.handlingDecision?.placement.visualCompact;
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
