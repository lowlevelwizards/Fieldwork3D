import {doorHandoffOwner,inActionWindow,THROW_HAND_SECONDS} from './breach-action-handoff.ts';
/** L1.4 — one fitted-light contract for input, display and illumination.
 * This is equipment validation only: no extra sight/AI or independent light.
 */
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import {resolveHelmetField,isFieldHelmet} from './operator-helmet-field-policy.ts';
import {hasIssuedPrimary,type EquipmentLoadout} from './equipment-loadouts.ts';
import {secondarySwitchSettled,type SecondarySwitchState} from './secondary-switching.ts';
import {shieldIsHeld,type ShieldState} from './breach-shield-state.ts';
import type {Pt} from './breach-core.ts';
import {handheldLightPhase,requestHandheldLightTransition,type HandheldLightTransition} from './breach-handheld-light-gesture.ts';
import {weaponAttachmentAllowed,
 type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {mountedAccessorySeat} from './weapons/geometry/mounted-accessory-layout.ts';
export type WeaponLightOwner=Parameters<typeof doorHandoffOwner>[0]&{
 health:number;weaponLightOn:boolean;weaponConfiguration?:WeaponConfiguration;
 handheldLightTransition?:HandheldLightTransition;
 equipment?:EquipmentLoadout;
 wardrobe?:WardrobeOptions;
 side?:'blue'|'red';npcHeadlamp?:boolean;
 secondarySwitch?:SecondarySwitchState;groundedPrimaryId?:number|null;
 retentionHolstering?:boolean;retentionTransition?:{weight:number};
 secondaryReload?:unknown;reload?:number;treatmentActive?:boolean;
 carryingId?:string|null;carriedById?:string|null;transportContact?:unknown;
 traversal?:unknown;squeeze?:boolean;shieldState?:ShieldState;
 surrendered?:boolean;restrained?:boolean;physicalContact?:unknown;
 plan?:readonly {kind:string}[];
 lastThrowAt?:number;
 droppedFlashlight?:DroppedFlashlight|null;
};
/** A serialized stale or artificially assigned light must not bypass
 * platform/family mount restrictions. Cosmetic helmet lights do not count.
 */
export function fittedWeaponLight(actor:Pick<WeaponLightOwner,'weaponConfiguration'>|undefined):boolean{
 const config=actor?.weaponConfiguration;
 return !!config&&config.slots.light==='light-compact'&&
  weaponAttachmentAllowed(config,'light','light-compact')&&
  // Preserve a stale owned item without letting it emit on a phantom rail.
  (!config.build||!!mountedAccessorySeat(config,'light'));
}
export function weaponLightEmitting(actor:WeaponLightOwner|undefined):boolean{
 return !!actor&&actor.health>0&&actor.weaponLightOn&&effectiveOperatorLightKind(actor)==='mounted';
}
/** One explicit active light per operator. IR utility takes priority;
 * otherwise mounted white light wins over portable white light. */
export const portableLightFitted=(a:Pick<WeaponLightOwner,'equipment'>|undefined)=>
 a?.equipment?.slots.utility==='utility-light';
export const infraredLightFitted=(a:Pick<WeaponLightOwner,'equipment'>|undefined)=>a?.equipment?.slots.utility==='utility-ir';
export type DroppedFlashlight={p:Pt;heading:number;on:boolean};
export type OperatorLightKind='infrared'|'mounted'|'helmet'|'headlamp'|'portable'|'webbing';
/** An appearance option describes the mount, not an issued lamp. */
export function helmetLightFitted(a:Pick<WeaponLightOwner,'equipment'|'wardrobe'>|undefined):boolean{
 if(!portableLightFitted(a)||a?.equipment?.slots.head!=='head-helmet'||!a.wardrobe?.helmetField)return false;
 const shell=a.wardrobe.styles?.headwear??'ach';
 return isFieldHelmet(shell)&&resolveHelmetField(shell,a.wardrobe.helmetField).light;
}
/** Encounter-owned, never an operator inventory or appearance purchase. */
export function headlampFitted(a:Pick<WeaponLightOwner,'side'|'npcHeadlamp'|'equipment'|'wardrobe'>|undefined):boolean{
 if(a?.side!=='red'||a.npcHeadlamp!==true)return false;
 const slots=a.equipment?.slots;
 if(slots&&!['head-none','head-cap'].includes(slots.head))return false;
 const style=a.wardrobe?.styles?.headwear??(slots?.head==='head-cap'?'patrol-cap':'bare');
 return ['bare','patrol-cap','beanie'].includes(style);
}
export function operatorLightKind(a:Pick<WeaponLightOwner,'equipment'|'wardrobe'|'weaponConfiguration'|'side'|'npcHeadlamp'>|undefined):OperatorLightKind|null{
 if(infraredLightFitted(a))return 'infrared';
 if(a?.equipment?.slots.utility==='utility-web-light')return 'webbing';
 if(fittedWeaponLight(a))return 'mounted';
 if(helmetLightFitted(a))return 'helmet';
 if(headlampFitted(a))return 'headlamp';
 return portableLightFitted(a)?'portable':null;
}
/** Pure gameplay source eligibility: a requested lamp may be temporarily stowed.
 * Missing switching state is a legacy presentation/fixture and does not grant
 * a live actor an extra hand. */
export function primaryLightHeld(a:WeaponLightOwner):boolean{
 return hasIssuedPrimary(a.equipment)&&a.groundedPrimaryId==null&&!a.retentionHolstering&&
  !(a.retentionTransition?.weight)&&(!a.secondarySwitch||
   secondarySwitchSettled(a.secondarySwitch)&&a.secondarySwitch.active==='primary');
}
export function portableLightBlocker(a:WeaponLightOwner,seconds?:number):string|null{
 if(a.droppedFlashlight)return 'DROPPED';
 if(a.health<=0||a.surrendered||a.restrained)return 'UNAVAILABLE';
 if(primaryLightHeld(a))return 'LONG GUN';
 if(a.retentionHolstering||a.retentionTransition?.weight||a.secondarySwitch&&!secondarySwitchSettled(a.secondarySwitch))return 'SWITCHING';
 if(seconds!==undefined&&(doorHandoffOwner(a,seconds)||
   a.lastThrowAt!==undefined&&inActionWindow(seconds-a.lastThrowAt,THROW_HAND_SECONDS)))return 'HANDS BUSY';
 if(a.secondaryReload||a.reload||a.treatmentActive||a.carryingId||a.carriedById||
  a.transportContact||a.traversal||a.squeeze||a.physicalContact||shieldIsHeld(a.shieldState)||
  ['door','tool','treat','reload','flash','interact','evacuate'].includes(a.plan?.[0]?.kind??''))
  return 'HANDS BUSY';
 return null;
}
export function effectiveOperatorLightKind(a:WeaponLightOwner|undefined,seconds?:number):OperatorLightKind|null{
 if(!a||a.health<=0||a.surrendered||a.restrained)return null;
 if(a.equipment?.slots.utility==='utility-web-light')return 'webbing';
 if(infraredLightFitted(a))return 'infrared';
 if(fittedWeaponLight(a)&&primaryLightHeld(a))return 'mounted';
 if(!a.droppedFlashlight&&helmetLightFitted(a))return 'helmet';
 if(headlampFitted(a))return 'headlamp';
 return portableLightFitted(a)&&!portableLightBlocker(a,seconds)?'portable':null;
}
export const handheldLightHeld=(a:WeaponLightOwner|undefined,seconds?:number):boolean=>
 !!a&&a.weaponLightOn&&effectiveOperatorLightKind(a,seconds)==='portable';
/** Fixed-tick hand eligibility, including automatic re-draw after a busy action.
 * Presentation and beam use the same transition. Never mutate authored lamp intent. */
export function synchronizeHandheldLightGesture(a:WeaponLightOwner,seconds:number):boolean{
 if(!a.handheldLightTransition&&(!a.weaponLightOn||!portableLightFitted(a)))return false;
 const desired=handheldLightHeld(a,seconds);
 const previous=a.handheldLightTransition;
 if(previous?.to===(desired?1:0))return false;
 a.handheldLightTransition=previous?requestHandheldLightTransition(previous,desired,seconds):
  desired?requestHandheldLightTransition(undefined,true,seconds):{from:0,to:0,at:seconds};
 return true;
}
/** Fictional balance multipliers; the reload surcharge is captured once at
 * the start of the existing magazine transaction, not every fixed step. */
export const handheldSidearmReloadScale=(a:WeaponLightOwner):number=>
 a.weaponLightOn&&portableLightFitted(a)&&!a.droppedFlashlight&&!helmetLightFitted(a)&&
 a.secondarySwitch?.active==='secondary'&&secondarySwitchSettled(a.secondarySwitch)?1.25:1;
export const operatorLightFitted=(a:WeaponLightOwner|undefined)=>operatorLightKind(a)!==null;
export function operatorLightEmitting(a:WeaponLightOwner|undefined,seconds?:number):boolean{
 if(!a||a.health<=0||!a.weaponLightOn)return false;
 const kind=effectiveOperatorLightKind(a,seconds);
 // One shared fixed-clock gate for rendering, illumination and perception.
 // The beam clicks on only after the hand reaches its ready pose.
 return kind!==null&&(kind!=='portable'||seconds===undefined||
  handheldLightPhase(a.handheldLightTransition,true,seconds)>=1);
}
/** Explicit IR utility takes precedence over a mounted white light. */
export const infraredLightEmitting=(a:WeaponLightOwner|undefined)=>operatorLightEmitting(a)&&effectiveOperatorLightKind(a)==='infrared';
export const visibleLightEmitting=(a:WeaponLightOwner|undefined,seconds?:number)=>operatorLightEmitting(a,seconds)&&effectiveOperatorLightKind(a,seconds)!=='infrared';
export function weaponLightEditable(actor:WeaponLightOwner|undefined,
 phase:string,replaying=false):boolean{
 return !!actor&&actor.health>0&&!replaying&&
  (phase==='planning'||phase==='running')&&operatorLightFitted(actor)&&(!actor.droppedFlashlight||!!effectiveOperatorLightKind(actor));
}
