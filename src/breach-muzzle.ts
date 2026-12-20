import {REST_SHOULDER_REACH} from './breach-cover-rest-fit.ts';
import {cohesiveCarryContacts,cohesiveSupportFit} from './breach-cohesive-carry.ts';
import {handlingProfile} from './breach-handling-profiles.ts';
import {ANATOMY} from './breach-anatomy.ts';
/** Shared shot-time muzzle construction: the barrel tip is the tip of
 * the same rigid gun geometry rendered by the operator rig.
 * This function is pure with respect to rendering and only runs on firing.
 */
import * as THREE from 'three';
import type {CasingPort} from './breach-casing-sockets.ts';
import type {WeaponId} from './breach-combat.ts';
import type {GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {secondaryMuzzleAtShot} from './secondary-shot-geometry.ts';
import type {Handling,HandlingIntent,ShortRoute} from './breach-weapon-pose.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {weaponLandmarks} from './breach-weapon-presentation.ts';
import {assessVisualCompactFit,fitWeaponPose,handlingPose,
  shortStockSourceHandling} from './breach-weapon-pose.ts';
import {equipmentStockPush} from './breach-anatomy.ts';
import {legRestRise} from './breach-leg-geometry.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
export type MuzzleSample={x:number;y:number;z:number;yaw:number;pitch:number;
  ejection?:CasingPort};
export type MuzzleInput={x:number;z:number;heading:number;
  weaponYaw:number;weapon:WeaponId;aim:number;velocity:number;
  /** Present only when an issued Glock is settled in the firing hand. */
  secondaryWeapon?:GlockAppearanceId;
  weaponConfiguration?:WeaponConfiguration;
  recoil:number;obstruction?:boolean;friendlyNear?:boolean;
  sampleEjection?:boolean;
  threatRange?:number|null;clearanceRetraction?:number;
  visualCompact?:boolean;pistolCompact?:number;shortCompression?:number;shortFrom?:Handling;shortRoute?:ShortRoute;
  handlingIntent?:HandlingIntent;friendlyAhead?:boolean;
  /** Explicit clearance carry selected by same shared policy. */
  carryOverride?:Handling;carryBlend?:number;carryFrom?:Handling;progressiveReady?:boolean;
  shoulderOffset?:number;shoulderPullback?:number;
  posture?:'stand'|'crouch';
  coverStanceDrop?:number;
  /** Fixed-tick vertical offset for a verified Fieldwork cover rest. */
  coverRestLift?:number;
  coverRestGrip?:boolean;
  equipment?:EquipmentLoadout};
export const MUZZLE_TIP=19.5;
type SpanPoint={x:number;y:number;z:number};
export type WeaponSpanSample=MuzzleSample&{rear?:SpanPoint;grips?:readonly SpanPoint[];twoHanded?:boolean;compactCost?:()=>number|undefined};
export function muzzleAtShot(p:MuzzleInput):MuzzleSample{
 return sampleWeaponSpan(p,false);
}
/** Optional rear landmark for a clearance query. Ordinary shot events,
 * replay data and public muzzle samples keep their original shape. */
export function sampleWeaponSpan(p:MuzzleInput,span=true,grips=false,displayLateralClearance=false):WeaponSpanSample{
  if(p.secondaryWeapon)return secondaryMuzzleAtShot({...p,weapon:p.secondaryWeapon},span&&grips);
  const handling=p.carryOverride??handlingPose({aim:p.aim,moving:Math.min(1,p.velocity/72),
    obstruction:!!p.obstruction,friendlyNear:!!p.friendlyNear,
    threatRange:p.threatRange,weapon:p.weapon,
    friendlyAhead:p.friendlyAhead,intent:p.handlingIntent});
  const configuration=p.weaponConfiguration?.weapon===p.weapon?
    p.weaponConfiguration:undefined;
  let fit=fitWeaponPose({weapon:p.weapon,handling,configuration,
    yaw:-p.weaponYaw+p.heading,recoil:p.recoil*6,
    shoulderOffset:p.shoulderOffset,displayLateralClearance,
    shoulderPullback:p.shoulderPullback,
    aimBlend:p.aim,clearanceRetraction:p.clearanceRetraction,
    visualCompact:grips&&p.visualCompact,shortCompression:p.shortCompression,shortRoute:p.shortRoute,
    shortFrom:p.shortFrom??shortStockSourceHandling(p.aim,
      Math.min(1,p.velocity/72),p.weapon,!!p.friendlyNear),
    armorPush:equipmentStockPush(p.equipment),
    blendFrom:p.carryBlend!==undefined?p.carryFrom??'ready':undefined,
    blendAlpha:p.carryBlend,progressiveReady:p.progressiveReady});
  if(p.coverRestGrip&&grips){
    const contacts=cohesiveCarryContacts(p.weapon,configuration);
    const profile=handlingProfile(handling,p.weapon);
    const shoulder=new THREE.Vector3(ANATOMY.shoulderLeft.x+profile.supportShoulderForward+REST_SHOULDER_REACH,
      ANATOMY.shoulderLeft.y+profile.shoulderLift,ANATOMY.shoulderLeft.z+profile.shoulderInward);
    const right=new THREE.Vector3(ANATOMY.shoulderRight.x+profile.firingShoulderForward,
      ANATOMY.shoulderRight.y+profile.shoulderLift,ANATOMY.shoulderRight.z-profile.shoulderInward);
    fit={...fit,primaryReachable:fit.primary.distanceTo(right)<=19.8};
    if(contacts)fit=cohesiveSupportFit(fit,contacts,shoulder);
    else fit={...fit,twoHanded:fit.primaryReachable&&fit.support.distanceTo(shoulder)<=19.8};
  }
  const art=weaponLandmarks(p.weapon,configuration);
  const tip=art.muzzle;
  const local=new THREE.Vector3(tip.x*art.lengthScale,tip.y,tip.z)
    .applyEuler(fit.rotation).add(fit.origin);
  const worldUp=new THREE.Vector3(0,1,0);
  const chest=26+legRestRise(p.velocity,p.posture??'stand')-
    (p.posture==='crouch'?8:0)-(p.coverStanceDrop??0)+(p.coverRestLift??0);
  const ejection=p.sampleEjection?(()=>{
    const socket=art.ejection;
    const v=new THREE.Vector3(socket.x*art.lengthScale,socket.y,socket.z)
      .applyEuler(fit.rotation).add(fit.origin).applyAxisAngle(worldUp,-p.heading);
    return {x:p.x+v.x,y:chest+v.y,z:p.z+v.z};
  })():undefined;
  const axis=new THREE.Vector3(art.forward.x,art.forward.y,art.forward.z).applyEuler(fit.rotation)
    .applyAxisAngle(worldUp,-p.heading).normalize();
  local.applyAxisAngle(worldUp,-p.heading);
  // Must agree with the visible neutral chest: no render-time history.
  const rear=span?fit.stock.applyAxisAngle(worldUp,-p.heading):undefined;
  const sample:WeaponSpanSample={x:p.x+local.x,y:chest+local.y,
    z:p.z+local.z,
    yaw:Math.atan2(axis.z,axis.x),
    pitch:Math.atan2(axis.y,Math.hypot(axis.x,axis.z)),
    ...(ejection?{ejection}:{})};
  if(rear){
    sample.rear={x:p.x+rear.x,y:chest+rear.y,z:p.z+rear.z};
    sample.twoHanded=fit.twoHanded;
    if(grips){
      if(p.visualCompact&&handling==='short'){
        // Evaluate against unchanged chest-local landmarks only after
        // the cheaper geometry probe passes.
        const localFit={...fit,stock:rear.clone().applyAxisAngle(worldUp,p.heading),
          primary:fit.primary.clone(),support:fit.support.clone()};
        let assessed=false,cost:number|undefined;
        sample.compactCost=()=>{
          if(!assessed){
            cost=assessVisualCompactFit({weapon:p.weapon,configuration,
              armorPush:equipmentStockPush(p.equipment)},localFit)?.cost;
            assessed=true;
          }
          return cost;
        };
      }
      // The legacy fit flag precedes offset/pullback translation. A
      // presentation candidate must check the translated contact points.
      if(!p.coverRestGrip&&handling!=='short'&&(p.shoulderOffset||p.shoulderPullback)){
        const reachable=(v:THREE.Vector3,z:number)=>
          (v.x-1)**2+(v.y-4)**2+(v.z-z)**2<=19.9**2;
        sample.twoHanded=reachable(fit.primary,7)&&reachable(fit.support,-7);
      }
      sample.grips=[fit.primary,fit.support].map(point=>{
        point.applyAxisAngle(worldUp,-p.heading);
        return {x:p.x+point.x,y:chest+point.y,z:p.z+point.z};
      });
    }
  }
  return sample;
}
