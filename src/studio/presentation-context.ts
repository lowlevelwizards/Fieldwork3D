import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {InspectionPoseId} from '../operator-inspection-poses.ts';
/** Presentation-only context. Never changes the stored operator or game stance. */
export function studioContextPose(slot:LoadoutSlot|null):InspectionPoseId{
 return slot==='armor'||slot==='rig'||slot==='belt'?'high':'low';
}
