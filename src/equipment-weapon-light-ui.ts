/** Equipment 21.07: selected operator light state, independent of DOM/canvas. */
import {operatorLightKind,effectiveOperatorLightKind,portableLightBlocker,weaponLightEditable,operatorLightEmitting,type WeaponLightOwner}
 from './equipment-weapon-light-operations.ts';
export type LightControlOperator=WeaponLightOwner&{name:string};
export function lightControlState(actor:LightControlOperator|undefined,
 phase:string,replaying=false,seconds?:number){
 const fitted=operatorLightKind(actor),kind=effectiveOperatorLightKind(actor,seconds)??fitted,mounted=fitted!==null;
 const ir=kind==='infrared';
 const label=ir?'IR illuminator':kind==='webbing'?'Webbing flashlight':kind==='helmet'?'Helmet light':kind==='headlamp'?'Headlamp':kind==='portable'?'Portable light':'Weapon light';
 const short=ir?'IR':kind==='webbing'?'WEB LIGHT':kind==='helmet'?'HELMET':kind==='headlamp'?'HEADLAMP':kind==='portable'?'HAND LIGHT':'LIGHT';
 const on=operatorLightEmitting(actor,seconds);
 const name=actor?.name.toUpperCase()??'NO OPERATOR';
 const blocked=actor&&kind==='portable'?portableLightBlocker(actor,seconds):null;
 const status=!mounted?'NOT FITTED':on?'ON':actor?.droppedFlashlight&&kind==='portable'?'DROPPED':actor?.weaponLightOn&&actor.health>0?kind==='portable'&&!blocked?(phase==='planning'?'READY ON GO':'DRAWING'):'STOWED':'OFF';
 return {
  text:short+' · '+name+' · '+status,
  shortText:mounted?short+' '+status:'NO LIGHT',
  fitted:mounted,
  aria:label+' for '+name+': '+status+(blocked?' · '+blocked:''),
  pressed:mounted&&!!actor?.weaponLightOn&&actor.health>0&&(!actor.droppedFlashlight||on),
  disabled:!weaponLightEditable(actor,phase,replaying)
 };
}
