/** Fictional game accessory state. This cue neither reveals targets nor
 * contributes illumination, damage or projectile mechanics. */
import type {TeamActor} from './breach-game.ts';
import {primaryLightHeld} from './equipment-weapon-light-operations.ts';
import {weaponAttachmentAllowed} from './equipment-weapon-assemblies.ts';
import {mountedAccessorySeat} from './weapons/geometry/mounted-accessory-layout.ts';
import {nvgOperational} from './equipment-night-vision.ts';
export type LaserMode='red'|'green'|'ir';
export function fittedLaser(a:Pick<TeamActor,'weaponConfiguration'>|undefined):LaserMode|null{
 const c=a?.weaponConfiguration,id=c?.slots.laser;
 if(!c||!id||!['laser-red','laser-green','laser-ir'].includes(id)||
  !weaponAttachmentAllowed(c,'laser',id)||!mountedAccessorySeat(c,'laser'))return null;
 return id.slice(6) as LaserMode;
}
export function effectiveLaser(a:TeamActor|undefined):LaserMode|null{
 if(!a||!a.laserOn||a.health<=0||a.surrendered||a.restrained||!primaryLightHeld(a)||
  a.reload>0||a.treatmentActive||a.carryingId||a.traversal||a.squeeze||a.physicalContact)return null;
 return fittedLaser(a);
}
export function laserEditable(a:TeamActor|undefined,phase:string,replay=false):boolean{
 return !!a&&a.health>0&&!a.surrendered&&!a.restrained&&!replay&&(phase==='planning'||phase==='running')&&fittedLaser(a)!==null;
}
export const visibleLaserMode=(a:TeamActor|undefined,optic:boolean):LaserMode|null=>{
 const mode=effectiveLaser(a);return mode==='ir'&&!optic?null:mode;
};
/** A small fictional readiness bonus, independent of dispersion and damage. */
export function gameLaserAcquisitionScale(a:TeamActor,sidearm:boolean):number{
 if(sidearm)return 1;
 const mode=effectiveLaser(a);
 return mode&&(mode!=='ir'||nvgOperational(a))?.95:1;
}
export function laserControlState(a:TeamActor|undefined,phase:string,replay=false){
 const fitted=fittedLaser(a),active=effectiveLaser(a),requested=!!a?.laserOn;
 const name=fitted==='ir'?'IR LASER':'LASER';
 return {fitted:!!fitted,pressed:!!fitted&&requested,disabled:!laserEditable(a,phase,replay),
  text:name+' '+(active?(active==='ir'&&!nvgOperational(a)?'ON · NVG UP':'ON'):requested?'STOWED':'OFF')};
}
