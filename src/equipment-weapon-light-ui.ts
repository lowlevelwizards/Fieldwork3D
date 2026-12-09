/** Equipment 21.07: selected operator light state, independent of DOM/canvas. */
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {fittedWeaponLight,operatorLightFitted,weaponLightEditable,operatorLightEmitting,infraredLightFitted}
 from './equipment-weapon-light-operations.ts';
export type LightControlOperator={
 name:string;health:number;weaponLightOn:boolean;
 weaponConfiguration?:WeaponConfiguration;equipment?:EquipmentLoadout;
};
export function lightControlState(actor:LightControlOperator|undefined,
 phase:string,replaying=false){
 const mounted=operatorLightFitted(actor);
 const ir=infraredLightFitted(actor);
 const label=ir?'IR illuminator':fittedWeaponLight(actor)||!mounted?'Weapon light':'Portable light';
 const on=operatorLightEmitting(actor);
 const name=actor?.name.toUpperCase()??'NO OPERATOR';
 const status=!mounted?'NOT FITTED':on?'ON':'OFF';
 return {
  text:(ir?'IR':'LIGHT')+' · '+name+' · '+status,
  shortText:mounted?(ir?'IR ':'LIGHT ')+(on?'ON':'OFF'):'NO LIGHT',
  fitted:mounted,
  aria:label+' for '+name+': '+status,
  pressed:on,
  disabled:!weaponLightEditable(actor,phase,replaying)
 };
}
