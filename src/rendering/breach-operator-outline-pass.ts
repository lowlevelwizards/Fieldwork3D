/** Tactical silhouettes: one low-resolution rig mask, one edge composite.
 * The caller supplies only presentation-disclosed actors. Mask batches own
 * position/index data; source rig geometry is never changed or disposed here.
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
// WebGL2 guarantees 256 vertex uniform vectors. 48 matrices use 192,
// leaving room for the camera and Three's built-in uniforms without requiring
// multi-draw/instancing extensions on mobile GPUs.
const MASK_PARTS=48;
const maskVertex=`
attribute float part;
uniform mat4 partView[${MASK_PARTS}];
void main(){gl_Position=projectionMatrix*partView[int(part)]*vec4(position,1.);}
`;
const maskFragment=`
uniform vec3 maskColor;
uniform float maskOpacity;
void main(){
 gl_FragColor=vec4(maskColor,maskOpacity);
 #include <colorspace_fragment>
}
`;
type MaskPiece={
 node:THREE.Mesh;position:THREE.BufferAttribute|THREE.InterleavedBufferAttribute;
 index:THREE.BufferAttribute|null;positionVersion:number;indexVersion:number;
 start:number;count:number;reflected:boolean;
};
function maskPieces(actor:OutlineActor):MaskPiece[]{
 const pieces:MaskPiece[]=[];
 actor.root.traverseVisible(node=>{
  if(!(node instanceof THREE.Mesh)||node===actor.omit||
     node instanceof THREE.InstancedMesh)return;
  const geometry=node.geometry,position=geometry?.getAttribute('position');
  if(!position?.count)return;
  const index=geometry.index;
  const start=geometry.drawRange.start;
  const count=Math.min(geometry.drawRange.count,(index?.count??position.count)-start);
  if(count<3)return;
  pieces.push({node,position,index,
   positionVersion:position instanceof THREE.InterleavedBufferAttribute?
    position.data.version:position.version,indexVersion:index?.version??0,
   start,count:count-count%3,reflected:node.matrixWorld.determinant()<0});
 });
 return pieces;
}
function samePiece(a:MaskPiece,b:MaskPiece):boolean{
 return a.node===b.node&&a.position===b.position&&a.index===b.index&&
  a.positionVersion===b.positionVersion&&a.indexVersion===b.indexVersion&&
  a.start===b.start&&a.count===b.count&&a.reflected===b.reflected;
}
type MaskBatch={mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
 pieces:MaskPiece[];matrices:THREE.Matrix4[]};
function makeMaskBatch(pieces:MaskPiece[]):MaskBatch{
 const vertexCount=pieces.reduce((sum,p)=>sum+p.position.count,0);
 const indexCount=pieces.reduce((sum,p)=>sum+p.count,0);
 const positions=new Float32Array(vertexCount*3),parts=new Float32Array(vertexCount);
 const indices=vertexCount>65535?new Uint32Array(indexCount):new Uint16Array(indexCount);
 let vertex=0,element=0;
 for(let slot=0;slot<pieces.length;slot++){
  const {position,index,start,count,reflected}=pieces[slot];
  for(let i=0;i<position.count;i++){
   const n=(vertex+i)*3;
   positions[n]=position.getX(i);positions[n+1]=position.getY(i);positions[n+2]=position.getZ(i);
   parts[vertex+i]=slot;
  }
  // The original proxy renderer reverses front-face winding for reflected
  // matrices. Keep the same culling when baking into a single mask draw.
  for(let i=0;i<count;i+=3){
   const a=start+i,b=a+1,c=a+2;
   indices[element++]=vertex+(index?index.getX(a):a);
   const second=reflected?c:b,third=reflected?b:c;
   indices[element++]=vertex+(index?index.getX(second):second);
   indices[element++]=vertex+(index?index.getX(third):third);
  }
  vertex+=position.count;
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('part',new THREE.BufferAttribute(parts,1));
 geometry.setIndex(new THREE.BufferAttribute(indices,1));
 const matrices=Array.from({length:MASK_PARTS},()=>new THREE.Matrix4());
 const material=new THREE.ShaderMaterial({
  vertexShader:maskVertex,fragmentShader:maskFragment,
  uniforms:{partView:{value:matrices},maskColor:{value:new THREE.Color()},
   maskOpacity:{value:1}},
  transparent:true,blending:THREE.NoBlending,depthWrite:true,depthTest:true,toneMapped:false
 });
 const mesh=new THREE.Mesh(geometry,material);
 // Bounds are in source-part space, not presented world space. Disclosed
 // actors are already filtered, so let the rasterizer clip these few draws.
 mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
 mesh.name='operator-silhouette-mask';
 mesh.userData.fieldworkRenderCategory='operator-effects';
 mesh.userData.fieldworkTransparencyRole='operator-silhouette-mask';
 return {mesh,pieces,matrices};
}
/** Reuse the same geometry until the visible equipment or mesh data changes.
 * Per frame only the small matrix palette changes, not vertex/index buffers.
 */
export class ActorOutlineMask{
 private batches:MaskBatch[]=[];
 private pieces:MaskPiece[]=[];
 dispose():void{
  for(const batch of this.batches){
   batch.mesh.geometry.dispose();batch.mesh.material.dispose();
  }
  this.batches=[];this.pieces=[];
 }
 prepare(actor:OutlineActor,camera:THREE.Camera,scene:THREE.Scene):void{
  const pieces=maskPieces(actor);
  if(pieces.length!==this.pieces.length||
     pieces.some((piece,i)=>!samePiece(piece,this.pieces[i]))){
   this.dispose();
   this.pieces=pieces;
   for(let i=0;i<pieces.length;i+=MASK_PARTS)
    this.batches.push(makeMaskBatch(pieces.slice(i,i+MASK_PARTS)));
  }
  for(const batch of this.batches){
   for(let i=0;i<batch.pieces.length;i++)
    batch.matrices[i].multiplyMatrices(camera.matrixWorldInverse,batch.pieces[i].node.matrixWorld);
   const uniforms=batch.mesh.material.uniforms;
   uniforms.maskColor.value.set(actor.color);uniforms.maskOpacity.value=actor.opacity;
   batch.mesh.material.uniformsNeedUpdate=true;
   scene.add(batch.mesh);
  }
 }
}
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
 private readonly masks=new Map<THREE.Group,ActorOutlineMask>();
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
 /** Release only presentation-owned mask buffers and materials. */
 clear():void{
  this.scene.clear();this.active.clear();
  for(const mask of this.masks.values())mask.dispose();
  this.masks.clear();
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
  if(camera.parent===null&&camera.matrixWorldAutoUpdate)camera.updateMatrixWorld();
  const active=this.active;active.clear();
  for(const actor of actors){
   if(actor.opacity<.015||!actor.root.visible)continue;
   active.add(actor.root);
   let mask=this.masks.get(actor.root);
   if(!mask){mask=new ActorOutlineMask();this.masks.set(actor.root,mask);}
   mask.prepare(actor,camera,this.scene);
  }
  for(const [root,mask] of this.masks)if(!active.has(root)){
   mask.dispose();this.masks.delete(root);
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
