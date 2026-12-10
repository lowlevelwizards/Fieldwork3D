/** CIR5: one presentation texture for existing physical materials.
 * The simulation's cached field is the only source. No new lights, meshes,
 * material clones, render targets, or knowledge/visibility authority.
 */
import * as THREE from 'three';
import type {Session} from '../breach-game.ts';
import {W,H} from '../breach-core.ts';
import {roomAwareLighting} from '../equipment-room-daylight.ts';
import {localIlluminationField,type LocalIlluminationField} from '../equipment-sight-lighting.ts';

export const LOCAL_LIGHT_GRID=48;
const receiverByRenderer=new WeakMap<THREE.WebGLRenderer,LocalIlluminationReceiver>();
const patched=new WeakSet<THREE.Material>();

export class LocalIlluminationReceiver{
 private readonly bytes=new Uint8Array(LOCAL_LIGHT_GRID*LOCAL_LIGHT_GRID*2);
 readonly texture=new THREE.DataTexture(this.bytes,LOCAL_LIGHT_GRID,LOCAL_LIGHT_GRID,THREE.RGFormat,THREE.UnsignedByteType);
 readonly bounds={value:new THREE.Vector4(0,0,W,H)};
 readonly enabled={value:0};
 readonly optic={value:0};
 private field:LocalIlluminationField|null=null;
 private lastKey='';
 constructor(renderer:THREE.WebGLRenderer){
  this.texture.name='CIR shared local illumination';
  this.texture.minFilter=this.texture.magFilter=THREE.NearestFilter;
  this.texture.generateMipmaps=false;this.texture.needsUpdate=true;
  receiverByRenderer.set(renderer,this);
 }
 reset(){this.field=null;this.lastKey='';this.enabled.value=0;this.optic.value=0;}
 update(s:Session,allowed=true,optic:0|1|2=0):boolean{
  this.optic.value=allowed?optic:0;
  const field=allowed&&roomAwareLighting(s)&&s.site?localIlluminationField(s):null;
  this.enabled.value=field?1:0;
  if(!field){this.field=null;this.lastKey='';return false;}
  if(field===this.field)return true;
  this.field=field;
  const b=s.site?.bounds??{minX:0,minY:0,maxX:W,maxY:H};
  const width=Math.max(1,b.maxX-b.minX),height=Math.max(1,b.maxY-b.minY);
  const key=[b.minX,b.minY,width,height,field.key].join('/');
  if(key===this.lastKey)return true;
  this.lastKey=key;this.bounds.value.set(b.minX,b.minY,width,height);
  const n=LOCAL_LIGHT_GRID;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const p={x:b.minX+(x+.5)*width/n,y:b.minY+(y+.5)*height/n};
   const index=(y*n+x)*2;
   this.bytes[index]=Math.round(Math.max(0,Math.min(1,field.sample(p)))*255);
   this.bytes[index+1]=Math.round(Math.max(0,Math.min(1,field.sampleInfrared(p)))*255);
  }
  this.texture.needsUpdate=true;
  return true;
 }
 dispose(){this.reset();this.texture.dispose();}
}

const needle='#include <opaque_fragment>';
const shaderHeader=`
uniform sampler2D fwLocalIllumination;
uniform vec4 fwLocalBounds;
uniform float fwLocalEnabled;
uniform float fwLocalOptic;
`;
const shade=`
 if(fwLocalEnabled>.5){
  vec3 fwLocalWorld=cameraPosition+transpose(mat3(viewMatrix))*(-vViewPosition);
  vec2 fwLocalUV=(fwLocalWorld.xz-fwLocalBounds.xy)/fwLocalBounds.zw;
  if(all(greaterThanEqual(fwLocalUV,vec2(0.0)))&&all(lessThanEqual(fwLocalUV,vec2(1.0)))){
   vec2 fwLocalSample=texture2D(fwLocalIllumination,fwLocalUV).rg;
   float fwLocalLevel=fwLocalSample.r;
   if(fwLocalOptic>.5){
    float fwSignal=min(1.0,fwLocalSample.r+fwLocalSample.g);
    float fwAvailable=min(1.0,fwSignal/.08);
    float fwLow=min(1.0,fwSignal/.67);
    float fwAssist=(fwLocalOptic>1.5?.78:.64)*fwAvailable;
    fwLocalLevel=max(fwLocalLevel,(fwLow+(1.0-fwLow)*fwAssist)*.67);
   }
   // Preserve the existing graphic normal bands and material colors. The
   // minimum is a presentation readability floor, not physical light.
   float fwLocalGain=mix(.035,1.0,smoothstep(0.0,.62,fwLocalLevel));
   outgoingLight=outgoingLight*fwLocalGain+diffuseColor.rgb*fwLocalLevel*.24;
  }
 }
`;
export function enableLocalIlluminationMaterial(material:THREE.Material):boolean{
 if(!(material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshToonMaterial)||
    patched.has(material))return false;
 const prior=material.onBeforeCompile;
 const key=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{
  prior.call(material,shader,renderer);
  const receiver=receiverByRenderer.get(renderer);
  if(!receiver||!shader.fragmentShader.includes(needle)||
     shader.fragmentShader.includes('uniform sampler2D fwLocalIllumination;'))return;
  shader.uniforms.fwLocalIllumination={value:receiver.texture};
  shader.uniforms.fwLocalBounds=receiver.bounds;
  shader.uniforms.fwLocalEnabled=receiver.enabled;
  shader.uniforms.fwLocalOptic=receiver.optic;
  shader.fragmentShader=shaderHeader+shader.fragmentShader.replace(needle,shade+needle);
 };
 material.customProgramCacheKey=()=>key()+':cir-local-light';
 patched.add(material);material.needsUpdate=true;return true;
}
/** Call on site composition and actual appearance changes, not every RAF. */
export function applyLocalIllumination(root:THREE.Object3D):void{
 root.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  for(const m of Array.isArray(node.material)?node.material:[node.material])
   enableLocalIlluminationMaterial(m);
 });
}
