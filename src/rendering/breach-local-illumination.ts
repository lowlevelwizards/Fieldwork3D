/** CIR5: one presentation texture for existing physical materials.
 * The simulation's cached field is the only source. No new lights, meshes,
 * material clones, render targets, or knowledge/visibility authority.
 */
import * as THREE from 'three';
import type {Session} from '../breach-game.ts';
import {W,H} from '../breach-core.ts';
import {roomContainsPoint} from '../worldgen/room-footprint.ts';
import type {Site} from '../breach-site.ts';
import type {Pt,Segment} from '../breach-core.ts';
import {FULL_LIGHT_LEVEL,NVG_SIGNAL_LEVEL,MATERIAL_FULL_LIGHT,MATERIAL_DARK_FLOOR,lightSourceBounds,type IlluminationSource} from '../equipment-light-field.ts';
import {bindTransientReceiverLight,modernTransientShade} from './breach-transient-receiver-light.ts';
import {roomAwareLighting} from '../equipment-room-daylight.ts';
import {localIlluminationField} from '../equipment-sight-lighting.ts';

export const LOCAL_LIGHT_GRID=64;
export const LOCAL_REGION_GRID=256;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
/** Sample the actual polygon footprint; 0 means exterior, 255 is reserved. */
export function illuminationRegion(site:Site,p:Pt):number{
 const i=site.rooms.findIndex(room=>roomContainsPoint(room,p));
 return i<0?0:Math.min(254,i+1);
}
/** Determine the exterior-facing side, not the entire wall's exposure. */
export function exteriorWallNormal(site:Site,wall:Segment):Pt|null{
 const dx=wall.b.x-wall.a.x,dy=wall.b.y-wall.a.y,len=Math.hypot(dx,dy);
 if(len<.01)return null;
 const nx=-dy/len,ny=dx/len;let votes=0;
 for(const t of [.25,.5,.75]){
  const x=wall.a.x+dx*t,y=wall.a.y+dy*t;
  const a=illuminationRegion(site,{x:x+nx*12,y:y+ny*12});
  const b=illuminationRegion(site,{x:x-nx*12,y:y-ny*12});
  if(!a&&b)votes++;else if(a&&!b)votes--;
 }
 return votes?{x:nx*Math.sign(votes)||0,y:ny*Math.sign(votes)||0}:null;
}
const wallSurfaces=new WeakMap<THREE.Material,{value:THREE.Vector3}>();
export function configureWallIllumination(material:THREE.Material,site:Site,wall:Segment,exterior:boolean){
 const n=exterior?exteriorWallNormal(site,wall):null;
 const value=wallSurfaces.get(material)??{value:new THREE.Vector3()};
 value.value.set(n?.x??0,n?.y??0,1);wallSurfaces.set(material,value);
}
const noWall={value:new THREE.Vector3()};
const receiverByRenderer=new WeakMap<THREE.WebGLRenderer,LocalIlluminationReceiver>();
const patched=new WeakSet<THREE.Material>();

/** Rasterize a conservative source footprint. Work stays bounded by the
 * existing grid. Previous coverage is included so removed lights clear. */
class DynamicLightChannel{
 readonly samples=new Float64Array(LOCAL_LIGHT_GRID**2);
 readonly warmth=new Float32Array(LOCAL_LIGHT_GRID**2);
 private readonly tint={weighted:0,total:0};
 private readonly coverage=new Uint8Array(LOCAL_LIGHT_GRID**2);
 private readonly next=new Uint8Array(LOCAL_LIGHT_GRID**2);
 private key:string|null=null;
 reset(){this.key=null;this.coverage.fill(0);this.samples.fill(0);this.warmth.fill(0);}
 update(key:string,sources:readonly IlluminationSource[],bounds:THREE.Vector4,points:readonly Pt[],sample:(p:Pt,tint?:{weighted:number;total:number})=>number,force:boolean,colored=false):number{
  if(!force&&this.key===key)return 0;
  this.key=key;this.next.fill(0);
  const n=LOCAL_LIGHT_GRID,dx=bounds.z/n,dy=bounds.w/n;
  for(const source of sources){
   if(source.enabled===false||source.intensity<=0||source.range<=0)continue;
   const area=lightSourceBounds(source);
   const x0=Math.max(0,Math.floor((area.minX-bounds.x)/dx));
   const x1=Math.min(n-1,Math.ceil((area.maxX-bounds.x)/dx));
   const y0=Math.max(0,Math.floor((area.minY-bounds.y)/dy));
   const y1=Math.min(n-1,Math.ceil((area.maxY-bounds.y)/dy));
   if(x0>x1||y0>y1)continue;
   for(let y=y0;y<=y1;y++)this.next.fill(1,y*n+x0,y*n+x1+1);
  }
  let count=0;
  for(let i=0;i<points.length;i++){
   if(this.next[i]){
    this.tint.weighted=0;this.tint.total=0;
    this.samples[i]=sample(points[i],colored?this.tint:undefined);
    if(colored)this.warmth[i]=this.tint.total>0?this.tint.weighted/this.tint.total:0;
    count++;
   }else if(this.coverage[i]){this.samples[i]=0;this.warmth[i]=0;}
  }
  this.coverage.set(this.next);return count;
 }
}
export type PresentedLightSeats=ReadonlyMap<string,{p:Pt;heading:number}>;
/** Replace only existing mounted emitters: a visual pose cannot add a light. */
export function presentedLightSources(sources:readonly IlluminationSource[],seats?:PresentedLightSeats){
 if(!seats?.size)return sources;
 let changed=false;
 const resolved=sources.map(source=>{
  const seat=source.kind==='mounted'?seats.get(source.id):undefined;
  if(!seat)return source;
  changed=true;
  return {...source,p:seat.p,heading:seat.heading};
 });
 return changed?resolved:sources;
}
export class LocalIlluminationReceiver{
 private readonly bytes=new Uint8Array(LOCAL_LIGHT_GRID*LOCAL_LIGHT_GRID*4);
 private readonly visibleChannel=new DynamicLightChannel();
 private readonly infraredChannel=new DynamicLightChannel();
 /** Counts actual sampler calls; diagnostics only, no timers or hot-path logs. */
 readonly work={staticSamples:0,visibleSamples:0,infraredSamples:0,uploads:0};
 private readonly staticSamples=new Float32Array(LOCAL_LIGHT_GRID*LOCAL_LIGHT_GRID);
 private readonly staticWarmth=new Float32Array(LOCAL_LIGHT_GRID*LOCAL_LIGHT_GRID);
 private readonly regionBytes=new Uint8Array(LOCAL_REGION_GRID*LOCAL_REGION_GRID);
 private readonly fallbackBytes=new Uint8Array(256*4);
 readonly roomFallback=new THREE.DataTexture(this.fallbackBytes,256,1,THREE.RGBAFormat,THREE.UnsignedByteType);
 readonly texture=new THREE.DataTexture(this.bytes,LOCAL_LIGHT_GRID,LOCAL_LIGHT_GRID,THREE.RGBAFormat,THREE.UnsignedByteType);
 readonly regions=new THREE.DataTexture(this.regionBytes,LOCAL_REGION_GRID,LOCAL_REGION_GRID,THREE.RedFormat,THREE.UnsignedByteType);
 readonly exteriorAmbient={value:0};
 private lastSite:Site|null=null;
 private lastStaticKey='';
 private lastBoundsKey='';
 private points:Pt[]=[];
 private regionIds=new Uint8Array(LOCAL_LIGHT_GRID*LOCAL_LIGHT_GRID);
 readonly bounds={value:new THREE.Vector4(0,0,W,H)};
 readonly enabled={value:0};
 readonly optic={value:0};
 private lastKey='';
 private readonly renderer:THREE.WebGLRenderer;
 constructor(renderer:THREE.WebGLRenderer){
  this.renderer=renderer;
  this.texture.name='CIR shared local illumination';
  this.texture.minFilter=this.texture.magFilter=THREE.NearestFilter;
  this.texture.generateMipmaps=false;this.texture.needsUpdate=true;
  this.roomFallback.name='LEP room ambient fallback';
  this.roomFallback.minFilter=this.roomFallback.magFilter=THREE.NearestFilter;
  this.roomFallback.generateMipmaps=false;this.roomFallback.needsUpdate=true;
  this.regions.name='EIE static room footprint';
  this.regions.minFilter=this.regions.magFilter=THREE.NearestFilter;
  this.regions.generateMipmaps=false;this.regions.needsUpdate=true;
  receiverByRenderer.set(renderer,this);
 }
 reset(){this.lastKey='';this.lastStaticKey='';this.lastBoundsKey='';this.lastSite=null;this.points.length=0;this.visibleChannel.reset();this.infraredChannel.reset();this.enabled.value=0;this.optic.value=0;}
 update(s:Session,allowed=true,optic:0|1|2=0,seats?:PresentedLightSeats):boolean{
  this.optic.value=allowed?optic:0;
  const field=allowed&&roomAwareLighting(s)&&s.site?localIlluminationField(s):null;
  this.enabled.value=field?1:0;
  if(!field){this.lastKey='';return false;}
  const site=s.site!;
  const b=site.bounds??{minX:0,minY:0,maxX:W,maxY:H};
  const width=Math.max(1,b.maxX-b.minX),height=Math.max(1,b.maxY-b.minY);
  const boundsKey=[b.minX,b.minY,width,height].join('/');
  const changedSite=this.lastSite!==site||this.lastBoundsKey!==boundsKey;
  const visibleSources=presentedLightSources(field.portableSources,seats);
  const drawn=visibleSources!==field.portableSources;
  const visibleKey=drawn?JSON.stringify(visibleSources):field.visibleKey;
  const key=boundsKey+'/'+field.staticKey+'/'+visibleKey+'/'+field.infraredKey;
  if(!changedSite&&key===this.lastKey)return true;
  this.lastKey=key;this.bounds.value.set(b.minX,b.minY,width,height);
  this.exteriorAmbient.value=field.ambient;
  const n=LOCAL_LIGHT_GRID;
  if(changedSite){
   this.lastSite=site;this.lastBoundsKey=boundsKey;this.lastStaticKey='';
   this.points=[];this.visibleChannel.reset();this.infraredChannel.reset();
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p={x:b.minX+(x+.5)*width/n,y:b.minY+(y+.5)*height/n};
    this.regionIds[this.points.length]=illuminationRegion(site,p);
    this.points.push(p);
   }
   // Rasterize actual room polygons once per site, not per frame or light.
   // Region ids encode no occupants or knowledge.
   this.regionBytes.fill(0);
   const m=LOCAL_REGION_GRID;
   for(let i=site.rooms.length-1;i>=0;i--){
    const room=site.rooms[i],id=Math.min(254,i+1);
    const x0=Math.max(0,Math.floor((room.x-b.minX)*m/width));
    const x1=Math.min(m-1,Math.ceil((room.x+room.w-b.minX)*m/width));
    const y0=Math.max(0,Math.floor((room.y-b.minY)*m/height));
    const y1=Math.min(m-1,Math.ceil((room.y+room.h-b.minY)*m/height));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     if(roomContainsPoint(room,{x:b.minX+(x+.5)*width/m,y:b.minY+(y+.5)*height/m}))
      this.regionBytes[y*m+x]=id;
    }
   }
   this.regions.needsUpdate=true;
  }
  const staticKey=boundsKey+'/'+field.staticKey;
  const refreshStatic=staticKey!==this.lastStaticKey;
  if(refreshStatic){
   this.lastStaticKey=staticKey;
   for(let i=0;i<256;i++){
    const room=i?site.rooms[i-1]:undefined,offset=i*4;
    this.fallbackBytes[offset]=Math.round(clamp(i?field.enclosedFloor+(room?field.roomFill.get(room.id)??0:0):field.ambient)*255);
    this.fallbackBytes[offset+1]=0;this.fallbackBytes[offset+2]=i;
    this.fallbackBytes[offset+3]=Math.round(clamp(.5+(3500-(room?field.roomTemperature.get(room.id)??3500:3500))/4000)*255);
   }
   this.roomFallback.needsUpdate=true;
  }
  this.work.visibleSamples+=this.visibleChannel.update(visibleKey,visibleSources,this.bounds.value,this.points,drawn?(p,t)=>field.samplePortableWith(visibleSources,p,t):field.samplePortable,refreshStatic,true);
  this.work.infraredSamples+=this.infraredChannel.update(field.infraredKey,field.infraredSources,this.bounds.value,this.points,field.sampleInfrared,refreshStatic);
  let dirty=refreshStatic;
  for(let i=0;i<this.points.length;i++){
   const p=this.points[i],index=i*4,region=this.regionIds[i];
   if(refreshStatic){
    this.staticSamples[i]=field.sampleStatic(p);this.work.staticSamples++;
    const room=region?site.rooms[region-1]:undefined;
    const kelvin=room?field.roomTemperature.get(room.id):undefined;
    this.bytes[index+2]=region;
    this.staticWarmth[i]=clamp(.5+(3500-(kelvin??3500))/4000)-.5;
   }
   const visible=Math.round(clamp(this.staticSamples[i]+this.visibleChannel.samples[i])*255);
   const infrared=Math.round(clamp(this.infraredChannel.samples[i])*255);
   const staticLevel=this.staticSamples[i],dynamicLevel=this.visibleChannel.samples[i];
   const warmth=dynamicLevel<=0?this.staticWarmth[i]:(staticLevel*this.staticWarmth[i]+dynamicLevel*this.visibleChannel.warmth[i])/Math.max(.001,staticLevel+dynamicLevel);
   const encodedWarmth=Math.round(clamp(.5+warmth)*255);
   if(this.bytes[index]!==visible||this.bytes[index+1]!==infrared||this.bytes[index+3]!==encodedWarmth){
    dirty=true;this.bytes[index]=visible;this.bytes[index+1]=infrared;this.bytes[index+3]=encodedWarmth;
   }
  }
  if(dirty){this.texture.needsUpdate=true;this.work.uploads++;}
  return true;
 }
 dispose(){this.reset();if(receiverByRenderer.get(this.renderer)===this)receiverByRenderer.delete(this.renderer);this.texture.dispose();this.regions.dispose();this.roomFallback.dispose();}
}

const needle='#include <opaque_fragment>';
const shaderHeader=`
uniform sampler2D fwLocalIllumination;
uniform sampler2D fwLocalRegions;
uniform sampler2D fwRoomFallback;
uniform float fwExteriorAmbient;
uniform vec3 fwWallSurface;
uniform vec4 fwLocalBounds;
uniform float fwLocalEnabled;
uniform float fwLocalOptic;
vec4 fwRegionSample(vec2 uv){
 float region=texture2D(fwLocalRegions,uv).r;
 vec2 cell=uv*${LOCAL_LIGHT_GRID}.0-.5;
 vec2 base=floor(cell),t=fract(cell);
 vec4 a=texture2D(fwLocalIllumination,(base+vec2(.5,.5))/${LOCAL_LIGHT_GRID}.0);
 vec4 b=texture2D(fwLocalIllumination,(base+vec2(1.5,.5))/${LOCAL_LIGHT_GRID}.0);
 vec4 c=texture2D(fwLocalIllumination,(base+vec2(.5,1.5))/${LOCAL_LIGHT_GRID}.0);
 vec4 d=texture2D(fwLocalIllumination,(base+vec2(1.5,1.5))/${LOCAL_LIGHT_GRID}.0);
 vec4 w=vec4((1.0-t.x)*(1.0-t.y),t.x*(1.0-t.y),(1.0-t.x)*t.y,t.x*t.y);
 w*=vec4(1.0-step(.001,abs(a.b-region)),1.0-step(.001,abs(b.b-region)),1.0-step(.001,abs(c.b-region)),1.0-step(.001,abs(d.b-region)));
 float sum=dot(w,vec4(1.0));
 if(sum<.0001)return texture2D(fwRoomFallback,vec2((region*255.0+.5)/256.0,.5));
 return (a*w.x+b*w.y+c*w.z+d*w.w)/sum;
}
`;
const viewWorld='cameraPosition+transpose(mat3(viewMatrix))*(-vViewPosition)';
/** One material response. Basic/billboard receivers supply an explicit
 * world position; lit surfaces use the existing reconstructed position. */
const receiverShade=(world:string,lit:boolean)=>`
 if(fwLocalEnabled>.5){
  vec3 fwLocalWorld=${world};
  vec2 fwPoint=fwLocalWorld.xz;
  ${lit?`bool fwOutsideWall=false;
  // The uniform is 0 for ordinary objects; no wall-normal calculation.
  if(fwWallSurface.z>.5){
   vec3 fwWorldNormal=transpose(mat3(viewMatrix))*normal;
   fwPoint+=fwWorldNormal.xz*9.0;
   fwOutsideWall=length(fwWallSurface.xy)>.5&&(dot(fwWorldNormal.xz,fwWallSurface.xy)>.25||fwWorldNormal.y>.5);
  }`:''}
  vec2 fwLocalUV=(fwPoint-fwLocalBounds.xy)/fwLocalBounds.zw;
  if(all(greaterThanEqual(fwLocalUV,vec2(0.0)))&&all(lessThanEqual(fwLocalUV,vec2(1.0)))){
   vec4 fwLocalSample=fwRegionSample(fwLocalUV);
   ${lit?'if(fwOutsideWall)fwLocalSample=vec4(max(fwLocalSample.r,fwExteriorAmbient),fwLocalSample.g,0.0,.5);':''}
   float fwLocalLevel=fwLocalSample.r;
   if(fwLocalOptic>.5){
    float fwSignal=min(1.0,fwLocalSample.r+fwLocalSample.g);
    float fwAvailable=min(1.0,fwSignal/${NVG_SIGNAL_LEVEL});
    float fwLow=min(1.0,fwSignal/${FULL_LIGHT_LEVEL});
    float fwAssist=(fwLocalOptic>1.5?.78:.64)*fwAvailable;
    fwLocalLevel=max(fwLocalLevel,(fwLow+(1.0-fwLow)*fwAssist)*${FULL_LIGHT_LEVEL});
   }
   // Preserve the existing graphic normal bands and material colors. The
   // minimum is a presentation readability floor, not physical light.
   float fwLevelT=clamp(fwLocalLevel/${MATERIAL_FULL_LIGHT},0.0,1.0);
   float fwLocalGain=mix(${MATERIAL_DARK_FLOOR},1.0,.38*fwLevelT+.62*smoothstep(0.0,1.0,fwLevelT));
   float fwWarm=(fwLocalSample.a-.5)*fwLocalLevel;
   vec3 fwTint=vec3(1.0+fwWarm*.20,1.0+fwWarm*.035,1.0-fwWarm*.27);
   outgoingLight=(outgoingLight*fwLocalGain${lit?'+diffuseColor.rgb*fwLocalLevel*(.24+.20*(1.0-smoothstep(0.0,.62,fwLocalLevel)))':''})*fwTint;
   // Bright visible light washes out this surface, not the entire view.
   // Work before tone mapping; keep the low-light/IR assist above unchanged.
   if(fwLocalOptic>.5){
    float fwOpticWash=smoothstep(.40,.78,fwLocalSample.r);
    outgoingLight=mix(outgoingLight,vec3(1.35),fwOpticWash*.66);
   }
  }
 }
`;
type ReceiverShader={fragmentShader:string;vertexShader:string;uniforms:Record<string,{value:any}>};
function bindLocalUniforms(shader:ReceiverShader,receiver:LocalIlluminationReceiver,material:THREE.Material){
  shader.uniforms.fwLocalIllumination={value:receiver.texture};
  shader.uniforms.fwLocalRegions={value:receiver.regions};
  shader.uniforms.fwRoomFallback={value:receiver.roomFallback};
  shader.uniforms.fwExteriorAmbient=receiver.exteriorAmbient;
  shader.uniforms.fwWallSurface=wallSurfaces.get(material)??noWall;
  shader.uniforms.fwLocalBounds=receiver.bounds;
  shader.uniforms.fwLocalEnabled=receiver.enabled;
  shader.uniforms.fwLocalOptic=receiver.optic;
}
const shade=receiverShade(viewWorld,true);
const physicalBasicShade=(world:string)=>receiverShade(world,false);
/** The billboard batch already owns its own shader and per-instance center.
 * Reuse the same receiver response, without another buffer or CPU field scan. */
export function enablePhysicalPuffLighting(material:THREE.ShaderMaterial):void{
 if(patched.has(material))return;
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{
  prior.call(material,shader,renderer);
  const receiver=receiverByRenderer.get(renderer);
  const output='gl_FragColor=vec4(vTint*shade,alpha);';
  if(!receiver||!shader.fragmentShader.includes(output))return;
  bindLocalUniforms(shader,receiver,material);
  const world='vFWPhysicalWorld';
  const transient=bindTransientReceiverLight(shader,renderer)?modernTransientShade(world,'vec3(0.0)'):'';
  shader.vertexShader='varying vec3 vFWPhysicalWorld;\n'+shader.vertexShader.replace('vec4 center=modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);','vFWPhysicalWorld=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;\nvec4 center=modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);');
  shader.fragmentShader=shaderHeader+'varying vec3 vFWPhysicalWorld;\n'+shader.fragmentShader.replace(output,
   'vec3 outgoingLight=vTint*shade;vec4 diffuseColor=vec4(vTint,alpha);'+physicalBasicShade(world)+transient+'gl_FragColor=vec4(outgoingLight,alpha);');
 };
 material.customProgramCacheKey=()=>key()+':lep-puff-light';
 patched.add(material);material.needsUpdate=true;
}
/** Basic materials are opt-in physical evidence; UI and luminous FX stay unlit. */
export function enableLocalIlluminationMaterial(material:THREE.Material,physicalBasic=false):boolean{
 const basic=physicalBasic&&material instanceof THREE.MeshBasicMaterial;
 if(!(material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshToonMaterial||basic)||
    patched.has(material))return false;
 const prior=material.onBeforeCompile;
 const key=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{
  prior.call(material,shader,renderer);
  const receiver=receiverByRenderer.get(renderer);
  if(!receiver||!shader.fragmentShader.includes(needle)||
     shader.fragmentShader.includes('uniform sampler2D fwLocalIllumination;'))return;
  bindLocalUniforms(shader,receiver,material);
  const world=basic?'vFWPhysicalWorld':viewWorld;
  const normal=basic?'vec3(0.0)':'normal';
  if(basic){
   const project='#include <project_vertex>';
   if(!shader.vertexShader.includes(project))return;
   shader.vertexShader='varying vec3 vFWPhysicalWorld;\n'+shader.vertexShader.replace(project,`
    vec4 fwPhysicalPosition=vec4(transformed,1.0);
    #ifdef USE_BATCHING
     fwPhysicalPosition=batchingMatrix*fwPhysicalPosition;
    #endif
    #ifdef USE_INSTANCING
     fwPhysicalPosition=instanceMatrix*fwPhysicalPosition;
    #endif
    vFWPhysicalWorld=(modelMatrix*fwPhysicalPosition).xyz;
    `+project);
   shader.fragmentShader='varying vec3 vFWPhysicalWorld;\n'+shader.fragmentShader;
  }
  const local=basic?physicalBasicShade(world):shade;
  const transient=bindTransientReceiverLight(shader,renderer)?modernTransientShade(world,normal):'';
  shader.fragmentShader=shaderHeader+shader.fragmentShader.replace(needle,local+transient+needle);
 };
 material.customProgramCacheKey=()=>key()+':lep-physical-light-'+(basic?'basic':'lit');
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
