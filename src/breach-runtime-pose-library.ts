/** PW1–PW7: validated data shared by tactical, replay and Workbench.
 * No editor dependency or render clock. The shipped library is deliberately
 * empty until human-approved authoring is committed; existing references
 * remain the fallback. Explicit local publication is same-browser only. */
import {FAMILY_PRESETS,defaultCatalogReference,FAMILY_PART_SLOTS} from './equipment-weapon-families.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {WeaponId} from './breach-combat.ts';
import type {WorkbenchPose,Vec3} from './operator-pose-workbench.ts';
import type {Handling} from './breach-weapon-pose.ts';
import {SHIPPED_WEAPON_POSES} from './breach-shipped-weapon-poses.ts';
export const POSE_SLOTS=['low','high','ready','point','ads','short'] as const;
export const RUNTIME_POSE_STORAGE='fieldwork.runtime-weapon-poses.v3';
export const DRAFT_POSE_STORAGE='fieldwork.runtime-weapon-poses.draft.v3';
export type PoseScope='weapon'|'family'|'class';
export type WeaponContactRecipe={support:Vec3;firing:Vec3;supportRotation:Vec3;firingRotation:Vec3};
export type RuntimePoseEntry={pose:WorkbenchPose;quality:'tuned'|'generated'};
export type RuntimePoseLibrary={version:3;kind:'fieldwork-runtime-poses';poses:Record<string,Partial<Record<Handling,RuntimePoseEntry>>>;contacts:Record<string,WeaponContactRecipe>};
export const newRuntimePoseLibrary=():RuntimePoseLibrary=>({version:3,kind:'fieldwork-runtime-poses',poses:{},contacts:{}});
const targetKeys=['stock','supportShoulder','firingShoulder','supportHand','firingHand','supportElbow','firingElbow'] as const;
const presetIds=new Set([...FAMILY_PRESETS.map(p=>p.id),'shotgun']);
const weaponIds=new Set(['carbine','rifle','smg','shotgun']);
const validScope=(k:string)=>k.startsWith('weapon:')?presetIds.has(k.slice(7)):k.startsWith('class:')?weaponIds.has(k.slice(6)):k.startsWith('family:')&&FAMILY_PRESETS.some(p=>k==='family:'+p.family+':'+p.weapon);
const vec=(v:unknown,limit:number):Vec3=>{
 if(!Array.isArray(v)||v.length!==3||v.some(x=>typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>limit))throw Error('Invalid pose vector');
 return [...v] as Vec3;
};
export function parseRuntimePoseLibrary(raw:string):RuntimePoseLibrary{
 if(raw.length>2_000_000)throw Error('Pose library too large');
 const a=JSON.parse(raw);if(a?.version!==3||a.kind!=='fieldwork-runtime-poses'||!a.poses||!a.contacts||Array.isArray(a.poses)||Array.isArray(a.contacts))throw Error('Expected v3 runtime pose library');
 const out=newRuntimePoseLibrary();
 for(const [key,slots] of Object.entries(a.poses)){
  if(!validScope(key)||!slots||typeof slots!=='object'||Array.isArray(slots))throw Error('Invalid pose scope '+key);
  const next:Partial<Record<Handling,RuntimePoseEntry>>={};
  for(const [slot,row] of Object.entries(slots)){
   if(!POSE_SLOTS.includes(slot as Handling)||!row||typeof row!=='object')throw Error('Invalid stance '+slot);
   const e=row as RuntimePoseEntry,p=e.pose;
   if(!p||p.version!==1||!presetIds.has(p.preset)||!weaponIds.has(p.weapon)||!p.targets||!['tuned','generated'].includes(e.quality))throw Error('Invalid pose entry');
   const preset=FAMILY_PRESETS.find(x=>x.id===p.preset);
   if((preset?.weapon??'shotgun')!==p.weapon)throw Error('Preset/weapon mismatch');
   if(key!==poseScopeKey(key.startsWith('weapon:')?'weapon':key.startsWith('family:')?'family':'class',p.preset))throw Error('Pose source does not match scope');
   const targets=Object.fromEntries(targetKeys.map(k=>[k,vec(p.targets[k],80)])) as WorkbenchPose['targets'];
   next[slot as Handling]={quality:e.quality,pose:{version:1,weapon:p.weapon,preset:p.preset,targets,torso:vec(p.torso,180),weaponRotation:vec(p.weaponRotation,180)}};
  }
  out.poses[key]=next;
 }
 for(const [key,row] of Object.entries(a.contacts)){
  if(!validScope(key)||!row||typeof row!=='object')throw Error('Invalid contact scope '+key);
  const c=row as WeaponContactRecipe;
  out.contacts[key]={support:vec(c.support,12),firing:vec(c.firing,12),supportRotation:vec(c.supportRotation,180),firingRotation:vec(c.firingRotation,180)};
 }
 return out;
}
export function poseScopeKey(scope:PoseScope,preset:string):string{
 const p=FAMILY_PRESETS.find(x=>x.id===preset);
 if(scope==='weapon')return 'weapon:'+preset;
 if(scope==='family'&&p)return 'family:'+p.family+':'+p.weapon;
 return 'class:'+(p?.weapon??'shotgun');
}
const resolutionCache=new WeakMap<WeaponConfiguration,string[]>();
const classicResolutionCache=new Map<WeaponId,string[]>();
export function poseResolutionKeys(weapon:WeaponId,config?:WeaponConfiguration):string[]{
 const valid=config?.weapon===weapon?config:undefined;
 const cached=valid?resolutionCache.get(valid):classicResolutionCache.get(weapon);if(cached)return cached;
 const b=valid?.build;
 const candidates=b?FAMILY_PRESETS.filter(p=>p.weapon===weapon&&p.family===b.family&&p.parts.receiver===b.parts.receiver&&p.parts.barrel===b.parts.barrel):[];
 const score=(p:typeof FAMILY_PRESETS[number])=>FAMILY_PART_SLOTS.filter(s=>s!=='magazine'&&p.parts[s]===b?.parts[s]).length;
 const exact=b?candidates.sort((a,b)=>score(b)-score(a))[0]:defaultCatalogReference(weapon);
 const keys=[...(!b&&weapon==='shotgun'?['weapon:shotgun']:[]),...(exact?['weapon:'+exact.id]:[]),...(b?['family:'+b.family+':'+weapon]:exact?['family:'+exact.family+':'+weapon]:[]),'class:'+weapon];
 if(valid)resolutionCache.set(valid,keys);else classicResolutionCache.set(weapon,keys);return keys;
}
export const bundledRuntimePoseLibrary=()=>parseRuntimePoseLibrary(JSON.stringify(SHIPPED_WEAPON_POSES));
let active=bundledRuntimePoseLibrary(),revision=0;
try{if(typeof localStorage!=='undefined'){const raw=localStorage.getItem(RUNTIME_POSE_STORAGE);if(raw)active=parseRuntimePoseLibrary(raw);}}catch{/* invalid local draft never affects gameplay */}
export function runtimePoseRevision(){return revision;}
export function getRuntimePoseLibrary(){return active;}
export function installRuntimePoseLibrary(value:RuntimePoseLibrary){active=parseRuntimePoseLibrary(JSON.stringify(value));revision++;}
/** Synchronous, editor-only preview scope. Both libraries have already passed
 * the validation boundary; restore even if the comparison solver throws. */
export function withRuntimePosePreview<T>(library:RuntimePoseLibrary,run:()=>T):T{
 const previous=active;if(previous===library)return run();
 active=library;revision++;
 try{return run();}finally{active=previous;revision++;}
}
export function resolveRuntimePose(weapon:WeaponId,config:WeaponConfiguration|undefined,slot:Handling,library=active){
 for(const key of poseResolutionKeys(weapon,config)){const entry=library.poses[key]?.[slot];if(entry?.quality==='tuned')return {key,pose:entry.pose};}
 return null;
}
export function resolveRuntimeContacts(weapon:WeaponId,config:WeaponConfiguration|undefined,library=active){
 for(const key of poseResolutionKeys(weapon,config)){const contacts=library.contacts[key];if(contacts)return {key,contacts};}
 return null;
}
