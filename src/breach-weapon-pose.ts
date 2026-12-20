/** Rigid, shoulder-supported firearm geometry and feasible grip targets. */
import type {WeaponId} from './breach-combat.ts';
import {WEAPON_PLATFORMS,
 initialWeaponConfiguration,selectWeaponFamilyPreset,
 type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import * as THREE from 'three';
import {stockPocket,anchorGap,elbowCorridor} from './breach-anatomy.ts';
import {authoredShortPhase}
 from './breach-authored-m4a1-short-stock.ts';
import {shortStockReference,sameAuthoredReferenceBuild,
 transferShortStockPose} from './breach-authored-short-stock.ts';
import type {WorkbenchPose} from './operator-pose-workbench.ts';
import {resolveRuntimePose,resolveRuntimeContacts,runtimePoseRevision,getRuntimePoseLibrary,poseResolutionKeys} from './breach-runtime-pose-library.ts';
import {AUTHORED_READY_CARRIES,type ReadyCarry}
 from './breach-authored-ready-carries.ts';
import {familyPreset,defaultCatalogReference} from './equipment-weapon-families.ts';
import {handlingProfile} from './breach-handling-profiles.ts';
import {chooseCarry,type CarryFacts} from './breach-carry-policy.ts';
import {lowReadyFamilyFit,lowReadyPocket} from './breach-low-ready-family-fit.ts';
import {supportContactAt}
 from './breach-weapon-contact-zones.ts';
import {hasShoulderStock,weaponLandmarks} from './breach-weapon-presentation.ts';
import {cohesiveCarryContacts,cohesiveSupportFit} from './breach-cohesive-carry.ts';
import {usablePassiveCarry,translateHeldFit} from './breach-held-item-fit.ts';
import {compactCarryArms,COMPACT_SHOULDERS} from './breach-carry-elbow.ts';
export type ShortRoute='under'|'over';
export type Handling='low'|'high'|'ready'|'point'|'ads'|'short';
export type WeaponGrip={lengthScale:number;stockX:number;
  primaryX:number;primaryY:number;supportX:number;supportY:number};
/** Shared authored weapon metadata; no duplicate geometry offsets. */
/** A folded stock or the MP5K rear cap cannot shoulder like a buttplate. */
export const stocklessMP5K=(config?:WeaponConfiguration):boolean=>!hasShoulderStock(config);
export const GRIPS:Record<WeaponId,WeaponGrip>=Object.fromEntries(
 (Object.keys(WEAPON_PLATFORMS) as WeaponId[]).map(id=>{
  const p=WEAPON_PLATFORMS[id];
  return [id,{lengthScale:p.lengthScale,stockX:p.stockX,
   primaryX:p.primaryX,primaryY:p.primaryY,
   supportX:p.supportX,supportY:p.supportY}];
 })) as Record<WeaponId,WeaponGrip>;
export const weaponGrips=(id:WeaponId,configuration?:WeaponConfiguration,
 handling?:Handling,relaxedWeight=0):WeaponGrip=>{
 if(!configuration||configuration.weapon!==id){
  const base=GRIPS[id];
  // Classic weapon IDs use the same compact receiver/magwell hold.
  // Previously only modular builds brought the support palm inward.
  return handling==='short'?{...base,supportX:Math.min(base.supportX,-3.0)}:base;
 }
 const a=weaponLandmarks(id,configuration);
 // The low-ready grip is presentation-only, not a shot-time muzzle change.
 const low=handling==='low'?lowReadyFamilyFit(configuration):null;
 const w=clamp(relaxedWeight,0,1);
 // The receiver/magwell is NOT the default support-palm socket. Start
 // with a reachable position on the actual handguard; the coordinated
 // fitter may slide farther forward if the armor/arm geometry permits.
 // This is shared with the shot-time rigid assembly, never visual-only.
 const contact=a.poseContacts;
 const baseline=contact?supportContactAt(contact.support,.32):null;
 const mountedGrip=a.mountedSupport;
 const supportX=low?Math.max(low.minSupportX,
   Math.max(a.support.x,baseline?.x??a.support.x)-low.supportBack*w):
   handling==='short'?Math.min(a.support.x,-3.0):
   mountedGrip?mountedGrip.x:
   Math.max(a.support.x,baseline?.x??a.support.x);
 return {lengthScale:a.lengthScale,stockX:a.stock.x,
  primaryX:a.primary.x,primaryY:a.primary.y,
  supportX,supportY:low?
    (mountedGrip?.y??baseline?.y??a.support.y)-(low?.supportDown??0)*w:
    handling==='short'?a.support.y:
    mountedGrip?.y??baseline?.y??a.support.y};
};
// Cache exact and adapted stock/arm endpoints together: the rig, rendered
// weapon and shot-time muzzle MUST read the same recipe. The heavy transfer
// runs at most once per immutable configuration, never per animation frame.
const authoredPoseCache=new WeakMap<WeaponConfiguration,Readonly<WorkbenchPose>>();
const classicPoseCache=new Map<WeaponId,Readonly<WorkbenchPose>>();
const M4_REFERENCE_CONFIG=selectWeaponFamilyPreset(
 initialWeaponConfiguration('carbine'),'ar-m4a1');
const AK_REFERENCE_CONFIG=selectWeaponFamilyPreset(
 initialWeaponConfiguration('rifle'),'ak-akm');
type RuntimePoseCache={revision:number;slots:Partial<Record<Handling,Readonly<WorkbenchPose>|null>>};
const runtimeModularPoses=new WeakMap<WeaponConfiguration,RuntimePoseCache>();
const runtimeClassicPoses=new Map<WeaponId,RuntimePoseCache>();
export function authoredRuntimePose(mode:Handling,weapon:WeaponId,configuration?:WeaponConfiguration):Readonly<WorkbenchPose>|null{
 const valid=configuration?.weapon===weapon?configuration:undefined,revision=runtimePoseRevision();
 let cache=valid?runtimeModularPoses.get(valid):runtimeClassicPoses.get(weapon);
 if(!cache||cache.revision!==revision){cache={revision,slots:{}};if(valid)runtimeModularPoses.set(valid,cache);else runtimeClassicPoses.set(weapon,cache);}
 if(mode in cache.slots)return cache.slots[mode]??null;
 const resolved=resolveRuntimePose(weapon,valid,mode);
 if(!resolved){
  // Approved Ready/ADS silhouettes are the reference language, not copied
  // per-weapon wrist positions. Missing slots inherit the nearest physical
  // anchor; these remain derived defaults, never marked human-tuned.
  const pose=deriveReferencePose(mode,weapon,valid);
  cache.slots[mode]=pose;return pose;
 }
 const source=resolved.pose,sourceConfig=source.preset==='shotgun'?undefined:selectWeaponFamilyPreset(initialWeaponConfiguration(source.weapon),source.preset);
 const from=weaponGrips(source.weapon,sourceConfig,'ready'),to=weaponGrips(weapon,valid,'ready');
 const pose=Object.keys(from).every(key=>from[key as keyof WeaponGrip]===to[key as keyof WeaponGrip])?source:transferShortStockPose(source,from,to,weapon,source.preset);
 cache.slots[mode]=pose;return pose;
}
/** Pick the closest authored long-gun silhouette by family and grip span.
 * Cache via authoredRuntimePose; no generation in the animation frame loop. */
function deriveReferencePose(mode:Handling,weapon:WeaponId,
 config?:WeaponConfiguration):Readonly<WorkbenchPose>|null{
 if(mode!=='ready'&&mode!=='ads'&&mode!=='point')return null;
 // Retain dedicated stockless/folded handling rather than invent a shoulder seat.
 if(stocklessMP5K(config))return null;
 if(mode==='point'){
  const ready=authoredRuntimePose('ready',weapon,config),ads=authoredRuntimePose('ads',weapon,config);
  if(!ready||!ads)return null;
  const mix=(a:readonly number[],b:readonly number[]):[number,number,number]=>[0,1,2].map(i=>(a[i]+b[i])*.5) as [number,number,number];
  return {version:1,weapon,preset:ready.preset,torso:mix(ready.torso,ads.torso),
   weaponRotation:mix(ready.weaponRotation,ads.weaponRotation),
   targets:Object.fromEntries(Object.entries(ready.targets).map(([key,a])=>[key,mix(a,ads.targets[key as keyof WorkbenchPose['targets']])])) as WorkbenchPose['targets']};
 }
 const target=weaponGrips(weapon,config,'ready');
 const family=config?.build?.family??defaultCatalogReference(weapon).family;
 const sources=Object.entries(getRuntimePoseLibrary().poses).flatMap(([key,slots])=>{
  const row=slots[mode];
  if(!key.startsWith('weapon:')||row?.quality!=='tuned')return [];
  const p=row.pose, preset=familyPreset(p.preset);
  if(!preset)return [];
  const cfg=selectWeaponFamilyPreset(initialWeaponConfiguration(p.weapon),p.preset);
  const g=weaponGrips(p.weapon,cfg,'ready');
  const span=(v:WeaponGrip)=>(v.supportX-v.stockX)*v.lengthScale;
  const score=Math.abs(span(g)-span(target))+(p.weapon===weapon?0:3)+(preset.family===family?0:2);
  return [{p,g,score}];
 }).sort((a,b)=>a.score-b.score);
 const source=sources[0];if(!source)return null;
 const id=poseResolutionKeys(weapon,config).find(k=>k.startsWith('weapon:'))?.slice(7)??defaultCatalogReference(weapon).id;
 const next=transferShortStockPose(source.p,source.g,target,weapon,id);
 // Preserve a shoulder seat, not the firing hand's absolute XYZ across
 // different stock lengths. The real gun owns both wrist positions.
 next.targets.stock=[...source.p.targets.stock];
 const stock=new THREE.Vector3(...next.targets.stock);
 const d=THREE.MathUtils.degToRad;
 const q=new THREE.Euler(d(next.weaponRotation[0]),d(next.weaponRotation[1]),d(next.weaponRotation[2]),'XYZ');
 const point=(x:number,y:number,z:number)=>new THREE.Vector3((x-target.stockX)*target.lengthScale,y,z).applyEuler(q).add(stock);
 const support=point(target.supportX,target.supportY,-1.6),firing=point(target.primaryX,target.primaryY,1.8);
 for(const [hand,elbow,contact] of [
  ['supportHand','supportElbow',support],['firingHand','firingElbow',firing]
 ] as const){
  const prior=new THREE.Vector3(...source.p.targets[hand]);
  next.targets[hand]=contact.toArray();
  next.targets[elbow]=new THREE.Vector3(...source.p.targets[elbow]).addScaledVector(contact.clone().sub(prior),.46).toArray();
 }
 // Protract the support shoulder only as much as the longer furniture needs.
 const s=next.targets.supportShoulder;
 const dy=support.y-s[1],dz=support.z-s[2];
 const maxX=Math.sqrt(Math.max(0,19.25**2-dy*dy-dz*dz));
 s[0]=Math.min(5.8,Math.max(s[0],support.x-maxX));
 return next;
}
export function liveShortStockPose(weapon:WeaponId,
 configuration?:WeaponConfiguration):Readonly<WorkbenchPose>{
 const custom=authoredRuntimePose('short',weapon,configuration);if(custom)return custom;
 const valid=configuration?.weapon===weapon?configuration:undefined;
 if(valid){
  const cached=authoredPoseCache.get(valid);
  if(cached)return cached;
 }
 const cachedClassic=!valid?classicPoseCache.get(weapon):undefined;
 if(cachedClassic)return cachedClassic;
 const source=shortStockReference(weapon,valid);
 if(sameAuthoredReferenceBuild(source,valid)){
  if(valid)authoredPoseCache.set(valid,source);
  return source;
 }
 const sourceConfiguration=source.preset==='ar-m4a1'?
  M4_REFERENCE_CONFIG:AK_REFERENCE_CONFIG;
 const sourceGrip=weaponGrips(source.weapon,sourceConfiguration,'ready');
 const targetGrip=weaponGrips(weapon,valid,'ready');
 const pose=transferShortStockPose(source,sourceGrip,targetGrip,
  weapon,valid?.build?.family??weapon);
 // The derived compact endpoint is shared with Workbench and runtime.
 if(weapon==='smg'&&(!valid?.build||valid.build.family==='hk')){
  const profile=handlingProfile('short',weapon);
  const left=elbowCorridor('short',-1,profile),right=elbowCorridor('short',1,profile);
  pose.targets.supportElbow=[left.x,left.y,left.z];
  pose.targets.firingElbow=[right.x,right.y,right.z];
 }
 if(valid)authoredPoseCache.set(valid,pose);
 else classicPoseCache.set(weapon,pose);
 return pose;
}
// Do not mix the author-approved M4A1 high/low endpoint with the legacy
// coupled low-ready search. This exact grip-aware transfer is cached for
// every immutable build and every classic weapon class.
const carryModularCache=new WeakMap<WeaponConfiguration,
  Partial<Record<ReadyCarry,Readonly<WorkbenchPose>>>>();
const carryClassicCache=new Map<WeaponId,
  Partial<Record<ReadyCarry,Readonly<WorkbenchPose>>>>();
/** Cache a rigid adjustment after transferring the authored M4 low carry.
 * Front shoulder/vest contact is in front of the chest, not behind it.
 * Move the visible butt and both wrists/elbows by the SAME offset: no
 * independent teleporting grip or render-only muzzle correction.
 * Keep the M4 authored reference, stockless caps and short-stock untouched.
 */
export function seatTransferredLowCarry(source:Readonly<WorkbenchPose>):WorkbenchPose{
 const butt=source.targets.stock;
 const dx=Math.max(0,5.50-butt[0]);
 const dz=Math.max(0,5.45-butt[2]);
 if(dx<.0001&&dz<.0001)return source as WorkbenchPose;
 const targets=Object.fromEntries(Object.entries(source.targets).map(
  ([key,point])=>[key,
   (key==='supportShoulder'||key==='firingShoulder')?[...point]:
   [point[0]+dx,point[1],point[2]+dz]])) as WorkbenchPose['targets'];
 return {...source,targets};
}
export function liveReadyCarryPose(mode:ReadyCarry,weapon:WeaponId,
 configuration?:WeaponConfiguration):Readonly<WorkbenchPose>{
 const custom=authoredRuntimePose(mode,weapon,configuration);if(custom)return custom;
 const valid=configuration?.weapon===weapon?configuration:undefined;
 const cache=valid?carryModularCache.get(valid):carryClassicCache.get(weapon);
 if(cache?.[mode])return cache[mode]!;
 const source=AUTHORED_READY_CARRIES[mode];
 const exact=valid&&sameAuthoredReferenceBuild(source,valid);
 const transferred=exact?source:transferShortStockPose(source,
   weaponGrips('carbine',M4_REFERENCE_CONFIG,'ready'),
   weaponGrips(weapon,valid,'ready'),weapon,
   valid?.build?.family??weapon);
 const pose=!exact&&mode==='low'&&!stocklessMP5K(valid)?
   seatTransferredLowCarry(transferred):transferred;
 const record={...cache,[mode]:pose};
 if(valid)carryModularCache.set(valid,record);
 else carryClassicCache.set(weapon,record);
 return pose;
}
export type HandlingIntent='move'|'run'|'look'|'pie'|'door'|'hold'|'engage'|'squeeze'|'entry'|'stack'|'reload'|'treat'|'traverse';
/** Pure context-based handling selection shared with shot-time geometry.
 * Optional hysteresis only affects passive ready states, never combat.
 * A physically blocked muzzle has absolute priority.
 */
export function handlingPose(input:CarryFacts&{
 previous?:Handling;heldFor?:number}):Handling{
 const choice=chooseCarry(input);
 if(choice.urgent)return choice.handling;
 // A brief idle/moving jitter may reuse its last presentation state.
 // Contexts that protect a teammate or aim bypass this delay entirely.
 if(input.previous&&input.previous!==choice.handling&&
    (input.heldFor??Infinity)<.16&&input.aim<.20)
   return input.previous;
 return choice.handling;
}
/** Shared unblocked source of a progressively compressed stock. */
export function shortStockSourceHandling(aim:number,moving:number,
 weapon:WeaponId,friendlyNear=false):Handling{
 return handlingPose({aim:moving>.48?0:aim,moving,obstruction:false,
  friendlyNear,weapon});
}
export function clampReach(from:THREE.Vector3,target:THREE.Vector3,
  length:number):THREE.Vector3{
  const delta=target.clone().sub(from);
  if(delta.lengthSq()>length*length)
    return from.clone().add(delta.normalize().multiplyScalar(length));
  return target.clone();
}
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
const LIMIT=19.92;
export type WeaponFit={
  origin:THREE.Vector3;rotation:THREE.Euler;
  stock:THREE.Vector3;primary:THREE.Vector3;support:THREE.Vector3;
  /** A two-handed fit exists; otherwise the support arm switches to guard. */
  twoHanded:boolean;primaryReachable:boolean;handling:Handling;
  /** Positive when a non-reload interaction explicitly releases the support grip. */
  contactError:number;
  stockError:number;
};
export type WeaponPoseInput={weapon:WeaponId;handling:Handling;
 configuration?:WeaponConfiguration;
  /** A3.2 fixed-step, shooter-owned lateral weapon/shoulder accommodation. */
  shoulderOffset?:number;
  /** Presentation probe only; does not extend the shot or motor envelope. */
  displayLateralClearance?:boolean;
  /** A few units of inboard shoulder/receiver clearance, shared by
   * renderer, grips and shot-time muzzle (not a ghost gun translation). */
  shoulderPullback?:number;
  /** Fire direction in chest-local space. */
  yaw:number;recoil:number;aimBlend?:number;
  swayYaw?:number;swayPitch?:number;
  /** Legacy authored pull-back; live wall handling now uses compression. */
  clearanceRetraction?:number;
  /** Wall proximity 0..1; omitted for manually authored full short-stock. */
  shortCompression?:number;
  shortFrom?:Handling;shortRoute?:ShortRoute;
  /** Exact equipment-driven stock seat shared with shot-time muzzle. */
  armorPush?:number;
  /** Visual-only low-ready blend; never set by shot-time muzzle code. */
  relaxedLowReady?:number;
  blendFrom?:Handling;blendAlpha?:number;
  /** Display-only range beyond the authored high/low carry. */
  progressiveReady?:boolean;
  /** Display-only fit, including a separate stockless cap posture. */
  visualCompact?:boolean;
  blendSnapshot?:{origin:THREE.Vector3;rotation:THREE.Euler}};
/** Rigid contact fit in chest-local space. The candidate search uses scalar
 * maths: allocating dozens of vectors per actor per render caused mobile GC
 * spikes. Only the winning solution becomes Three.js geometry.
 */
/** The *same* rigid muzzle/stock/grips move as one fitted assembly.
 * Rendering, contact IK and shot-time muzzle all use this wrapper.
 * A3.2's few-centimeter translation never authorizes an unsafe shot.
 */
export const DISPLAY_LATERAL_CLEARANCE=4.4;
export function fitWeaponPose(input:WeaponPoseInput):WeaponFit{
 const fit=input.visualCompact&&input.handling==='short'?fitVisualCompact(input):input.progressiveReady?fitProgressiveReady(input):fitWeaponPoseBase(input);
 const sideLimit=input.displayLateralClearance?DISPLAY_LATERAL_CLEARANCE:3.2;
 const requestedSide=clamp(input.shoulderOffset??0,-sideLimit,sideLimit);
 // Do not pull a fully tucked butt back inboard through the avatar when
 // applying the existing shoulder adjustment. Fade that limit during fold.
 const fold=input.handling==='short'?authoredShortPhase(input.shortCompression):0;
 const lateral=input.shortRoute&&fold>0?0:requestedSide<0&&fold>0?
   Math.max(requestedSide,Math.min(0,7.6-fit.stock.z)*fold+requestedSide*(1-fold)):
   requestedSide;
 const back=Math.max(0,Math.min(3.2,input.shoulderPullback??0));
 if(input.visualCompact&&input.handling==='short'){
  // The compact fitter already phases depth in after lateral egress.
  // Reapply actual handguard constraints only after the whole assembly moves.
  const contacts=cohesiveCarryContacts(input.weapon,input.configuration);
  if(!contacts)return fit;
  // A deep tuck moves the receiver back; keep the support palm farther
  // forward on the same furniture so its elbow need not cross the chest.
  const far=contacts.support.far;
  const forward=new THREE.Vector3(far.x*contacts.scale,far.y,far.z)
   .applyEuler(fit.rotation).add(fit.origin);
  const support=fit.support.clone().lerp(forward,clamp(fold*1.6,0,.92));
  return cohesiveSupportFit({...fit,support},contacts,COMPACT_SHOULDERS[0]);
 }
 if(Math.abs(lateral)<.0001&&back<.0001)return fit;
 // Move the entire rigid gun, stock and BOTH actual hand-contact sockets
 // together. This is in torso coordinates; fore/aft pullback is not an
 // invisible shot-only muzzle hack or extra motor displacement.
 const shift=new THREE.Vector3(-back,0,lateral);
 return {...fit,
  origin:fit.origin.clone().add(shift),
  stock:fit.stock.clone().add(shift),
  primary:fit.primary.clone().add(shift),
  support:fit.support.clone().add(shift)
 };
}
export function assessVisualCompactFit(input:Pick<WeaponPoseInput,'weapon'|'configuration'|'armorPush'>,fit:WeaponFit){
 const art=weaponLandmarks(input.weapon,input.configuration);
 const tip=new THREE.Vector3(art.muzzle.x*art.lengthScale,art.muzzle.y,art.muzzle.z);
 if(!usablePassiveCarry(fit,tip,COMPACT_SHOULDERS,input.armorPush))return undefined;
 const arms=compactCarryArms(fit.support,fit.primary,input.armorPush??0);
 return arms.valid?arms:undefined;
}
function fitVisualCompact(input:WeaponPoseInput):WeaponFit{
 const phase=authoredShortPhase(input.shortCompression);
 if(hasShoulderStock(input.configuration)){
  const fit=fitWeaponPoseLegacy(input);
  // Small initial pullback inherits the preceding candidate; deeper
  // compression is admitted only as the butt clears the avatar's side.
  const back=clamp(input.shoulderPullback??0,0,3.2);
  const bodyFront=5.6+(input.armorPush??0)*1.7;
  const depth=fit.stock.z>=6.3+(input.armorPush??0)*.7?1:
   Math.min(1,Math.max(0,fit.stock.x-bodyFront)/Math.max(.01,back));
  return back>0?translateHeldFit(fit,new THREE.Vector3(-back*depth,0,0)):fit;
 }
 // A cap isn't a buttplate: remain in front, draw both contacts in
 // together and preserve the existing art and handguard landmarks.
 const from=fitWeaponPoseBase({...input,handling:input.shortFrom??'ready'});
 const back=clamp(input.shoulderPullback??0,0,3.2);
 const pitch=from.rotation.clone();
 pitch.z-=.18*phase;
 const rear=from.stock.clone().add(new THREE.Vector3(-back-5.5*phase,-3.0*phase,3.7*phase));
 const armor=input.armorPush??0;
 const outside=clamp((rear.z-(5.7+armor*.7))/1.4,0,1);
 rear.x=Math.max(5.6+armor*1.7-(2.6+armor)*outside,rear.x);
 const inverse=new THREE.Quaternion().setFromEuler(from.rotation).invert();
 const move=(p:THREE.Vector3)=>p.clone().sub(from.stock).applyQuaternion(inverse).applyEuler(pitch).add(rear);
 return {...from,handling:'short',stock:rear,rotation:pitch,origin:move(from.origin),
  primary:move(from.primary),support:move(from.support)};
}
// On the same rigid transform as the normal carry, remap 0..1 from
// source to authored silhouette and then toward a bounded steep hold.
export const READY_ENDPOINT=.62;
export function steepCarryDepth(blend:number){
 return clamp((blend-READY_ENDPOINT)/(1-READY_ENDPOINT),0,1);
}
const READY_SHOULDERS=[new THREE.Vector3(1,4,-7),new THREE.Vector3(1,4,7)] as const;
function fitProgressiveReady(input:WeaponPoseInput):WeaponFit{
 const phase=clamp(input.blendAlpha??0,0,1),carry=input.handling;
 const normal={...input,progressiveReady:false,
   blendAlpha:phase/READY_ENDPOINT,blendSnapshot:undefined};
 let fit:WeaponFit;
 if(phase<=READY_ENDPOINT||carry!=='high'&&carry!=='low')fit=fitWeaponPoseBase(normal);
 else{
   fit=fitWeaponPoseBase({...normal,blendAlpha:1});
   const amount=steepCarryDepth(phase);
   const next=fit.rotation.clone();
   next.z+=((carry==='high'?1.43:-1.40)-next.z)*amount;
   // Move every contact about one seat, not just the barrel.
   const inverse=new THREE.Quaternion().setFromEuler(fit.rotation).invert();
   const point=(v:THREE.Vector3)=>v.clone().sub(fit.stock)
     .applyQuaternion(inverse).applyEuler(next).add(fit.stock);
   fit={...fit,origin:point(fit.origin),rotation:next,
     primary:point(fit.primary),support:point(fit.support)};
   // Take the grip around the front plate as the barrel goes vertical.
   // Move every landmark together so clearance and rendered hands agree.
   if(carry==='low'&&input.configuration?.build){
     const outside=3.2*Math.sin(Math.PI*amount)*(1-.55*amount)+.95*amount**4;
     fit=translateHeldFit(fit,new THREE.Vector3(0,.75*amount**3,outside));
   }
 }
 const right=fit.primary.distanceTo(READY_SHOULDERS[1]),left=fit.support.distanceTo(READY_SHOULDERS[0]);
 fit={...fit,primaryReachable:right<=LIMIT,twoHanded:right<=LIMIT&&left<=LIMIT,
   contactError:Math.max(0,right-LIMIT)+Math.max(0,left-LIMIT)};
 // Use the existing handguard range so long weapons aren't rejected just
 // because an authored nominal palm lies beyond the arm's reach.
 const contacts=cohesiveCarryContacts(input.weapon,input.configuration);
 if(contacts)fit=cohesiveSupportFit(fit,contacts,READY_SHOULDERS[0]);
 const art=weaponLandmarks(input.weapon,input.configuration);
 const tip=new THREE.Vector3(art.muzzle.x*art.lengthScale,art.muzzle.y,art.muzzle.z);
 return {...fit,twoHanded:fit.twoHanded&&usablePassiveCarry(fit,tip,READY_SHOULDERS)};
}

function fitWeaponPoseBase(input:WeaponPoseInput):WeaponFit{
 const base=fitWeaponPoseLegacy(input);
 const custom=authoredRuntimePose(input.handling,input.weapon,input.configuration);
 const contacts=resolveRuntimeContacts(input.weapon,input.configuration)?.contacts;
 if(input.handling==='short'||!custom&&!contacts)return base;
 const data=weaponGrips(input.weapon,input.configuration,'ready');
 let {origin,rotation,stock}=base;
 // Existing HIGH/LOW/SHORT already resolve the authored endpoints. READY
 // can own its neutral seat. POINT/ADS retain the authoritative bore yaw
 // and elevation; authored roll is around the bore only.
 if(custom&&!input.blendFrom&&!input.blendSnapshot&&['ready','point','ads'].includes(input.handling)){
  const aiming=input.handling!=='ready'||(input.aimBlend??0)>.01;
  const deg=THREE.MathUtils.degToRad;
  rotation=aiming&&custom.weaponRotation[0]===0?base.rotation.clone():aiming?new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(base.rotation).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),deg(custom.weaponRotation[0]))),'XYZ'):
   new THREE.Euler(deg(custom.weaponRotation[0]),input.yaw+deg(custom.weaponRotation[1])+(input.swayYaw??0),deg(custom.weaponRotation[2])+(input.swayPitch??0),'XYZ');
  stock=new THREE.Vector3(...custom.targets.stock);
  if(input.aimBlend!==undefined){
   const ready=authoredRuntimePose('ready',input.weapon,input.configuration);
   const ads=authoredRuntimePose('ads',input.weapon,input.configuration);
   if(ready&&ads){
    const t=clamp(input.aimBlend,0,1);
    stock.set(...ready.targets.stock).lerp(new THREE.Vector3(...ads.targets.stock),t);
   }
  }
  stock.x+=clamp(input.armorPush??0,0,1.25)-clamp(input.recoil,0,5);
  origin=stock.clone().sub(new THREE.Vector3(data.stockX*data.lengthScale,0,0).applyEuler(rotation));
 }
 const point=(x:number,y:number,z:number)=>new THREE.Vector3(x*data.lengthScale,y,z).applyEuler(rotation).add(origin);
 const p=contacts?.firing??[0,0,0],s=contacts?.support??[0,0,0];
 const primary=point(data.primaryX+p[0],data.primaryY+p[1],1.8+p[2]);
 const support=point(data.supportX+s[0],data.supportY+s[1],-1.6+s[2]);
 const rg=Math.max(0,primary.distanceTo(new THREE.Vector3(1,4,7))-LIMIT),lg=Math.max(0,support.distanceTo(new THREE.Vector3(1,4,-7))-LIMIT);
 return {...base,origin,rotation,stock,primary,support,twoHanded:rg===0&&lg===0,primaryReachable:rg===0,contactError:rg+lg};
}
const backBeforeEgress=(x:number,z:number,armor:number)=>x<5.6+armor*1.7&&z<5.9+armor*.7;
function fitWeaponPoseLegacy(input:WeaponPoseInput):WeaponFit{
  // User-authored M4A1/AKM pose family. All physical weapon builds have
  // one cached underarm tuck, derived from their *real* grip sockets.
  // Retain the one true rigid weapon transform for rendering and firing.
  if(input.handling==='short'){
    const authored=liveShortStockPose(input.weapon,input.configuration);
    const phase=authoredShortPhase(input.shortCompression);
    const source=input.shortFrom&&input.shortFrom!=='short'?
      input.shortFrom:'ready';
    const from=fitWeaponPoseBase({...input,handling:source,
      shortCompression:undefined,clearanceRetraction:0,
      blendFrom:undefined,blendSnapshot:undefined,blendAlpha:undefined});
    if(phase<=0)return {...from,handling:'short'};
    const data=weaponGrips(input.weapon,input.configuration,'ready');
    const deg=THREE.MathUtils.degToRad;
    const angles=authored.weaponRotation;
    const over=input.shortRoute==='over';
    const requestedStock=authored.targets.stock;
    const endpoint=new THREE.Vector3(...requestedStock);
    if(over)endpoint.set(Math.max(-9,endpoint.x),9.8,7.8);
    else if(input.visualCompact)endpoint.x=Math.max(-7.7,endpoint.x);
    const stock=from.stock.clone().lerp(endpoint,phase);
    // Clear the outside of the shoulder BEFORE drawing the butt rearward.
    // Keep manual Workbench references exact. In play, constrain the
    // receiver as well as the butt, even when the chest trails WATCH.
    if(input.shortRoute){
      const armor=input.visualCompact?(input.armorPush??0):0;
      const outside=(over?7.8:Math.max(8.6,endpoint.z))+armor*.55;
      const open=Math.min(1,phase*3);
      stock.z=Math.max(stock.z,from.stock.z+(outside-from.stock.z)*open);
      stock.x=from.stock.x+(endpoint.x-from.stock.x)*phase*open;
      if(input.visualCompact&&backBeforeEgress(stock.x,stock.z,armor)){
        stock.x=Math.max(stock.x,5.6+armor*1.7);
      }
      if(over)stock.y=from.stock.y+(endpoint.y-from.stock.y)*open;
      else if(input.visualCompact){
        // Drop into the valid elbow workspace earlier instead of
        // pulling the wrist straight back into a folded joint.
        stock.y=from.stock.y+(endpoint.y-from.stock.y)*Math.min(1,phase*1.65);
      }
    }
    const targetRotation=over?new THREE.Euler(-.12,clamp(input.yaw,-.12,.055),-.09,'XYZ'):
      new THREE.Euler(deg(angles[0]),input.yaw+deg(angles[1]),deg(angles[2]),'XYZ');
    const q=new THREE.Quaternion().setFromEuler(from.rotation)
      .slerp(new THREE.Quaternion().setFromEuler(targetRotation),phase);
    const rotation=new THREE.Euler().setFromQuaternion(q,'XYZ');
    if(input.shortRoute){
      const back=clamp(input.shoulderPullback??0,0,3.2);
      const depth=Math.max(0,4.5-stock.x+back);
      if(depth>0){
        // Limit the inward angle along the stock-to-chest span. Keep
        // the support grip reachable on the outward turn as well.
        const maxYaw=Math.atan2(Math.max(0,stock.z-(over?6.8:7.6)),depth);
        rotation.y=clamp(rotation.y,-.12,maxYaw);
        q.setFromEuler(rotation);
        // Roll and pitch also contribute to the horizontal projection.
        const axis=new THREE.Vector3(1,0,0).applyQuaternion(q);
        const inward=Math.max(0,-axis.z)*depth/Math.max(.1,axis.x);
        stock.z=Math.max(stock.z,(over?6.8:7.6)*clamp(depth/2,0,1)+inward);
      }
    }
    // Seat the stock first. Interpolating the receiver origin before rotating
    // swings the rear of a long assembly through the torso during the tuck.
    const origin=stock.clone().sub(new THREE.Vector3(data.stockX*data.lengthScale,0,0).applyQuaternion(q));
    const inverseSource=new THREE.Quaternion().setFromEuler(from.rotation).invert();
    const local=(hand:THREE.Vector3)=>hand.clone().sub(from.origin).applyQuaternion(inverseSource);
    const world=(point:THREE.Vector3)=>point.applyQuaternion(q).add(origin);
    // Automatic clearance can slide the support hand inward. An explicit
    // reference pose retains its authored fore-end socket throughout.
    const compact=!input.configuration||input.shortRoute||input.aimBlend!==undefined?
      weaponGrips(input.weapon,input.configuration,'short'):data;
    const offsets=resolveRuntimeContacts(input.weapon,input.configuration)?.contacts;
    const f=offsets?.firing??[0,0,0],h=offsets?.support??[0,0,0];
    const primary=input.visualCompact?world(local(from.primary)):world(local(from.primary).lerp(
      new THREE.Vector3((data.primaryX+f[0])*data.lengthScale,data.primaryY+f[1],1.8+f[2]),phase));
    const support=world(local(from.support).lerp(
      new THREE.Vector3((compact.supportX+h[0])*data.lengthScale,compact.supportY+h[1],-1.6+h[2]),phase));
    const shoulder=(side:-1|1)=>new THREE.Vector3(1,4,side*7).lerp(new THREE.Vector3(
      ...authored.targets[side===-1?'supportShoulder':'firingShoulder']),phase);
    const rightGap=Math.max(0,primary.distanceTo(shoulder(1))-LIMIT);
    const leftGap=Math.max(0,support.distanceTo(shoulder(-1))-LIMIT);
    return {origin,rotation,stock,primary,support,handling:'short',
      twoHanded:rightGap===0&&leftGap===0,primaryReachable:rightGap===0,
      contactError:rightGap+leftGap,
      stockError:stock.distanceTo(endpoint)};
  }
  // SHORT has already returned through the authored rigid-weapon path.
  // Only ordinary ready/aim/low/high carries reach the legacy fitter.
  if((input.blendFrom||input.blendSnapshot)&&input.blendAlpha!==undefined){
    const from=input.blendSnapshot??fitWeaponPoseBase({...input,
      handling:input.blendFrom!,blendFrom:undefined,
      blendSnapshot:undefined,blendAlpha:undefined});
    const to=fitWeaponPoseBase({...input,blendFrom:undefined,
      blendSnapshot:undefined,blendAlpha:undefined});
    const t=clamp(input.blendAlpha,0,1);
    const origin=from.origin.clone().lerp(to.origin,t);
    const q=new THREE.Quaternion().setFromEuler(from.rotation);
    q.slerp(new THREE.Quaternion().setFromEuler(to.rotation),t);
    const rotation=new THREE.Euler().setFromQuaternion(q,'XYZ');
    const data=weaponGrips(input.weapon,input.configuration,
      input.handling,input.relaxedLowReady);
    const point=(x:number,y:number,z:number)=>new THREE.Vector3(
      x*data.lengthScale,y,z).applyEuler(rotation).add(origin);
    const stock=point(data.stockX,0,0);
    const primary=point(data.primaryX,data.primaryY,1.8);
    const support=point(data.supportX,data.supportY,-1.6);
    const right=primary.distanceTo(new THREE.Vector3(1,4,7)),
      left=support.distanceTo(new THREE.Vector3(1,4,-7));
    return {...to,origin,rotation,stock,primary,support,
      twoHanded:right<=LIMIT&&left<=LIMIT,
      primaryReachable:right<=LIMIT,
      contactError:Math.max(0,right-LIMIT)+Math.max(0,left-LIMIT),
      stockError:stocklessMP5K(input.configuration)?0:
        anchorGap(stock,stockPocket(input.handling,input.armorPush))};
  }
  // HIGH/LOW: the user's exported pose owns the entire rigid weapon.
  // A shared chest-local fit means the rendering and shot-time muzzle
  // always see the SAME XYZ firearm, including proximity transitions.
  if(input.handling==='high'||input.handling==='low'){
    const pose=liveReadyCarryPose(input.handling,input.weapon,
      input.configuration);
    const grip=weaponGrips(input.weapon,input.configuration,'ready');
    const d=THREE.MathUtils.degToRad,angles=pose.weaponRotation;
    const rotation=new THREE.Euler(d(angles[0]),
      input.yaw+d(angles[1])+(input.swayYaw??0),
      d(angles[2])+(input.swayPitch??0),'XYZ');
    const authoredStock=new THREE.Vector3(...pose.targets.stock);
    const stock=authoredStock.clone();
    stock.x+=clamp(input.armorPush??0,0,1.25);
    stock.x-=clamp(input.recoil,0,5);
    const origin=stock.clone().sub(new THREE.Vector3(
      grip.stockX*grip.lengthScale,0,0).applyEuler(rotation));
    const point=(x:number,y:number,z:number)=>new THREE.Vector3(
      x*grip.lengthScale,y,z).applyEuler(rotation).add(origin);
    const primary=point(grip.primaryX,grip.primaryY,1.8),
      support=point(grip.supportX,grip.supportY,-1.6);
    const rightReach=primary.distanceTo(new THREE.Vector3(1,4,7)),
      leftReach=support.distanceTo(new THREE.Vector3(1,4,-7));
    const stockError=stock.distanceTo(authoredStock);
    // The export can place authored wrists off the real sockets.
    // Diagnose the separation; never fake a second independent firearm.
    const contactError=primary.distanceTo(
      new THREE.Vector3(...pose.targets.firingHand))+
      support.distanceTo(new THREE.Vector3(...pose.targets.supportHand));
    return {origin,rotation,stock,primary,support,handling:input.handling,
      twoHanded:rightReach<=LIMIT&&leftReach<=LIMIT,
      primaryReachable:rightReach<=LIMIT,
      contactError,stockError};
  }
  const data=weaponGrips(input.weapon,input.configuration,
     input.handling,input.relaxedLowReady),scale=data.lengthScale;
  const stockless=stocklessMP5K(input.configuration);
   const relaxed=input.handling==='ready'?
     lowReadyFamilyFit(input.configuration):null;
   const relaxedWeight=clamp(input.relaxedLowReady??0,0,1);
  // Preserve the physical barrel's requested yaw even if the pelvis/chest
  // lag behind during a pivot. Clamping here made visible guns aim sideways
  // while simulation ballistics continued toward the actual target.
  const requestedYaw=input.yaw+(input.swayYaw??0)+
     (relaxed?.carryYaw??0)*relaxedWeight;
  const yaw=Math.atan2(Math.sin(requestedYaw),Math.cos(requestedYaw));
  const recoilX=clamp(input.recoil,0,5);
  const recoilY=Math.min(1.1,Math.max(0,input.recoil)*.2);
  // Never replace a named silhouette with an unrelated fallback.
  // IK infeasibility is exposed through contactError for the Lab.
  const selection:Handling[]=[input.handling];
  let bestScore=Infinity;
  let best:{sx:number;sy:number;sz:number;mode:Handling;
    yaw:number;roll:number;stock:[number,number,number];
    primary:[number,number,number];support:[number,number,number];
    twoHanded:boolean;primaryReachable:boolean;
    contactError:number}|null=null;
  for(const mode of selection){
    const profile=handlingProfile(mode,input.weapon);
    const aim=input.aimBlend;
    // Continuous keyed shoulder posture instead of snapping between
    // high, point and ADS at an arbitrary threshold.
    const base=profile.pitch;
    // Actual gameplay aim is a continuous presentation parameter. Short
    // stocking is an explicit collision response and remains compressed.
    // Shared by authoritative muzzle construction and visible firearm.
    const blendAim=Math.max(0,Math.min(1,aim??0));
    const roll=aim===undefined||mode==='short'?base:
      base*(1-blendAim)+
      (blendAim<.82?handlingProfile('point',input.weapon).pitch:
        handlingProfile('ads',input.weapon).pitch)*blendAim;
    const physicalRoll=roll+(input.swayPitch??0);
    const sr=Math.sin(physicalRoll),cr=Math.cos(physicalRoll);
    // The buttplate follows the selected contact: upper-chest for normal
    // poses, right underarm beside the waist for SHORT. Aim yaw stays true.
    const normalPocket=lowReadyPocket(stockPocket(mode,input.armorPush),relaxed,
      mode==='low'?relaxedWeight:0);
    // Low-ready must use its own stock pocket even when live aimBlend=0.
    const shoulderPocket=input.aimBlend===undefined||mode==='short'||
      mode==='low'||mode==='high'?normalPocket:{
        x:stockPocket('ready',input.armorPush).x+
          (stockPocket('ads',input.armorPush).x-stockPocket('ready',input.armorPush).x)*blendAim,
        y:stockPocket('ready',input.armorPush).y+
          (stockPocket('ads',input.armorPush).y-stockPocket('ready',input.armorPush).y)*blendAim,
        z:normalPocket.z
      };
    // The MP5K stockless cap rests forward and inboard of shoulder, not in
    // the invisible stock socket. Both hands remain on their true weapon grips.
    const contactPocket=stockless?{
      x:shoulderPocket.x+4.20,y:shoulderPocket.y-.35,
      z:shoulderPocket.z-1.10
    }:shoulderPocket;
    for(const offset of (input.aimBlend??0)>=.20?[0]:[0,-.035,.035]){
      const candidateYaw=yaw+offset;
      const cy=Math.cos(candidateYaw),sy=Math.sin(candidateYaw);
      const rotate=(x:number,y:number,z:number):[number,number,number]=>{
        const ux=cr*x*scale-sr*y;
        return [cy*ux+sy*z,sr*x*scale+cr*y,-sy*ux+cy*z];
      };
      const stock=rotate(data.stockX,0,0);
      const right=rotate(data.primaryX-data.stockX,data.primaryY,1.8);
      const left=rotate(data.supportX-data.stockX,data.supportY,-1.6);
      for(const dx of [0,.7,-.7,1.4,-1.4])
        for(const dz of [0,.4,-.4,.8,-.8]){
          // Select stable anatomy first. Applying clearance during fit
          // lets the optimizer move dx forward and cancel the retraction.
          const sx=contactPocket.x+dx-recoilX;
          const sy=contactPocket.y+recoilY;
          const sz=contactPocket.z+dz;
          // Ordinary firing stays against the front torso. Short-stock
          // deliberately travels OUTSIDE its side to a separate underarm
          // pocket, so the butt doesn't clip through a vest or ribs.
          if(sz<(mode==='short'?7.6:stockless?4.10:4.55))continue;
          const px=sx+right[0],py=sy+right[1],pz=sz+right[2];
          const lx=sx+left[0],ly=sy+left[1],lz=sz+left[2];
          const rd=Math.hypot(px-1,py-4,pz-7);
          const ld=Math.hypot(lx-1,ly-4,lz+7);
          const violation=Math.max(0,rd-LIMIT)+Math.max(0,ld-LIMIT);
          const contact=Math.hypot(dx,dz);
          // Do not bury the buttstock to improve IK reach. A small reported
          // hand reach error is preferable to crossing the torso mesh.
          const cost=violation*13+contact*3+
            Math.abs(offset)*2+Math.abs(dx)*.25;
          if(cost>=bestScore)continue;
          bestScore=cost;
          best={sx,sy,sz,mode,yaw:candidateYaw,roll:physicalRoll,
            stock,primary:right,support:left,twoHanded:
              rd<=LIMIT&&ld<=LIMIT,primaryReachable:rd<=LIMIT,
            contactError:violation};
        }
    }
  }
  const b=best!;
  // Legacy explicit clearance (manual callers only). Live approach uses
  // the progressive shortCompression path above, without a sudden slide.
  // Apply a single rigid slide to stock and both contact sockets.
  const retract=0;
  const stock=new THREE.Vector3(b.sx-retract,b.sy,b.sz);
  const primary=new THREE.Vector3(
    b.sx+b.primary[0]-retract,b.sy+b.primary[1],b.sz+b.primary[2]);
  const support=new THREE.Vector3(
    b.sx+b.support[0]-retract,b.sy+b.support[1],b.sz+b.support[2]);
  const origin=stock.clone().sub(
    new THREE.Vector3(...b.stock));
  // Absolute stock shoulder error includes recoil impulse, but no
  // independent hand or stock teleportation occurs.
  // Compare the physical buttstock against a stable operator anatomy point,
  // not a reference synthesized from the stock itself (always zero).
  const pocket=input.aimBlend===undefined?
    lowReadyPocket(stockPocket(input.handling,input.armorPush),relaxed,relaxedWeight):{
      x:stockPocket('ready',input.armorPush).x+
        (stockPocket('ads',input.armorPush).x-stockPocket('ready',input.armorPush).x)*
        clamp(input.aimBlend,0,1),
      y:stockPocket('ready',input.armorPush).y+
        (stockPocket('ads',input.armorPush).y-stockPocket('ready',input.armorPush).y)*
        clamp(input.aimBlend,0,1),
      z:stockPocket(input.handling,input.armorPush).z
    };
  const rightGap=Math.max(0,primary.distanceTo(new THREE.Vector3(1,4,7))-LIMIT);
  const leftGap=Math.max(0,support.distanceTo(new THREE.Vector3(1,4,-7))-LIMIT);
  return {origin,rotation:new THREE.Euler(0,b.yaw,b.roll,'XYZ'),
    stock,primary,support,twoHanded:rightGap===0&&leftGap===0,
    primaryReachable:rightGap===0,handling:b.mode,
    contactError:rightGap+leftGap,stockError:stockless?0:anchorGap(stock,pocket)};
}
/** The support-hand rest/guard target for an impossible two-handed fit. */
export function supportGuardTarget(weapon:THREE.Vector3):THREE.Vector3{
  const target=weapon.clone();target.x=clamp(target.x,7,13);
  target.y=clamp(target.y,0,6);
  target.z=clamp(target.z,-5,-1);
  return target;
}
