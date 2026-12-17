/** Fieldwork artwork landmarks. One immutable view per assembled model for
 * the pose rig, inspection, effects and existing deterministic game projection.
 * Coordinates are unscaled, mesh-local artwork units: +X forward, +Y up.
 * The actor supplies shoulder/wrist constraints; this file owns no pose state. */
import type {WeaponId} from './breach-combat.ts';
import {resolveWeaponAssembly,WEAPON_PLATFORMS,
 type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {AR_VISUAL_ANATOMY,AK_VISUAL_ANATOMY,HK_VISUAL_ANATOMY,FAL_VISUAL_ANATOMY,FNC_VISUAL_ANATOMY}
 from './weapons/geometry/weapon-receiver-anatomy.ts';
import {hkBarrelArt} from './weapons/geometry/hk-barrel-profiles.ts';
import {riflePoseContacts,type RiflePoseContacts} from './breach-weapon-contact-zones.ts';
import {glockArtSockets,type GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {casingPort,GLOCK_CASING_PORT} from './breach-casing-sockets.ts';

export type WeaponSocket=Readonly<{x:number;y:number;z:number}>;
export const WEAPON_ART_FORWARD:WeaponSocket=Object.freeze({x:1,y:0,z:0});
const ART_ORIGIN:WeaponSocket=Object.freeze({x:0,y:0,z:0});
const point=(x:number,y:number,z:number):WeaponSocket=>Object.freeze({x,y,z});
export const HELD_PISTOL_ART_SCALE=.50;
export const hasShoulderStock=(config?:WeaponConfiguration):boolean=>
 config?.stockPosition!=='folded'&&
 !(config?.build?.family==='r870'&&
   (config.build.parts.stock==='r870-pistol-only'||config.build.parts.stock==='r870-birdshead-only'))&&
 !(config?.weapon==='smg'&&config.build?.parts.receiver==='hk-mp5k-stockless'&&
   config.build.parts.stock==='hk-mp5k-cap');

export type PistolLandmarks=Readonly<{
 kind:'pistol';forward:WeaponSocket;muzzle:WeaponSocket;pivot:WeaponSocket;
 muzzleFromPivot:WeaponSocket;ejectionFromPivot:WeaponSocket;scale:number;
 primary:WeaponSocket;support:WeaponSocket;shoulderContact:null;
 sight:WeaponSocket;magazine:WeaponSocket;reloadControl:WeaponSocket;
}>;
const pistolCache=new Map<GlockAppearanceId,PistolLandmarks>();
const relative=(v:WeaponSocket,pivot:WeaponSocket)=>
 point(v.x-pivot.x,v.y-pivot.y,v.z-pivot.z);
function pistolLandmarks(id:GlockAppearanceId):PistolLandmarks{
 const cached=pistolCache.get(id);if(cached)return cached;
 const a=glockArtSockets(id),pivot=a.holsterPivot;
 const result:PistolLandmarks=Object.freeze({
  kind:'pistol',forward:WEAPON_ART_FORWARD,muzzle:a.muzzle,pivot,
  muzzleFromPivot:relative(a.muzzle,pivot),ejectionFromPivot:relative(GLOCK_CASING_PORT,pivot),
  scale:HELD_PISTOL_ART_SCALE,primary:a.primaryGrip,support:a.supportGrip,
  shoulderContact:null,sight:a.sightLine,magazine:a.magazineSeat,reloadControl:a.slideGrip
 });
 pistolCache.set(id,result);
 return result;
}
export type WeaponPresentationSockets=Readonly<{
 kind:'primary';forward:WeaponSocket;pivot:WeaponSocket;
 shoulderContact:WeaponSocket|null;ejection:WeaponSocket;
 /** Optional authored family contacts, distinct from the legacy pose anchors. */
 poseContacts:RiflePoseContacts|null;mountedSupport:WeaponSocket|null;
 stock:WeaponSocket;primary:WeaponSocket;support:WeaponSocket;
 magazine:WeaponSocket;muzzle:WeaponSocket;sight:WeaponSocket;
 /** Visible bolt catch / charging handle gesture, in genuine family art space. */
 reloadControl:WeaponSocket;
 lengthScale:number;magazinePart:string|null;
}>;
function primaryLandmarks(id:WeaponId,
 configuration?:WeaponConfiguration):WeaponPresentationSockets{
 const config=configuration?.weapon===id?configuration:undefined;
 const cached=config?primaryConfigured.get(config):primaryClassic.get(id);
 if(cached)return cached;
 const a=config?resolveWeaponAssembly(config):WEAPON_PLATFORMS[id];
 const build=config?.build;
 const hkArt=build?.family==='hk'?hkBarrelArt(build.parts.barrel):null;
 const anatomy=build?.family==='ar'?AR_VISUAL_ANATOMY:
  build?.family==='ak'?AK_VISUAL_ANATOMY:
  build?.family==='hk'?HK_VISUAL_ANATOMY:
  build?.family==='fal'?FAL_VISUAL_ANATOMY:
  build?.family==='fnc'?FNC_VISUAL_ANATOMY:null;
 const stock=point(a.stockX,0,0);
 const poseContacts=riflePoseContacts(id,config);

 const result:WeaponPresentationSockets=Object.freeze({
  kind:'primary',forward:WEAPON_ART_FORWARD,pivot:ART_ORIGIN,
  stock,shoulderContact:hasShoulderStock(config)?poseContacts?.stock??stock:null,
  poseContacts,mountedSupport:poseContacts?.mountedSupport??null,ejection:Object.freeze(casingPort(id,config)),
  primary:point(a.primaryX,a.primaryY,1.8),
  support:point(a.supportX,a.supportY,-1.6),
  magazine:point(anatomy?.magwellCenterX??3,anatomy?.magazineTopY??-4,0),
  // AR latch on support-side receiver, AK handle on firing-side, HK
  // distinctive left/front cocking tube (MP5K uses shorter furniture).
  reloadControl:Object.freeze(build?.family==='ar'?{
   x:(anatomy?.magwellCenterX??1)-1.10,
   y:(anatomy?.magazineTopY??-2.15)+2.75,z:-2.85
  }:build?.family==='ak'?{
   x:(anatomy?.magwellCenterX??1)+.65,y:1.75,z:2.7
  }:build?.family==='fal'?{
   x:-4.8,y:.52,z:-2.4
  }:build?.family==='fnc'?{
   x:.42,y:.61,z:2.00
  }:build?.family==='hk'?{
   x:(hkArt?.handguardStartX??4)+.20,y:1.45,z:-2.70
  }:build?.family==='g36'?{
   // Receiver-top ambidextrous cocking handle below the carry handle.
   x:1.65,y:2.28,z:-.75
  }:{x:1,y:2.2,z:-2.7}),
  muzzle:point(a.muzzleX,'muzzleY' in a?a.muzzleY:0,0),
  sight:point(-1,'sightHeight' in a?a.sightHeight:2.6,0),
  // A shotgun's six-slot visual 'magazine' is a permanently fixed tube.
  // It is never a removable feed-lip socket for magazine choreography.
  lengthScale:a.lengthScale,magazinePart:id==='shotgun'?null:
   build?.parts.magazine??null
 });
 if(config)primaryConfigured.set(config,result);else primaryClassic.set(id,result);
 return result;
}
const primaryConfigured=new WeakMap<WeaponConfiguration,WeaponPresentationSockets>();
const primaryClassic=new Map<WeaponId,WeaponPresentationSockets>();

export function weaponLandmarks(id:WeaponId,configuration?:WeaponConfiguration):WeaponPresentationSockets;
export function weaponLandmarks(id:GlockAppearanceId):PistolLandmarks;
export function weaponLandmarks(id:WeaponId|GlockAppearanceId,configuration?:WeaponConfiguration){
 return id in WEAPON_PLATFORMS?primaryLandmarks(id as WeaponId,configuration):
  pistolLandmarks(id as GlockAppearanceId);
}
/** Legacy name for reload/inspection consumers; no second resolver. */
export const weaponPresentationSockets=primaryLandmarks;
