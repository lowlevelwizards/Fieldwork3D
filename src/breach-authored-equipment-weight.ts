/** HA13: read-only visual equipment load. Existing motor encumbrance,
 * weapon fit, contact targets and attachment mount constraints remain owners. */
import {totalEquipmentMass,type EquipmentLoadout} from './equipment-loadouts.ts';
import {resolveWeaponAssembly,type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {FootTarget} from './breach-footsteps.ts';
import {packInertia} from './breach-gear-inertia.ts';
export type VisualEquipmentLoad=Readonly<{kg:number;weaponKg:number;load:number}>;
const unit=(x:number)=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
const smooth=(x:number)=>{const t=unit(x);return t*t*(3-2*t);};
const clamp=(x:number,a:number,b:number)=>Number.isFinite(x)?Math.max(a,Math.min(b,x)):0;
const neutral:VisualEquipmentLoad=Object.freeze({kg:0,weaponKg:0,load:0});
type Cached={appearanceKey:string;config:WeaponConfiguration|undefined;signature:string;value:VisualEquipmentLoad};
const cache=new WeakMap<object,Cached>();
export function visualEquipmentLoad(owner:object,appearanceKey:string,
 kit:EquipmentLoadout|undefined,config:WeaponConfiguration|undefined,unarmed=false):VisualEquipmentLoad{
 if(!kit||unarmed)return neutral;
 // Existing appearance fingerprint includes slot and inventory contents;
 // configuration is separate because changing a receiver need not rebuild clothing.
 const previous=cache.get(owner);
 // Assembly configurations are immutable by contract (the assembly resolver
 // already caches by identity). Avoid serialization on every steady frame.
 if(previous?.appearanceKey===appearanceKey&&previous.config===config)return previous.value;
 const signature=JSON.stringify(config??null);
 if(previous?.appearanceKey===appearanceKey&&previous.signature===signature){
  previous.config=config;return previous.value;
 }
 const kg=Math.max(0,totalEquipmentMass(kit,config));
 const weaponKg=config?resolveWeaponAssembly(config).massKg:0;
 const value={kg,weaponKg,load:smooth((kg-8)/20)};
 cache.set(owner,{appearanceKey,config,signature,value});return value;
}
export function loadedBodyExpression(p:Readonly<{load:VisualEquipmentLoad;speed:number;
 feet:readonly [FootTarget,FootTarget];acceleration?:number;drive?:number;brake?:number;
 aim?:number;suppressed?:boolean;blocked?:boolean;direction?:number}>){
 if(p.suppressed||p.blocked||!Number.isFinite(p.speed))return {lean:0,head:0,compression:0};
 const w=p.load.load*(1-unit(p.aim??0))*smooth(p.speed/14);
 const forward=clamp(Math.cos(p.direction??0),-.5,1);
 const impulse=clamp((p.acceleration??0)/200,-1,1);
 const drive=unit(p.drive??0),brake=unit(p.brake??0);
 const left=p.feet[0],right=p.feet[1];
 const landing=Math.max(left.phase==='landing'?Math.sin(Math.PI*unit(left.progress??0))**2:0,
  right.phase==='landing'?Math.sin(Math.PI*unit(right.progress??0))**2:0);
 const grounded=left.contact&&right.contact;
 const weapon=unit((p.load.weaponKg-2)/5);
 return {lean:(-.055*forward-.035*impulse-.025*drive+.025*brake-.018*weapon)*w,
  head:(.025*forward+.016*impulse)*w,
  compression:grounded?(.16*landing+.13*brake)*w:0};
}
/** Existing pack motion scale already incorporates actual cargo and mount.
 * Never override that scale: direct and adapter mounts remain rigid. */
export function loadedPackMotion(acceleration:number,torsoSide:number,load:VisualEquipmentLoad,
 drive:number,brake:number,suppressed:boolean){
 const base=packInertia(acceleration,torsoSide);
 if(suppressed)return base;
 const residual=(unit(drive)-unit(brake))*load.load;
 return {lean:clamp(base.lean-.012*residual,-.04,.04),
  side:clamp(base.side-.06*residual,-.22,.22)};
}
