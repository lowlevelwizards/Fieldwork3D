/** L1.4 — one fitted-light contract for input, display and illumination.
 * This is equipment validation only: no extra sight/AI or independent light.
 */
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import {resolveHelmetField,isFieldHelmet} from './operator-helmet-field-policy.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {weaponAttachmentAllowed,
 type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {mountedAccessorySeat} from './weapons/geometry/mounted-accessory-layout.ts';
export type WeaponLightOwner={
 health:number;weaponLightOn:boolean;weaponConfiguration?:WeaponConfiguration;
 equipment?:EquipmentLoadout;
 wardrobe?:WardrobeOptions;
 side?:'blue'|'red';npcHeadlamp?:boolean;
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
 return !!actor&&actor.health>0&&actor.weaponLightOn&&operatorLightKind(actor)==='mounted';
}
/** One explicit active light per operator. IR utility takes priority;
 * otherwise mounted white light wins over portable white light. */
export const portableLightFitted=(a:Pick<WeaponLightOwner,'equipment'>|undefined)=>
 a?.equipment?.slots.utility==='utility-light';
export const infraredLightFitted=(a:Pick<WeaponLightOwner,'equipment'>|undefined)=>a?.equipment?.slots.utility==='utility-ir';
export type OperatorLightKind='infrared'|'mounted'|'helmet'|'headlamp'|'portable';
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
 if(fittedWeaponLight(a))return 'mounted';
 if(helmetLightFitted(a))return 'helmet';
 if(headlampFitted(a))return 'headlamp';
 return portableLightFitted(a)?'portable':null;
}
export const operatorLightFitted=(a:WeaponLightOwner|undefined)=>operatorLightKind(a)!==null;
export const operatorLightEmitting=(a:WeaponLightOwner|undefined)=>
 !!a&&a.health>0&&a.weaponLightOn&&operatorLightFitted(a);
/** Explicit IR utility takes precedence over a mounted white light. */
export const infraredLightEmitting=(a:WeaponLightOwner|undefined)=>operatorLightEmitting(a)&&operatorLightKind(a)==='infrared';
export const visibleLightEmitting=(a:WeaponLightOwner|undefined)=>operatorLightEmitting(a)&&operatorLightKind(a)!=='infrared';
export function weaponLightEditable(actor:WeaponLightOwner|undefined,
 phase:string,replaying=false):boolean{
 return !!actor&&actor.health>0&&!replaying&&
  (phase==='planning'||phase==='running')&&operatorLightFitted(actor);
}
