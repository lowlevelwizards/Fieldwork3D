/** Fixed, shadowless local illumination budget.
 * Sources come exclusively from already-disclosed recorded visual events.
 * V17.3a bounds the point-light sphere by the nearest opaque surface.
 * V17.3c extends the open side on graphic world material receivers.
 */
import * as THREE from 'three';
import {safeTransientLightRange,type TransientLightWorld} from './breach-transient-light-geometry.ts';
import type {Door,Segment} from '../breach-core.ts';
import {TransientReceiverLight,registerTransientReceiverLight,unregisterTransientReceiverLight} from './breach-transient-receiver-light.ts';
export const TRANSIENT_LIGHT_LIMIT=2;
type Channel='muzzle'|'flash';
export const TRANSIENT_LIGHT_PROFILES={muzzle:{color:0xffd5a0,range:24,peak:240,life:.09},
 flash:{color:0xfff1ce,range:58,peak:1650,life:.30}} as const;
export function transientVisualScale(kind:string|undefined,reduced:boolean):number{
 return (kind==='frag'?.52:1)*(reduced?.25:1);
}
export function transientLightIntensity(channel:Channel,age:number,strength=1):number{
 const p=TRANSIENT_LIGHT_PROFILES[channel];
 if(!Number.isFinite(age)||age<0||age>=p.life||!Number.isFinite(strength))return 0;
 const t=1-age/p.life;
 return p.peak*t*t*Math.max(0,Math.min(1,strength));
}
export class TransientLightPreview{
 readonly muzzle=new THREE.PointLight(TRANSIENT_LIGHT_PROFILES.muzzle.color,0,TRANSIENT_LIGHT_PROFILES.muzzle.range,2);
 readonly flash=new THREE.PointLight(TRANSIENT_LIGHT_PROFILES.flash.color,0,TRANSIENT_LIGHT_PROFILES.flash.range,2);
 private muzzleId=-Infinity;private flashId=-Infinity;
 private readonly root:THREE.Object3D;
 private readonly receiver:TransientReceiverLight|null;
 private readonly source={x:0,y:0};
 private readonly renderer:THREE.WebGLRenderer|undefined;
 private lastWorld:TransientLightWorld|null=null;
 private readonly confined=new Map<Channel,{key:string;range:number}>();
 constructor(root:THREE.Object3D,renderer?:THREE.WebGLRenderer){
  this.root=root;this.renderer=renderer;
  this.receiver=renderer?new TransientReceiverLight():null;
  if(renderer&&this.receiver)registerTransientReceiverLight(renderer,this.receiver);
  for(const light of [this.muzzle,this.flash]){
   light.castShadow=false;
   light.userData.fieldworkRenderCategory='effects';
   root.add(light);
  }
 }
 begin(){this.muzzle.intensity=0;this.flash.intensity=0;this.muzzleId=this.flashId=-Infinity;
  this.muzzle.distance=TRANSIENT_LIGHT_PROFILES.muzzle.range;this.flash.distance=TRANSIENT_LIGHT_PROFILES.flash.range;
  this.receiver?.begin();}
 offer(channel:Channel,id:number,x:number,y:number,z:number,age:number,strength=1){
  if(!Number.isFinite(id)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return;
  const light=this[channel],intensity=transientLightIntensity(channel,age,strength);
  const previous=channel==='muzzle'?this.muzzleId:this.flashId;
  if(intensity<=0||intensity<light.intensity||intensity===light.intensity&&id<=previous)return;
  light.position.set(x,y,z);light.intensity=intensity;
  if(channel==='muzzle')this.muzzleId=id;else this.flashId=id;
 }
 /** Call once after selecting eligible events, never once per candidate.
  * Fail closed instead of allowing the Three.js distance=0 infinite range.
  */
 confine(world:TransientLightWorld,doors:readonly Door[],coveringSegments:readonly Segment[]=[],modern=false,geometryKey?:string){
  if(this.lastWorld!==world){this.lastWorld=world;this.confined.clear();this.receiver?.invalidate();}
  const shaderOnly=modern&&!!this.receiver;
  this.receiver?.begin(shaderOnly);
  for(const channel of ['muzzle','flash'] as const){
   const light=this[channel];if(light.intensity<=0)continue;
   const source=this.source,profile=TRANSIENT_LIGHT_PROFILES[channel];
   source.x=light.position.x;source.y=light.position.z;
   // A modern receiver uses only the polar mask, so the native sphere's
   // conservative radius is irrelevant. Avoid a second broadphase query.
   let distance:number=profile.range;
   if(!shaderOnly){
    const key=geometryKey===undefined?'':JSON.stringify([geometryKey,source.x,source.y,profile.range]);
    const cached=this.confined.get(channel);
    distance=key&&cached?.key===key?cached.range:safeTransientLightRange(world,doors,source,profile.range,coveringSegments);
    if(key)this.confined.set(channel,{key,range:distance});
   }
   this.receiver?.offer(channel==='muzzle'?0:1,world,doors,source,
    light.position.y,profile.range,distance,light.intensity/profile.peak,coveringSegments,geometryKey);
   light.distance=Math.max(.001,distance);
   if(shaderOnly||distance<=.001)light.intensity=0;
  }
  this.receiver?.finish();
 }
 reset(){this.begin();this.lastWorld=null;this.confined.clear();this.receiver?.invalidate();}
 dispose(){this.begin();this.root.remove(this.muzzle,this.flash);this.muzzle.dispose();this.flash.dispose();if(this.renderer&&this.receiver)unregisterTransientReceiverLight(this.renderer,this.receiver);this.receiver?.dispose();}
}
