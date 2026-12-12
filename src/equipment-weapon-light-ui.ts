/** Equipment 21.07: selected operator light state, independent of DOM/canvas. */
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {operatorLightKind,weaponLightEditable,operatorLightEmitting}
 from './equipment-weapon-light-operations.ts';
export type LightControlOperator={
 name:string;health:number;weaponLightOn:boolean;
 weaponConfiguration?:WeaponConfiguration;equipment?:EquipmentLoadout;wardrobe?:WardrobeOptions;
};
export function lightControlState(actor:LightControlOperator|undefined,
 phase:string,replaying=false){
 const kind=operatorLightKind(actor),mounted=kind!==null;
 const ir=kind==='infrared';
 const label=ir?'IR illuminator':kind==='helmet'?'Helmet light':kind==='headlamp'?'Headlamp':kind==='portable'?'Portable light':'Weapon light';
 const short=ir?'IR':kind==='helmet'?'HELMET':kind==='headlamp'?'HEADLAMP':kind==='portable'?'HAND LIGHT':'LIGHT';
 const on=operatorLightEmitting(actor);
 const name=actor?.name.toUpperCase()??'NO OPERATOR';
 const status=!mounted?'NOT FITTED':on?'ON':'OFF';
 return {
  text:short+' · '+name+' · '+status,
  shortText:mounted?short+' '+(on?'ON':'OFF'):'NO LIGHT',
  fitted:mounted,
  aria:label+' for '+name+': '+status,
  pressed:on,
  disabled:!weaponLightEditable(actor,phase,replaying)
 };
}
