/** Build 26.02: the same gun mount that casts the visible cone also
 * supplies gameplay illumination, from the actual clearance-retracted rail.
 * Do not reveal opponents or alter perception here.
 */
import type {Door,Obstacle,Segment} from './breach-core.ts';
import type {TeamActor} from './breach-game.ts';
import type {IlluminationSource} from './equipment-light-field.ts';
import {weaponClearance} from './breach-weapon-clearance.ts';
import {visibleLightEmitting,infraredLightEmitting} from './equipment-weapon-light-operations.ts';
import {operatorLightBeam}
 from './equipment-weapon-light-beam.ts';
/** Optional true world geometry keeps old callers compatible while the
 * Session acquisition path passes actual moved cover and site walls. */
export function activeWeaponLightSources(actors:readonly TeamActor[],
 doors:readonly Door[],geometry?:{cover:readonly Obstacle[];walls:readonly Segment[]}):IlluminationSource[]{
 const result:IlluminationSource[]=[];
 for(const a of actors){
  if(!visibleLightEmitting(a))
   continue;
  const clearance=weaponClearance({x:a.p.x,z:a.p.y,
   heading:a.heading,weaponYaw:a.weaponYaw,
   shoulderOffset:a.aimSideOffset??0,weapon:a.weapon,
   weaponConfiguration:a.weaponConfiguration,
   aim:a.aim,velocity:a.velocity,recoil:a.recoil,
   posture:a.posture},doors,geometry?.cover,geometry?.walls);
  const beam=operatorLightBeam(a,clearance.muzzle);
  result.push({id:'weapon:'+a.id,...beam,enabled:true});
 }
 return result;
}

/** Separate invisible channel; no normal-renderer emitter and no sight permit. */
export function activeInfraredSources(actors:readonly TeamActor[]):IlluminationSource[]{
 return actors.filter(infraredLightEmitting).map(a=>({id:'ir:'+a.id,p:{...a.p},heading:a.heading,range:120,halfAngle:.48,intensity:.72,enabled:true}));
}
