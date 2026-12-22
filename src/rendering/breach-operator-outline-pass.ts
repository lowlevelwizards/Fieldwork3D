/** Tactical silhouettes: one low-resolution rig mask, one edge composite.
 * The caller supplies only presentation-disclosed actors. Geometry is
 * borrowed, never duplicated or disposed here; no lights or shadow passes.
 */
import * as THREE from 'three';
import type {Pt,Segment,Obstacle} from '../breach-core.ts';
import {coverImpactFraction} from '../breach-cover-height.ts';
import {groundMarkOccludedFromCamera} from '../breach-ground-geometry.ts';

export type OutlineActor={root:THREE.Group;omit?:THREE.Object3D;color:string;opacity:number};
export function outlineStrength(selected:boolean,obstructed:boolean,illumination:number):number{
 const dark=Number.isFinite(illumination)?Math.max(0,Math.min(1,(.40-illumination)/.32))*.25:0;
 return Math.max(selected?.48:0,obstructed?.32:0,dark);
}
/** Camera obstruction is a presentation approximation of real wall, door
 * and cover height, using the camera's actual optical direction. */
export function operatorObstructed(p:Pt,height:number,ray:Readonly<{x:number;y:number;z:number}>,
 walls:readonly Segment[],cover:readonly Obstacle[],peers:readonly Pt[],wallHeight:number):boolean{
 if(ray.y<=.001)return false;
 for(const y of [5,height*.55,height*.88]){
  if(groundMarkOccludedFromCamera(p,ray,walls,wallHeight,y))return true;
  const scale=(Math.max(wallHeight,80)-y)/ray.y;
  const end={x:p.x+ray.x*scale,y:p.y+ray.z*scale};
  for(const o of cover)if(!o.destroyed&&coverImpactFraction(p,end,y,y+ray.y*scale,o)!==null)return true;
  const dx=end.x-p.x,dy=end.y-p.y,len=dx*dx+dy*dy;
  if(len>.01)for(const peer of peers){
    const t=((peer.x-p.x)*dx+(peer.y-p.y)*dy)/len;
    if(t>.001&&t<1&&y+ray.y*scale*t<38&&
      Math.hypot(peer.x-p.x-dx*t,peer.y-p.y-dy*t)<8)return true;
  }
 }
 return false;
}
const vertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const fragment=`
uniform sampler2D mask;
uniform vec2 pixel;
varying vec2 vUv;
void main(){
 vec4 center=texture2D(mask,vUv);
 vec4 edge=vec4(0.);
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
   if(x==0&&y==0)continue;
   vec4 sampleColor=texture2D(mask,vUv+vec2(float(x),float(y))*pixel);
   bool outside=center.a<=.001;
   bool different=distance(sampleColor.rgb,center.rgb)>.055&&sampleColor.a>center.a+.05;
   if((outside||different)&&sampleColor.a>edge.a)edge=sampleColor;
 }
 if(edge.a<=.001)discard;
 gl_FragColor=edge;
 #include <colorspace_fragment>
}
`;
export class OperatorOutlinePass{
 private readonly scene=new THREE.Scene();
 private readonly composite=new THREE.Scene();
 private readonly quadGeometry=new THREE.PlaneGeometry(2,2);
 private disposed=false;
 private readonly camera=new THREE.Camera();
 private readonly target=new THREE.WebGLRenderTarget(1,1,{
  minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
  depthBuffer:true,stencilBuffer:false});
 private readonly shader=new THREE.ShaderMaterial({
  uniforms:{mask:{value:this.target.texture},pixel:{value:new THREE.Vector2(1,1)}},
  vertexShader:vertex,fragmentShader:fragment,
  transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
 private readonly proxyByMesh=new WeakMap<THREE.Mesh,THREE.Mesh>();
 private readonly materials=new Map<THREE.Group,THREE.MeshBasicMaterial>();
 private readonly size=new THREE.Vector2();
 private readonly oldClear=new THREE.Color();
 private readonly viewport=new THREE.Vector4();
 private readonly scissor=new THREE.Vector4();
 private readonly active=new Set<THREE.Group>();
 constructor(){
  const quad=new THREE.Mesh(this.quadGeometry,this.shader);
  quad.frustumCulled=false;quad.name='operator-outline-composite';
  quad.userData.fieldworkRenderCategory='operator-effects';
  quad.userData.fieldworkTransparencyRole='operator-silhouette';
  this.composite.add(quad);
 }
 /** Release only presentation-owned materials, never borrowed rig geometry. */
 clear():void{
  this.scene.clear();this.active.clear();
  for(const material of this.materials.values())material.dispose();
  this.materials.clear();
 }
 /** Permanent renderer retirement, unlike temporary no-outline frames. */
 dispose():void{
  if(this.disposed)return;
  this.disposed=true;this.clear();this.composite.clear();
  this.target.dispose();this.shader.dispose();this.quadGeometry.dispose();
 }
 render(renderer:THREE.WebGLRenderer,camera:THREE.Camera,actors:readonly OutlineActor[]){
  if(this.disposed)return;
  if(!actors.length){this.clear();return;}
  // Cap mobile bandwidth while keeping the contour thin at common DPR.
  renderer.getDrawingBufferSize(this.size);
  const factor=Math.min(1,1280/Math.max(this.size.x,this.size.y));
  const width=Math.max(1,Math.round(this.size.x*factor)),height=Math.max(1,Math.round(this.size.y*factor));
  if(this.target.width!==width||this.target.height!==height)this.target.setSize(width,height);
  (this.shader.uniforms.pixel.value as THREE.Vector2).set(1/width,1/height);
  this.scene.clear();
  const active=this.active;active.clear();
  for(const actor of actors){
   if(actor.opacity<.015||!actor.root.visible)continue;
   active.add(actor.root);
   let material=this.materials.get(actor.root);
   if(!material){
    material=new THREE.MeshBasicMaterial({color:actor.color,opacity:actor.opacity,
     transparent:true,blending:THREE.NoBlending,depthWrite:true,depthTest:true,toneMapped:false});
    this.materials.set(actor.root,material);
   }
   material.color.set(actor.color);material.opacity=actor.opacity;
   actor.root.traverseVisible(node=>{
    if(!(node instanceof THREE.Mesh)||node===actor.omit||!node.geometry||node instanceof THREE.InstancedMesh)return;
    let mesh=this.proxyByMesh.get(node);
    if(!mesh){mesh=new THREE.Mesh(node.geometry,material);mesh.matrixAutoUpdate=false;
     mesh.name='operator-silhouette-mask';mesh.userData.fieldworkRenderCategory='operator-effects';
     mesh.userData.fieldworkTransparencyRole='operator-silhouette-mask';
     this.proxyByMesh.set(node,mesh);}
    mesh.geometry=node.geometry;mesh.material=material;
    mesh.matrix.copy(node.matrixWorld);mesh.matrixWorldNeedsUpdate=true;
    this.scene.add(mesh);
   });
  }
  for(const [root,material] of this.materials)if(!active.has(root)){
   material.dispose();this.materials.delete(root);
  }
  active.clear();
  if(!this.scene.children.length)return;
  const previous=renderer.getRenderTarget(),autoClear=renderer.autoClear,alpha=renderer.getClearAlpha();
  const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
  const viewport=renderer.getViewport(this.viewport);
  const scissor=renderer.getScissor(this.scissor),scissorTest=renderer.getScissorTest();
  renderer.getClearColor(this.oldClear);
  const reset=renderer.info.autoReset,shadows=renderer.shadowMap.enabled;
  try{
   // The main scene has already reset its non-shadow submission counters.
   // Preserve them through both additional passes so performance profiling
   // still reconciles the real total, and never run an extra shadow map.
   renderer.info.autoReset=false;renderer.shadowMap.enabled=false;
   renderer.setRenderTarget(this.target);renderer.setClearColor(0,0);renderer.autoClear=true;
   renderer.render(this.scene,camera);
   renderer.setRenderTarget(previous,face,mip);renderer.autoClear=false;
   renderer.render(this.composite,this.camera);
  }finally{
   renderer.setRenderTarget(previous,face,mip);
   renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
   renderer.setClearColor(this.oldClear,alpha);renderer.autoClear=autoClear;
   renderer.info.autoReset=reset;renderer.shadowMap.enabled=shadows;
   this.scene.clear();
  }
 }
}
