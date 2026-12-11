/** A portrait is a service representation, not a terminal gameplay pose.
 * No spread of a live pose; never inherit custody, recoil, transport or IK state. */
import type {ReplayActorIdentity} from './breach-replay-manifest.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import type {OperatorAfterAction} from './breach-after-action-report.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
export type DebriefPortraitStatus=OperatorAfterAction['status']|NonNullable<OperatorAfterAction['portraitCondition']>;
export function debriefPortraitPose(actor:ReplayActorIdentity,status:DebriefPortraitStatus='unknown'):OperatorPose{
 const armed=(status==='active'||status==='wounded')&&hasIssuedPrimary(actor.equipment);
 return {x:0,z:0,heading:-Math.PI/2,travelYaw:-Math.PI/2,velocity:0,seconds:0,stride:0,
  posture:'stand',injury:0,weapon:actor.weapon,weaponConfiguration:actor.weaponConfiguration,
  equipment:actor.equipment,wardrobe:actor.wardrobe,appearanceSeed:actor.appearanceSeed,
  reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,
  aiming:false,firing:false,turning:0,aimBlend:0,recoil:0,shieldState:null,
  unarmedPreview:!armed,primaryGrounded:!armed,worldWeaponReleased:!armed,
  handlingOverride:armed?'low':undefined,deterministic:true,poseDiagnostics:false};
}
