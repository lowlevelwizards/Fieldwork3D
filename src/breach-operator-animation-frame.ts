/** Roadmap 2 Stage 11: render-only operator animation frame lifecycle.
 * Single source of scratch allocation, replay discontinuity handling, and
 * baseline chest/head yaw smoothing. Never writes game simulation state.
 */
import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import {approachPelvisSide} from './breach-natural-locomotion.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import {createOperatorPoseScratch,type OperatorPoseScratch}
 from './breach-operator-pose-scratch.ts';

const scratchByRig=new WeakMap<OperatorRig,OperatorPoseScratch>();
const turnByRig=new WeakMap<OperatorRig,{chest:number;head:number}>();
const pelvisSideByRig=new WeakMap<OperatorRig,number>();
const restByRig=new WeakMap<OperatorRig,number>();
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const diff=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const approach=(v:number,target:number,rate:number,dt:number)=>
 v+clamp(diff(v,target),-rate*dt,rate*dt);

/** B7: one rig-scoped pose scratch for tactical, Lab and manual Workbench
 * authoring. This accessor does not advance a frame, action clock, replay
 * time or gameplay contact scheduler. Sharing the scratch avoids a second
 * set of arm/weapon fallback quaternions after a Workbench handoff.
 */
export function operatorPoseScratchForRig(r:OperatorRig):OperatorPoseScratch{
 let scratch=scratchByRig.get(r);
 if(!scratch){
  scratch=createOperatorPoseScratch();
  scratchByRig.set(r,scratch);
 }
 return scratch;
}
/** B8: explicitly discard the reusable pose/turn scratch at rig disposal.
 * WeakMap would eventually release it when the rig is GC'd, but Studio,
 * replay and thumbnail owner caches may retain disposed rig references.
 * Deleting both entries bounds the lifetime of hidden IK/body scratch.
 */
export function releaseOperatorAnimationFrame(r:OperatorRig):void{
 scratchByRig.delete(r);
 turnByRig.delete(r);
 pelvisSideByRig.delete(r);
 restByRig.delete(r);
}
/** Restores handoff visibility for replay seeks and gathers reusable scratch. */
export function beginOperatorAnimationFrame(
 r:OperatorRig,p:OperatorPose,dt:number){
 const previouslyHiddenV4=r.root.userData.reloadV4HiddenSource as
    THREE.Object3D|undefined;
 if(previouslyHiddenV4)previouslyHiddenV4.visible=true;
 r.root.userData.reloadV4HiddenSource=null;
 const scratch=operatorPoseScratchForRig(r);
 const discontinuity=dt<0||r.lastTime>p.seconds+.03||
  p.seconds-r.lastTime>1.2;
 if(discontinuity)r.lastTime=p.seconds;
 return {scratch,discontinuity,dt:clamp(discontinuity?0:dt,0,.08)};
}

/** Carry continuity is sampled on a presentation clock. Leaving planning
 * must not wind it backward to the unadvanced simulation timestamp. */
export function nextOperatorVisualTime(previous:number,simulation:number,dt:number,reset:boolean){
 return reset?simulation:Math.max(simulation,previous+Math.max(0,dt));
}

/** Applied before procedural idle sway/aim offsets; never read the final
 * Euler angles as the next frame's baseline. Deterministic replay resets.
 */
export function sampleOperatorTurnAngles(r:OperatorRig,p:OperatorPose,
 turn:{chestYaw:number;headYaw:number},dt:number,discontinuity:boolean){
 let turns=turnByRig.get(r);
 if(!turns){
  turns={chest:turn.chestYaw,head:turn.headYaw};
  turnByRig.set(r,turns);
 }
 if(p.deterministic||discontinuity||!r.lastPose){
  turns.chest=turn.chestYaw;
  turns.head=turn.headYaw;
 }else{
  turns.chest=approach(turns.chest,turn.chestYaw,
    p.aiming?7.5:p.velocity>3?9:7.5,dt);
  turns.head=approach(turns.head,turn.headYaw,10.0,dt);
 }
 return turns;
}

/** HA21: one live hip request, before leg IK. No filtering of scene nodes,
 * recorded contacts, root movement or deterministic replay/seek output. */
export function sampleOperatorPelvisSide(r:OperatorRig,p:OperatorPose,target:number|undefined,dt:number,discontinuity:boolean):number|undefined{
 if(target===undefined||p.deterministic){pelvisSideByRig.delete(r);return target;}
 const previous=pelvisSideByRig.get(r);
 const result=previous===undefined||discontinuity||!r.lastPose?target:approachPelvisSide(previous,target,dt);
 pelvisSideByRig.set(r,result);return result;
}

/** Blend stance before solving the legs; do not interpolate finished limbs.
 * Deterministic samples and seeks use the supplied pose exactly. */
export function sampleOperatorLowRest(r:OperatorRig,p:OperatorPose,target:number,dt:number):number{
 const previous=restByRig.get(r);
 const reset=p.deterministic||!r.lastPose||dt<0||p.seconds<r.lastTime-.03||p.seconds-r.lastTime>1.2;
 const immediate=p.down||p.surrender||p.aiming||p.firing||p.reload>0||p.velocity>6;
 const weight=reset||immediate||previous===undefined?target:previous+clamp(target-previous,-Math.max(0,dt)*4,Math.max(0,dt)*3);
 if(weight===0&&target===0)restByRig.delete(r);else restByRig.set(r,weight);
 return weight;
}
