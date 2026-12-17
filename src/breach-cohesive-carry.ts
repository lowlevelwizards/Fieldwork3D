/** HA19: one quieter torso and one firearm-relative grip chain.
 * Pure pose inputs only; no render history or post-IK smoothing. */
import * as THREE from 'three';
import type {BodyMotion} from './breach-body-motion.ts';
import type {WeaponFit} from './breach-weapon-pose.ts';
import type {RiflePoseContacts} from './breach-weapon-contact-zones.ts';
import {defaultCatalogReference,initialWeaponFamilyBuild} from './equipment-weapon-families.ts';
import {initialWeaponConfiguration,type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {weaponLandmarks} from './breach-weapon-presentation.ts';
import type {WeaponId} from './breach-combat.ts';
const classicContacts=new Map<WeaponId,RiflePoseContacts|null>();
const configContacts=new WeakMap<WeaponConfiguration,RiflePoseContacts|null>();
/** Legacy saves still display the catalog family geometry. Use the exact
 * same fallback family for support furniture and the actual rendered scale. */
export function cohesiveCarryContacts(weapon:WeaponId,configuration?:WeaponConfiguration):RiflePoseContacts|null{
 const config=configuration?.weapon===weapon?configuration:undefined;
 const cached=config?configContacts.get(config):classicContacts.get(weapon);
 if(cached!==undefined)return cached;
 const base=config??initialWeaponConfiguration(weapon);
 const build=base.build??initialWeaponFamilyBuild(defaultCatalogReference(weapon).id);
 const landmarks=weaponLandmarks(weapon,config);
 const range=landmarks.poseContacts??(build?weaponLandmarks(weapon,{...base,build}).poseContacts:null);
 const result=range?{...range,scale:landmarks.lengthScale}:null;
 if(config)configContacts.set(config,result);else classicContacts.set(weapon,result);
 return result;
}
const unit=(x:number)=>Math.max(0,Math.min(1,x));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function cohesiveTorso(m:BodyMotion,speed:number,direction:number,crouch:boolean,weight:number){
 const t=unit(weight),s=unit(speed/72);
 // Preserve the sustained lean into travel. Attenuate the short repeated
 // unload/swing/landing accents, not the whole character or the foot IK.
 const forward=-Math.cos(direction)*s*.075*(crouch?.55:1);
 const side=Math.sin(direction)*s*.045*(crouch?.55:1);
 return {forward:mix(m.torsoForward,forward+(m.torsoForward-forward)*.27,t),
  side:mix(m.torsoSide,side+(m.torsoSide-side)*.30,t),
  yaw:m.torsoYaw*mix(1,.25,t),pelvisY:m.pelvisY*mix(.5,.16,t),
  pelvisSide:m.pelvisSide*mix(.75,.32,t),chestLift:m.chestLift*mix(1.4,.40,t)};
}
/** Closest preferred palm on the actual weapon furniture inside the
 * comfortable arm sphere. Continuous projection, no fraction audition.
 * If there is no intersection, return the closest actual grip and let
 * ordinary reach diagnostics expose the unresolved distance. */
export function reachableSupportOnSegment(near:THREE.Vector3,far:THREE.Vector3,
 preferred:THREE.Vector3,shoulder:THREE.Vector3,radius=19.25):THREE.Vector3{
 const axis=far.clone().sub(near),lengthSq=axis.lengthSq();
 if(lengthSq<1e-8)return near.clone();
 const closest=shoulder.clone().sub(near).dot(axis)/lengthSq;
 const preferredT=preferred.clone().sub(near).dot(axis)/lengthSq;
 const d=near.clone().addScaledVector(axis,closest).distanceToSquared(shoulder);
 const half=Math.sqrt(Math.max(0,(radius*radius-d)/lengthSq));
 const lo=Math.max(0,closest-half),hi=Math.min(1,closest+half);
 const t=lo<=hi?Math.max(lo,Math.min(hi,preferredT)):unit(closest);
 return near.clone().addScaledVector(axis,t);
}
export function cohesiveSupportFit(fit:WeaponFit,contacts:RiflePoseContacts,
 shoulder:THREE.Vector3):WeaponFit{
 const local=(v:{x:number;y:number;z:number})=>new THREE.Vector3(v.x*contacts.scale,v.y,v.z)
  .applyEuler(fit.rotation).add(fit.origin);
 const support=reachableSupportOnSegment(local(contacts.support.near),local(contacts.support.far),fit.support,shoulder);
 // Only the actual support palm may move along the furniture. No stock,
 // receiver, firing grip, muzzle or primary transform is moved.
 const supportGap=Math.max(0,support.distanceTo(shoulder)-19.92);
 const originalGap=Math.max(0,fit.support.distanceTo(shoulder)-19.92);
 return {...fit,support,twoHanded:fit.primaryReachable&&supportGap===0,
  contactError:Math.max(0,fit.contactError-originalGap)+supportGap};
}
