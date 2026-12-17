import {sessionWorldGeometry} from '../breach-world-context.ts';
/** Reconcile visible actor/civilian scene ownership from one authoritative frame.
 * Never creates collision objects, discovers hidden actors, or mutates the Session.
 */
import * as THREE from 'three';
import type {Session} from '../breach-game.ts';
import type {ReplayDisclosure} from '../breach-replay-visibility.ts';
import {readTransportPatientPose} from '../breach-transport-patient-pose.ts';
import {applyLocalIllumination} from './breach-local-illumination.ts';
import {presentCivilian} from './breach-3d-disclosure-presenter.ts';
import {createCivilianRig,updateCivilianRig,disposeCivilianRig,type CivilianRig}
 from '../breach-civilian-visuals.ts';
export type FrameActorVisual={
 root:THREE.Group;status:THREE.Mesh;contactShadows:THREE.Mesh[];
 /** External flashlight cone: not a child of the actor root. */
 beam?:THREE.Mesh;
 /** Independent ground cue, owned by the live tactical renderer. */
 selectionRing?:THREE.Mesh|null;
 side?:string;
};
export type ActorSceneReconciliationHost<T extends FrameActorVisual>={
 scene:THREE.Scene;actors:Map<string,T>;
 civilianRigs:Map<string,CivilianRig>;
 actorIds:Set<string>;civilianIds:Set<string>;
 /** Host owns GPU/rig teardown; only orphaned hostiles may be retired.
  * Preloaded friendly rigs intentionally survive for the next session. */
 retireMissingHostile?:(id:string)=>void;
 authoredNpc?:boolean;
 npcHistory?:boolean;
 authoredTransport?:boolean;
};
export function reconcileSceneActorLifetimes<T extends FrameActorVisual>(
 s:Session,host:ActorSceneReconciliationHost<T>,omniscient:boolean,
 replayDisclosurePolicy:ReplayDisclosure|null):void{
 const {scene,actors,civilianRigs}=host;
 const current=host.actorIds;current.clear();
 for(const actor of s.operators)current.add(actor.id);
 for(const [id,object] of actors)if(!current.has(id)){
   if(object.side==='red'&&host.retireMissingHostile){
     host.retireMissingHostile(id);
     continue;
   }
   object.root.visible=false;object.status.visible=false;
   // Departed friendlies and hidden actors must not leave an orphaned
   // flashlight beam in the scene after their character rig disappears.
   if(object.beam)object.beam.visible=false;
   if(object.selectionRing)object.selectionRing.visible=false;
   for(const shadow of object.contactShadows)shadow.visible=false;
 }
 const present=host.civilianIds;present.clear();
 for(const civil of s.civilians)present.add(civil.id);
 for(const [id,rig] of civilianRigs){
   if(present.has(id))continue;
   scene.remove(rig.root);disposeCivilianRig(rig);civilianRigs.delete(id);
 }
 for(const civil of s.civilians){
   const visible=presentCivilian(s,civil,omniscient,replayDisclosurePolicy);
   let rig=civilianRigs.get(civil.id);
   if(!visible&&!rig)continue;
   if(!rig){
     rig=createCivilianRig(civil,true);
     applyLocalIllumination(rig.root);
     civilianRigs.set(civil.id,rig);
     scene.add(rig.root);
   }
   // Pose sampling is a pure function of the current civilian and clock.
   // Hidden rigs have no draw/physics effect; re-pose on the very first
   // visible frame (including replay seeks) rather than every hidden RAF.
   rig.root.visible=visible;
   if(visible)updateCivilianRig(rig,civil,s.seconds,undefined,readTransportPatientPose(civil,s.operators),host.authoredNpc,host.npcHistory,host.authoredTransport,
    civil.health<=0?{world:sessionWorldGeometry(s),doors:s.doors}:undefined);
 }
}
