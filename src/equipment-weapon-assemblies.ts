/** Equipment 19.01: pure curated weapon configurations.
 * Local dimensions match the existing rigid firearm coordinate system:
 * stock lies at negative X, muzzle at positive X. Visible gun scale is
 * applied once by the operator rig and shot-time muzzle solver.
 * This module does not depend on Three.js, rendering or DOM state.
 */
import type {WeaponId} from './breach-combat.ts';
import {normalizedStockPosition,positionedStockX}
 from './weapon-stock-position.ts';
import {arBarrelArt,AR_VISUAL_AXIS_Y} from './weapons/geometry/ar-barrel-profiles.ts';
import {akBarrelArt} from './weapons/geometry/ak-barrel-profiles.ts';
import {hkBarrelArt} from './weapons/geometry/hk-barrel-profiles.ts';
import {falBarrelArt} from './weapons/geometry/fal-barrel-profiles.ts';
import {G36_E0_FACTORY as G36} from './weapons/geometry/g36-family-contract.ts';
import {g36FrontEnd,g36SupportRange} from './weapons/geometry/g36-variant-parts.ts';
import {R870_P07} from './weapons/geometry/r870-art-contract.ts';
import {r870Barrel,r870Tube} from './weapons/geometry/r870-front-p14.ts';
import {r870RearPair,R870_REAR_PARTS} from './weapons/geometry/r870-rear-p12.ts';
import {EQUIPMENT_CATALOG} from './equipment-catalog.ts';
import {readOpticAppearance,type OpticAppearance} from './weapons/geometry/optic-appearance.ts';
import {opticProfile} from './weapons/geometry/optic-profiles.ts';
import {resolveMountedAccessoryLayout} from './weapons/geometry/mounted-accessory-layout.ts';
import {physicalWeaponMountSlots} from './weapons/geometry/weapon-physical-mount-slots.ts';
import {readMountSelections,copyMountSelections,sameMountSelections,
 type MountSelections} from './weapons/geometry/weapon-mount-selections.ts';
import {FAMILY_PARTS,FAMILY_PART_SLOTS,familyPreset,initialWeaponFamilyBuild,
 readWeaponFamilyBuild,setWeaponFamilyPart as changeFamilyPart,
 type FamilyPartSlot,type WeaponFamilyBuild}
 from './equipment-weapon-families.ts';

/** Mount is distinct from optic: a classic HK claw base can hold a sight. */
export type WeaponAttachmentSlot='opticMount'|'optic'|'muzzle'|'foregrip'|'stock'|'light'|'laser'|'sling';
export const WEAPON_ATTACHMENT_SLOTS:readonly WeaponAttachmentSlot[]=
 ['opticMount','optic','muzzle','foregrip','stock','light','laser','sling'];
export type WeaponConfiguration={
 version:1;weapon:WeaponId;slots:Record<WeaponAttachmentSlot,string>;
 /** Authored visual family. Missing builds resolve to a real current family. */
 build?:WeaponFamilyBuild;
 /** Optional stable physical intent; absent on all pre-M2.6 saves. */
 mountSelections?:MountSelections;
 /** Cosmetic only; existing attachment IDs still own gameplay and inventory. */
 opticAppearance?:OpticAppearance;
 /** Absent means deployed for every pre-H2 save. */
 stockPosition?:'folded'|'collapsed';
};
export type WeaponAttachment={
 id:string;name:string;slot:WeaponAttachmentSlot;
 compatible:readonly WeaponId[];massKg:number;
 /** How far ahead of the receiver the added mass is centered, in model units. */
 massX:number;
 /** Only a muzzle device changes the rigid muzzle tip. */
 muzzleExtension?:number;
 /** Only stocks move the rigid shoulder contact. */
 stockShift?:number;
 /** Only fore-end attachments change support hand X. */
 supportShift?:number;
 /** Visual mount position relative to weapon receiver. */
 mountX:number;mountY:number;mountZ:number;
 /** Optic alignment above the receiver. */
 sightHeight?:number;
};
const ALL:readonly WeaponId[]=['carbine','smg','rifle','shotgun'];
const LONG:readonly WeaponId[]=['carbine','rifle'];
const RAIL:readonly WeaponId[]=['carbine','smg','rifle'];
const ids=(a:readonly WeaponId[])=>a;
export const WEAPON_ATTACHMENTS:Readonly<Record<string,WeaponAttachment>>={
 'optic-irons':{id:'optic-irons',name:'Iron Sights',slot:'optic',compatible:ALL,
  massKg:0,massX:0,mountX:0,mountY:2.6,mountZ:0,sightHeight:2.6},
 'optic-g36-integrated':{id:'optic-g36-integrated',name:'Original G36 Integral Dual Optic',
  slot:'optic',compatible:['rifle','carbine'],massKg:0,massX:0,
  mountX:-1.30,mountY:G36.lowerSightY,mountZ:0,sightHeight:G36.lowerSightY},
 'optic-g36-single':{id:'optic-g36-single',name:'Original G36 Single Carry-Handle Optic',
  slot:'optic',compatible:['rifle','carbine'],massKg:0,massX:0,
  mountX:-1.30,mountY:G36.lowerSightY,mountZ:0,sightHeight:G36.lowerSightY},
 'optic-reflex':{id:'optic-reflex',name:'Reflex Sight',slot:'optic',compatible:ALL,
  massKg:.16,massX:2,mountX:0,mountY:2.6,mountZ:0,sightHeight:4.4},
 'optic-magnified':{id:'optic-magnified',name:'Magnified Optic',slot:'optic',compatible:LONG,
  massKg:.46,massX:1,mountX:-1,mountY:2.6,mountZ:0,sightHeight:4.8},
 'optic-kashtan-ak':{id:'optic-kashtan-ak',name:'1P78 Kashtan · AK Side Mount',
  slot:'optic',compatible:LONG,massKg:.49,massX:-1.80,
  mountX:-1.80,mountY:4.72,mountZ:-.48,sightHeight:4.72},
 'optic-kashtan-p':{id:'optic-kashtan-p',name:'1P78 Kashtan P · Picatinny',
  slot:'optic',compatible:LONG,massKg:.41,massX:-1.52,
  mountX:-1.52,mountY:4.55,mountZ:0,sightHeight:4.55},
 /** Factory rail (AR/railed AK) is still integral; none means no added mount. */
 'optic-mount-none':{id:'optic-mount-none',name:'No Added Optic Mount',
  slot:'opticMount',compatible:ALL,massKg:0,massX:0,
  mountX:0,mountY:0,mountZ:0},
 /** Preserve the old HK accessory ID and paid inventory when migrating. */
 'optic-hk-claw':{id:'optic-hk-claw',name:'HK Claw Top Rail',
  slot:'opticMount',compatible:RAIL,massKg:.14,massX:-1.60,
  mountX:-1.60,mountY:4.05,mountZ:0,sightHeight:4.35},
 /** Receiver-specific Soviet/Russian-style side bracket; neither a factory
  * optic nor an adapter fitted automatically to every AK.
  */
 'optic-ak-side-picatinny':{id:'optic-ak-side-picatinny',
  name:'AK Side-Dovetail Picatinny Bridge',slot:'opticMount',
  compatible:LONG,massKg:.18,massX:-2.02,
  mountX:-2.02,mountY:3.36,mountZ:0,sightHeight:4.50},
 'muzzle-bare':{id:'muzzle-bare',name:'Bare Muzzle',slot:'muzzle',compatible:ALL,
  massKg:0,massX:19.5,mountX:19.5,mountY:0,mountZ:0,muzzleExtension:0},
 'muzzle-hider':{id:'muzzle-hider',name:'Flash Hider',slot:'muzzle',compatible:ALL,
  massKg:.09,massX:20,mountX:19.5,mountY:0,mountZ:0,muzzleExtension:.8},
 'muzzle-brake':{id:'muzzle-brake',name:'Muzzle Brake',slot:'muzzle',compatible:ALL,
  massKg:.16,massX:20,mountX:19.5,mountY:0,mountZ:0,muzzleExtension:1.1},
 'muzzle-suppressor':{id:'muzzle-suppressor',name:'Suppressor',slot:'muzzle',compatible:RAIL,
  massKg:.48,massX:22.25,mountX:19.5,mountY:0,mountZ:0,muzzleExtension:5.5},
 'foregrip-none':{id:'foregrip-none',name:'Standard Fore-end',slot:'foregrip',compatible:ALL,
  massKg:0,massX:5,mountX:6,mountY:-1.5,mountZ:0,supportShift:0},
 'foregrip-handstop':{id:'foregrip-handstop',name:'Handstop',slot:'foregrip',compatible:RAIL,
  massKg:.08,massX:5,mountX:6,mountY:-1.5,mountZ:0,supportShift:1.2},
 'foregrip-vertical':{id:'foregrip-vertical',name:'Vertical Grip',slot:'foregrip',compatible:RAIL,
  massKg:.16,massX:6,mountX:6,mountY:-1.5,mountZ:0,supportShift:1.4},
 'stock-standard':{id:'stock-standard',name:'Standard Stock',slot:'stock',compatible:ALL,
  massKg:0,massX:-11,mountX:-10,mountY:0,mountZ:0,stockShift:0},
 'stock-compact':{id:'stock-compact',name:'Compact Stock',slot:'stock',compatible:RAIL,
  massKg:-.10,massX:-11,mountX:-10,mountY:0,mountZ:0,stockShift:2.4},
 'stock-extended':{id:'stock-extended',name:'Extended Stock',slot:'stock',compatible:LONG,
  massKg:.20,massX:-14,mountX:-10,mountY:0,mountZ:0,stockShift:-2.2},
 'light-none':{id:'light-none',name:'No Weapon Light',slot:'light',compatible:ALL,
  massKg:0,massX:8,mountX:9,mountY:-.5,mountZ:2.4},
 'light-compact':{id:'light-compact',name:'Compact Weapon Light',slot:'light',compatible:RAIL,
  massKg:.14,massX:9,mountX:9,mountY:-.5,mountZ:2.4},
 'laser-none':{id:'laser-none',name:'No Laser',slot:'laser',compatible:ALL,massKg:0,massX:0,mountX:9,mountY:0,mountZ:0},
 'laser-red':{id:'laser-red',name:'Red Laser',slot:'laser',compatible:RAIL,massKg:.08,massX:9,mountX:9,mountY:0,mountZ:0},
 'laser-green':{id:'laser-green',name:'Green Laser',slot:'laser',compatible:RAIL,massKg:.10,massX:9,mountX:9,mountY:0,mountZ:0},
 'laser-ir':{id:'laser-ir',name:'IR Laser',slot:'laser',compatible:RAIL,massKg:.11,massX:9,mountX:9,mountY:0,mountZ:0},
 'sling-none':{id:'sling-none',name:'No Sling',slot:'sling',compatible:ALL,
  massKg:0,massX:0,mountX:-12,mountY:0,mountZ:0},
 'sling-two-point':{id:'sling-two-point',name:'Two-Point Sling',slot:'sling',compatible:ALL,
  massKg:.13,massX:-2,mountX:-12,mountY:0,mountZ:0},
 'sling-single-point':{id:'sling-single-point',name:'Single-Point Sling',slot:'sling',compatible:ALL,
  massKg:.10,massX:-3,mountX:-5,mountY:0,mountZ:0},
 'sling-traditional':{id:'sling-traditional',name:'Traditional Two-Point Sling',slot:'sling',compatible:ALL,
  massKg:.12,massX:-2,mountX:-12,mountY:0,mountZ:0}
};
void ids;
export type PlatformGeometry={
 weapon:WeaponId;lengthScale:number;baseMassKg:number;baseBalanceX:number;
 stockX:number;primaryX:number;primaryY:number;supportX:number;supportY:number;
 muzzleX:number;
};
/** Grip sockets measured against the actual receiver/pistol-grip and guard
 * mesh extents in breach-weapon-geometry.ts. Never use a single grip position
 * for every platform: that placed hands inside empty receiver space.
 */
export const WEAPON_PLATFORMS:Readonly<Record<WeaponId,PlatformGeometry>>={
 carbine:{weapon:'carbine',lengthScale:.86,baseMassKg:EQUIPMENT_CATALOG['primary-carbine'].massKg,
  baseBalanceX:1,stockX:-13.5,primaryX:0,primaryY:-2.7,supportX:8,supportY:-1.55,muzzleX:19.5},
 smg:{weapon:'smg',lengthScale:.73,baseMassKg:EQUIPMENT_CATALOG['primary-smg'].massKg,
  baseBalanceX:0,stockX:-13.5,primaryX:1.7,primaryY:-2.7,supportX:6,supportY:-1.3,muzzleX:19.5},
 rifle:{weapon:'rifle',lengthScale:.94,baseMassKg:EQUIPMENT_CATALOG['primary-rifle'].massKg,
  baseBalanceX:1.8,stockX:-13.5,primaryX:-4,primaryY:-3.25,supportX:8.5,supportY:-1.55,muzzleX:19.5},
 shotgun:{weapon:'shotgun',lengthScale:.92,baseMassKg:EQUIPMENT_CATALOG['primary-shotgun'].massKg,
  baseBalanceX:2,stockX:-13.5,primaryX:-2.9,primaryY:-3.25,supportX:8,supportY:-2,muzzleX:19.5}
};
const DEFAULT_IDS:Readonly<Record<WeaponAttachmentSlot,string>>={
 opticMount:'optic-mount-none',optic:'optic-irons',muzzle:'muzzle-bare',foregrip:'foregrip-none',
 stock:'stock-standard',light:'light-none',laser:'laser-none',sling:'sling-none'
};
export function initialWeaponConfiguration(weapon:WeaponId='carbine'):WeaponConfiguration{
 return {version:1,weapon,slots:{...DEFAULT_IDS}};
}
export const compatibleWeaponAttachment=(weapon:WeaponId,slot:WeaponAttachmentSlot,id:string)=>
 WEAPON_ATTACHMENTS[id]?.slot===slot&&WEAPON_ATTACHMENTS[id].compatible.includes(weapon);
/** Family guns use the established accessories without treating a generic
 * stock or rail attachment as interchangeable physical factory furniture.
 */
export function familyAccessoryAllowed(build:WeaponFamilyBuild,
 slot:WeaponAttachmentSlot,id:string,mount='optic-mount-none'):boolean{
 // The integrated factory dual sight is NOT a universal rifle accessory.
 if((id==='optic-g36-integrated'||id==='optic-g36-single')&&build.family!=='g36')return false;
 // Shotgun Police: plain bead, fixed tube, non-railed wooden pump.
 // Accessory surfaces are not interchangeable with generic rifle hardware.
 if(build.family==='r870'){
  if(slot==='stock')return id==='stock-standard';
  if(slot==='opticMount')return id==='optic-mount-none';
  if(slot==='optic')return id==='optic-irons';
  if(slot==='muzzle')return id==='muzzle-bare';
  if(slot==='foregrip')return id==='foregrip-none';
  if(slot==='light')return id==='light-none';
  if(slot==='laser')return id==='laser-none';
 }
 if(build.family==='g36'){
  const receiver=build.parts.receiver;
  const rail=receiver==='g36-rail-receiver';
  const guardRail=build.parts.handguard==='g36-handguard-k-rail';
  if(slot==='stock')return id==='stock-standard';
  if(slot==='opticMount')return id==='optic-mount-none';
  if(slot==='optic'){
   if(!rail)return id===(receiver==='g36-single-receiver'?
    'optic-g36-single':'optic-g36-integrated');
   if(id==='optic-irons')return true;
   return opticProfile(id)?.mount.standard==='picatinny';
  }
  if(slot==='foregrip')return id==='foregrip-none'||guardRail;
  if(slot==='light')return id==='light-none'||guardRail;
  if(slot==='laser')return id==='laser-none'||guardRail;
 }
 if(slot==='stock')return id==='stock-standard';
 // M1.1: physical mount eligibility belongs to the installed parts, not
 // receiver family names or a second renderer-only whitelist.
 const receiverMounts=FAMILY_PARTS[build.parts.receiver]?.mounts??[];
 const handguardMounts=FAMILY_PARTS[build.parts.handguard]?.mounts??[];
 const supports=(role:'optic'|'opticMount'|'foregrip',
  standard:'picatinny'|'hk-claw'|'ak-side-dovetail')=>
  [...receiverMounts,...handguardMounts].some(point=>
   point.role===role&&point.standard===standard);
 if(slot==='opticMount')return id==='optic-mount-none'||
  (id==='optic-hk-claw'&&supports('opticMount','hk-claw'))||
  (id==='optic-ak-side-picatinny'&&
   supports('opticMount','ak-side-dovetail'));
 // The SD is integral: never overlay a second detachable suppressor.
 if(slot==='muzzle'&&build.parts.receiver==='hk-mp5sd-integral')
  return id==='muzzle-bare';
 if(slot==='optic'&&id!=='optic-irons'){
  const optic=opticProfile(id);
  if(!optic||optic.mount.standard==='integrated')return false;
  // A direct side optic consumes the receiver dovetail; it cannot coexist
  // with an independent Picatinny bridge on that same physical interface.
  if(optic.mount.standard==='ak-side-dovetail')
   return mount==='optic-mount-none'&&build.family==='ak'&&
    supports('optic','ak-side-dovetail');
  if(optic.mount.standard!=='picatinny')return false;
  return supports('optic','picatinny')||
   (mount==='optic-hk-claw'&&supports('opticMount','hk-claw'))||
   (mount==='optic-ak-side-picatinny'&&
    supports('opticMount','ak-side-dovetail'));
 }
 if(slot==='foregrip'&&id!=='foregrip-none')
  return supports('foregrip','picatinny');
 return true;
}
/** Shared for Campaign and Quick Play; ownership is checked separately. */
export function weaponAttachmentAllowed(config:WeaponConfiguration,
 slot:WeaponAttachmentSlot,id:string):boolean{
 return (slot!=='laser'||id==='laser-none'||!!config.build&&physicalWeaponMountSlots(config.build,config.slots.opticMount).some(s=>s.role==='light'&&s.standard==='picatinny'))&&compatibleWeaponAttachment(config.weapon,slot,id)&&
  (config.build?familyAccessoryAllowed(config.build,slot,id,
   config.slots.opticMount):
   (id!=='optic-g36-integrated'&&(slot!=='opticMount'||id==='optic-mount-none')));
}

export function readWeaponConfiguration(raw:unknown,weapon:WeaponId):WeaponConfiguration{
 const result=initialWeaponConfiguration(weapon);
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||
  (raw as {version?:unknown}).version!==1)return result;
 const slots=(raw as {slots?:unknown}).slots;
 if(!slots||typeof slots!=='object'||Array.isArray(slots))return result;
 const source=slots as Record<string,unknown>;
 // Pre-mount saves stored the HK claw rail as an optic. Keep its same
 // paid ID but migrate it to the mount slot; avoid refund/ownership loss.
 const oldClaw=source.optic==='optic-hk-claw';
 for(const slot of WEAPON_ATTACHMENT_SLOTS){
  const id=oldClaw&&slot==='opticMount'?'optic-hk-claw':source[slot];
  if(typeof id==='string'&&compatibleWeaponAttachment(weapon,slot,id))
   result.slots[slot]=id;
 }
 const build=readWeaponFamilyBuild((raw as {build?:unknown}).build,weapon);
 if(build){
  result.build=build;
  for(const slot of WEAPON_ATTACHMENT_SLOTS)
   if(!familyAccessoryAllowed(build,slot,result.slots[slot],
    result.slots.opticMount))
    result.slots[slot]=build.family==='g36'&&slot==='optic'?
     (build.parts.receiver==='g36-rail-receiver'?'optic-irons':
      build.parts.receiver==='g36-single-receiver'?'optic-g36-single':
      'optic-g36-integrated'):DEFAULT_IDS[slot];
 }else{
  result.slots.opticMount=DEFAULT_IDS.opticMount;
  if(result.slots.optic==='optic-g36-integrated'||result.slots.optic==='optic-g36-single')
   result.slots.optic=DEFAULT_IDS.optic;
 }
 const positions=readMountSelections(
  (raw as {mountSelections?:unknown}).mountSelections,result.slots);
 if(positions)result.mountSelections=positions;
 const appearance=readOpticAppearance(result.slots.optic,(raw as {opticAppearance?:unknown}).opticAppearance);
 if(appearance)result.opticAppearance=appearance;
 if(result.build){
  const state=normalizedStockPosition(result.build.parts.stock,
   (raw as {stockPosition?:unknown}).stockPosition);
  if(state!=='deployed')result.stockPosition=state;
 }
 return result;
}
export function setWeaponAttachment(config:WeaponConfiguration,slot:WeaponAttachmentSlot,
 id:string):WeaponConfiguration{
 if(!WEAPON_ATTACHMENT_SLOTS.includes(slot)||
  !weaponAttachmentAllowed(config,slot,id))return config;
 if(config.slots[slot]===id)return config;
 // Tighten NEW installations only. The V1 reader still retains historical
 // items without destructively rewriting saves or Campaign stock.
 if(config.build&&
  ((slot==='light'&&id!=='light-none')||
   (slot==='foregrip'&&id!=='foregrip-none'))&&
  !physicalWeaponMountSlots(config.build,config.slots.opticMount).some(s=>
   s.role===slot&&s.standard==='picatinny'))return config;
 // Removing a mount makes its optic invalid: reset just that dependency.
 // Keep this as one immutable transaction without introducing V2 saves.
 const mounts=copyMountSelections(config.mountSelections);
 if(mounts&&(slot==='optic'||slot==='foregrip'||slot==='light'||slot==='laser'))
  delete mounts[slot];
 const next=readWeaponConfiguration({...config,
  mountSelections:mounts,slots:{...config.slots,[slot]:id}},config.weapon);
 if(next.slots.laser!=='laser-none'&&['laser','light','foregrip','optic','opticMount'].includes(slot)){
  const layout=resolveMountedAccessoryLayout(next);
  if(layout.unresolved.some(x=>x.attachmentId===next.slots.laser))return config;
 }
 return next;
}
/** Select an authored model using the currently owned gameplay class.
 * It never buys or converts a physical Campaign gun behind the player's back.
 */
export function selectWeaponFamilyPreset(config:WeaponConfiguration,
 presetId:string):WeaponConfiguration{
 const preset=familyPreset(presetId);
 const build=initialWeaponFamilyBuild(presetId);
 if(!preset||!build||preset.weapon!==config.weapon)return config;
 return readWeaponConfiguration({...config,build},config.weapon);
}
export function setConfiguredFamilyPart(config:WeaponConfiguration,
 slot:FamilyPartSlot,id:string):WeaponConfiguration{
 if(!config.build||!FAMILY_PART_SLOTS.includes(slot))return config;
 const build=changeFamilyPart(config.build,config.weapon,slot,id);
 if(build===config.build)return config;
 return readWeaponConfiguration({...config,build},config.weapon);
}
export function changeWeaponPlatform(config:WeaponConfiguration,weapon:WeaponId):WeaponConfiguration{
 return readWeaponConfiguration(config,weapon);
}
/** Replay snapshots deserialize new objects; identical choices must never
 * trigger mesh reconstruction on every playback frame. Allocation-free. */
export function sameWeaponConfiguration(a?:WeaponConfiguration,b?:WeaponConfiguration):boolean{
 if(a===b)return true;
 if(!a||!b||a.weapon!==b.weapon||a.version!==b.version)return false;
 for(const slot of WEAPON_ATTACHMENT_SLOTS)
  if((a.slots[slot]??DEFAULT_IDS[slot])!==(b.slots[slot]??DEFAULT_IDS[slot]))return false;
 if(!sameMountSelections(a.mountSelections,b.mountSelections))return false;
 if(a.opticAppearance!==b.opticAppearance)return false;
 if((a.stockPosition??'deployed')!==(b.stockPosition??'deployed'))return false;
 if(a.build?.family!==b.build?.family)return false;
 for(const slot of FAMILY_PART_SLOTS)
  if(a.build?.parts[slot]!==b.build?.parts[slot])return false;
 return true;
}
export type ResolvedWeaponAssembly={
 weapon:WeaponId;configuration:WeaponConfiguration;
 lengthScale:number;massKg:number;balanceX:number;rotationalInertia:number;
 muzzleX:number;muzzleY:number;stockX:number;primaryX:number;primaryY:number;
 supportX:number;supportY:number;sightHeight:number;
 mounted:Record<WeaponAttachmentSlot,WeaponAttachment>;
};
const resolutionCache=new WeakMap<WeaponConfiguration,ResolvedWeaponAssembly>();
/** Configurations are immutable by contract: calculate once per saved change. */
export function resolveWeaponAssembly(raw:WeaponConfiguration):ResolvedWeaponAssembly{
 const cached=resolutionCache.get(raw);
 if(cached)return cached;
 const config=readWeaponConfiguration(raw,raw.weapon);
 const p=WEAPON_PLATFORMS[config.weapon];
 const build=config.build;
 const art=build?.family==='ar'?arBarrelArt(build.parts.barrel):
  build?.family==='ak'?akBarrelArt(build.parts.barrel):
  build?.family==='hk'?hkBarrelArt(build.parts.barrel):
  build?.family==='fal'?falBarrelArt(build.parts.barrel):
  build?.family==='fnc'&&build.parts.barrel==='fnc-177-service'?
  {lengthScale:.94,muzzleX:19.50,muzzleY:0}:
  build?.family==='r870'?{lengthScale:.92,
   muzzleX:r870Barrel(build.parts.barrel)?.muzzleX??R870_P07.muzzleX,
   muzzleY:R870_P07.muzzleY}:
  build?.family==='g36'&&g36FrontEnd(build.parts.barrel)?
  {lengthScale:g36FrontEnd(build.parts.barrel)!.lengthScale,
   muzzleX:g36FrontEnd(build.parts.barrel)!.muzzleX,muzzleY:G36.muzzleY}:undefined;
 const mounted={} as Record<WeaponAttachmentSlot,WeaponAttachment>;
 let mass=p.baseMassKg,weighted=p.baseMassKg*p.baseBalanceX;
 let inertia=p.baseMassKg*(18*18/12+p.baseBalanceX*p.baseBalanceX);
 for(const slot of WEAPON_ATTACHMENT_SLOTS){
  const original=WEAPON_ATTACHMENTS[config.slots[slot]];
  // All authored AR/AK barrels re-anchor optional muzzle accessories and
  // share the authoritative shot-time tip with the visible barrel.
  const part=slot==='muzzle'&&art?
   {...original,mountX:art.muzzleX,massX:original.massX+art.muzzleX-19.5}:
   slot==='optic'&&build?.family==='hk'&&
    config.slots.opticMount==='optic-hk-claw'&&original.id!=='optic-irons'?
    {...original,mountX:original.mountX-1.60,mountY:original.mountY+1.50,
     sightHeight:(original.sightHeight??2.6)+1.50}:
   slot==='optic'&&build?.family==='ak'&&
    config.slots.opticMount==='optic-ak-side-picatinny'&&
    original.id!=='optic-irons'?
    // Preserve gameplay optic type; its rearward side bridge is visible
    // only with the separately selected adapter.
    {...original,mountX:original.mountX-2.02,
     mountY:original.mountY+.76}:
    original;
  mounted[slot]=part;
  mass+=part.massKg;weighted+=part.massKg*part.massX;
  inertia+=part.massKg*part.massX*part.massX;
 }
 // Moving the physical stock closer to the receiver shifts a bounded
 // portion of its actual mass. The visible geometry uses this same position.
 if(build&&config.stockPosition){
  const rear=FAMILY_PARTS[build.parts.stock].stockX??p.stockX;
  const moved=positionedStockX(build.parts.stock,rear,config.stockPosition);
  const shiftedMass=.38;
  inertia+=shiftedMass*(moved*moved-rear*rear);
  weighted+=shiftedMass*(moved-rear);
 }
 // Real tube length and shell capacity affect carried weight and yaw inertia.
 // Reuse the same authoritative front profile in geometry, stats and combat.
 if(build?.family==='r870'){
  const tube=r870Tube(build.parts.magazine);
  if(tube){
   const delta=tube.capacity-6;
   const shellMass=.045,frontX=8.2;
   mass+=delta*shellMass;
   weighted+=delta*shellMass*frontX;
   inertia+=delta*shellMass*frontX*frontX;
  }
 }
 const balance=weighted/mass;
 const familyBarrel=build?FAMILY_PARTS[build.parts.barrel]:undefined;
 const familyHandguard=build?FAMILY_PARTS[build.parts.handguard]:undefined;
 const lengthScale=art?.lengthScale??(familyBarrel?.length==='long'?.94:
  familyBarrel?.length==='mid'?.86:
  familyBarrel?.length==='short'?.73:p.lengthScale);
 const baseStockX=build?(FAMILY_PARTS[build.parts.stock].stockX??p.stockX):p.stockX;
 const stockX=build?positionedStockX(build.parts.stock,baseStockX,
  config.stockPosition??'deployed'):baseStockX;
 const hkArt=build?.family==='hk'?hkBarrelArt(build.parts.barrel):undefined;
 // Actual family pistol-grip silhouettes sit behind the receiver midpoint.
 // Earlier AK settings targeted empty space, putting the wrist in the plate.
 const rear=build?.family==='r870'?R870_REAR_PARTS[r870RearPair(build.parts.stock,build.parts.grip)??'wood']:null;
 const primaryX=build?(build.family==='g36'?G36.primaryX:
  build.family==='r870'?(rear?.primaryX??R870_P07.primaryX):
  build.family==='hk'?-4.20:build.family==='ar'?-4.80:-4.65):p.primaryX;
 const primaryY=build?(build.family==='g36'?G36.primaryY:
  build.family==='r870'?(rear?.primaryY??R870_P07.primaryY):
  build.family==='hk'?-4.00:build.family==='ar'?-4.00:-4.10):p.primaryY;
 const hkSupportX=hkArt?Math.min(7.75,hkArt.handguardStartX+
  .47*(hkArt.handguardEndX-hkArt.handguardStartX)):7.75;
 const mp5k=build?.parts.receiver==='hk-mp5k-stockless';
 const triRailVertical=build?.parts.handguard==='hk-mp5-trirail'&&
  config.slots.foregrip==='foregrip-vertical';
 const supportX=build?.family==='r870'?((R870_P07.supportNearX+R870_P07.supportFarX)/2):
  build?.family==='g36'?(
  g36SupportRange(build.parts.handguard)[0]+g36SupportRange(build.parts.handguard)[1])/2:
  build?.family==='hk'?hkSupportX:
  build?(familyHandguard?.length==='long'?9.10:
  familyHandguard?.length==='mid'?7.70:6.50):p.supportX;
 const resolved:ResolvedWeaponAssembly={weapon:config.weapon,configuration:config,lengthScale,
  massKg:mass,balanceX:balance,rotationalInertia:Math.max(1,inertia),
  muzzleX:(art?.muzzleX??p.muzzleX)+(mounted.muzzle.muzzleExtension??0),
  muzzleY:build?.family==='ar'?AR_VISUAL_AXIS_Y:
   build?.family==='fal'?(falBarrelArt(build.parts.barrel)?.muzzleY??0):
   build?.family==='r870'?R870_P07.muzzleY:0,
  stockX:stockX+(build?0:(mounted.stock.stockShift??0)),
  primaryX,primaryY,
  supportX:triRailVertical?7.0:supportX+(mounted.foregrip.supportShift??0),
  supportY:(mp5k?-4.20:
   mounted.foregrip.id==='foregrip-vertical'?-3.65:
   mounted.foregrip.id==='foregrip-handstop'?-2.3:
   build?.family==='g36'?G36.supportY:
   build?.family==='r870'?R870_P07.supportY:
   build?.family==='hk'?-1.35:build?-1.65:p.supportY)+
   (build?.family==='ar'?AR_VISUAL_AXIS_Y:0),
  sightHeight:mounted.optic.sightHeight??2.6,
  mounted};
 resolutionCache.set(raw,resolved);
 return resolved;
}
