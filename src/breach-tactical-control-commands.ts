/** Domain-owned tactical control edits. This module only edits authored
 * fields through the existing atomic edit path. It never advances the motor. */
import type {Session,Posture} from './breach-game.ts';
import {edit} from './breach-plan-authoring.ts';
import {party,team,canEdit} from './breach-session-selectors.ts';
import {requestHandheldLightTransition} from './breach-handheld-light-gesture.ts';
import {weaponLightEditable,effectiveOperatorLightKind} from './equipment-weapon-light-operations.ts';
import {laserEditable} from './equipment-laser-device.ts';
import {nvgEditable} from './equipment-night-vision.ts';

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));

export function setWaitDuration(s:Session,id:string,nodeId:number,seconds:number){
  const a=party(s,id),node=a?.plan.find(n=>n.id===nodeId);
  if(!a||!node||node.kind!=='wait'||!canEdit(s))return false;
  return edit(s,a,()=>{node.duration=clamp(seconds,.3,6);});
}

export function setNodeControl(s:Session,id:string,nodeId:number,
  field:'postureState'|'paceState',value:'stand'|'crouch'|'walk'|'run'){
  const a=party(s,id),node=a?.plan.find(n=>n.id===nodeId);
  if(!a||!node||!canEdit(s))return false;
  return edit(s,a,()=>{
   Object.assign(node,{[field]:value});
   if(field==='postureState')a.postureWasAuthored=true;
  });
}

export function setStartPace(s:Session,id:string,pace:'walk'|'run'){
  const a=party(s,id);if(!a||!canEdit(s))return false;
  return edit(s,a,()=>{a.pace=pace;});
}

export function plannedControl(s:Session,id:string,nodeId?:number){
  const a=party(s,id);if(!a)return {posture:'stand' as Posture,
    pace:'walk' as const};
  let posture=a.posture,pace=a.pace;
  if(nodeId===undefined)return {posture,pace};
  for(const node of a.plan){
    if(node.postureState)posture=node.postureState;
    if(node.paceState)pace=node.paceState;
    if(node.id===nodeId)break;
  }
  return {posture,pace};
}

export function setMoveSprint(s:Session,id:string,nodeId:number){
  const a=party(s,id),node=a?.plan.find(n=>n.id===nodeId);
  if(!a||!node||node.kind!=='move'||!canEdit(s))return false;
  return edit(s,a,()=>{
    node.moveMode=node.moveMode==='sprint'?'advance':'sprint';
  });
}

/** Flip only a fitted physical NVG. Runtime state remains session-local. */
export function toggleNvg(s:Session,id:string):boolean{
 const a=party(s,id);
 if(!a||!nvgEditable(a,s.phase))return false;
 a.nvgDeployed=!a.nvgDeployed;
 s.illuminationRevision=(s.illuminationRevision??0)+1;
 return true;
}

export function toggleLaser(s:Session,id:string):boolean{
 const a=party(s,id);
 if(!a||!laserEditable(a,s.phase))return false;
 a.laserOn=!a.laserOn;
 return true;
}
export function toggleWeaponLight(s:Session,id:string):boolean{
 const a=party(s,id);
 if(!a||!weaponLightEditable(a,s.phase))return false;
 const handheld=effectiveOperatorLightKind(a,s.seconds)==='portable';
 a.weaponLightOn=!a.weaponLightOn;
 a.handheldLightTransition=handheld?requestHandheldLightTransition(a.handheldLightTransition,a.weaponLightOn,s.seconds):undefined;
 s.illuminationRevision=(s.illuminationRevision??0)+1;
 return true;
}

/** Explicit squad state rather than flipping each member independently.
 * Reuses validated individual commands; does not equip, reveal or affect enemies. */
export function setSquadIllumination(s:Session,device:'light'|'nvg',on:boolean):number{
 let count=0;
 for(const a of team(s)){
  const old=device==='light'?a.weaponLightOn:a.nvgDeployed===true;
  if(old===on)continue;
  if((device==='light'?toggleWeaponLight(s,a.id):toggleNvg(s,a.id)))count++;
 }
 return count;
}
export function toggleContactRule(s:Session,id:string){
  const a=party(s,id);if(!a||!canEdit(s))return false;
  return edit(s,a,()=>{a.haltOnContact=!a.haltOnContact;});
}

export function posture(s:Session,id:string){
  const a=party(s,id);if(!a||!canEdit(s))return false;
  return edit(s,a,()=>{
   a.autoCrouchUntil=0;a.autoCrouchOriginal=null;
   a.postureWasAuthored=true;
   a.posture=a.posture==='stand'?'crouch':'stand';
  });
}
