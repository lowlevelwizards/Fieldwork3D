import type {WeaponId} from '../breach-combat.ts';
import type {OperatorPose} from '../breach-operator-animation-contract.ts';
import {sampleLabTrack} from '../breach-lab-tracks.ts';
export type StudioVisualActionFrame=Pick<OperatorPose,'seconds'|'reload'|'reloadDuration'|'reloadMode'|'reloadRemoved'|'reloadInserted'|'poseV3Preview'|'poseV4ReloadPreview'|'authoredManipulationPreview'>;
/** Read-only animation sample of an existing authored Lab track. No order,
 * weapon state, ammunition, stock, or equipment is created or exchanged. */
export function sampleStudioVisualAction(weapon:WeaponId,elapsed:number):StudioVisualActionFrame|null{
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>=2.4)return null;
 const motion=sampleLabTrack(weapon==='shotgun'?'reload-shotgun':'reload-retention',elapsed);
 return {seconds:elapsed,reload:motion.reload,reloadDuration:1.8,reloadMode:weapon==='shotgun'?'shells':'retention',reloadRemoved:false,reloadInserted:false,poseV3Preview:true,poseV4ReloadPreview:true,authoredManipulationPreview:true};
}
export function studioVisualActionAllowed(state:{weaponInspection:boolean;held:boolean;clothes:boolean;secondary:boolean;moving:boolean;feedback:boolean;dragging:boolean;hasSpare:boolean}){
 return state.weaponInspection&&state.held&&!state.clothes&&!state.secondary&&!state.moving&&!state.feedback&&!state.dragging&&state.hasSpare;
}
