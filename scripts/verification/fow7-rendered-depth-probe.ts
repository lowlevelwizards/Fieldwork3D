import * as THREE from 'three';
import type {WorldBounds} from '../../src/breach-site.ts';

/** FOW7: test depth in the actual generated scene, not an isolated fog
 * quad. Place diagnostic ground and foreground witnesses along the same
 * camera rays through stable opaque fog pixels. Only use witnesses visible
 * with the fog temporarily disabled (architecture can legitimately occlude
 * the ground). No scene knowledge or production material is modified. */
export function probeRenderedFogDepth(renderer:THREE.WebGLRenderer,
 scene:THREE.Scene,camera:THREE.Camera,fog:THREE.Mesh,
 canvas:HTMLCanvasElement,b:WorldBounds,width:number,height:number){
 const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;
 const ctx=copy.getContext('2d',{willReadFrequently:true})!;
 ctx.drawImage(canvas,0,0);
 const alpha=ctx.getImageData(0,0,copy.width,copy.height).data;
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
 const p=new THREE.Vector3(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-1.05);
 const stableOpaque=(x:number,z:number)=>{
  const px=Math.floor((x-b.minX)*copy.width/(b.maxX-b.minX));
  const py=Math.floor((z-b.minY)*copy.height/(b.maxY-b.minY));
  if(px<3||py<3||px>=copy.width-3||py>=copy.height-3)return false;
  for(const dx of [-2,0,2])for(const dy of [-2,0,2])
   if(alpha[((py+dy)*copy.width+px+dx)*4+3]!==255)return false;
  return true;
 };
 const target=new THREE.WebGLRenderTarget(width,height,{depthBuffer:true});
 const material=new THREE.MeshBasicMaterial({color:0xff00ff,side:THREE.DoubleSide,toneMapped:false});
 const geo=new THREE.PlaneGeometry(6,6);
 const group=new THREE.Group();
 const candidates:{x:number;y:number;low:THREE.Vector3;high:THREE.Vector3;mesh:THREE.Mesh}[]=[];
 camera.updateMatrixWorld(true);
 // Pixel centers, not integer world points. Sampling both sides of the
 // same camera ray proves ordinary depth testing is preserved.
 for(let y=16;y<height-16;y+=24)for(let x=16;x<width-16;x+=24){
  if(candidates.length>=120)break;
  ndc.set((x+.5)/width*2-1,1-(y+.5)/height*2);
  ray.setFromCamera(ndc,camera);
  if(!ray.ray.intersectPlane(ground,p)||!stableOpaque(p.x,p.z))continue;
  const low=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.5),new THREE.Vector3());
  const high=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-80),new THREE.Vector3());
  if(!low||!high)continue;
  const mesh=new THREE.Mesh(geo,material);mesh.rotation.x=-Math.PI/2;
  mesh.position.copy(low);mesh.castShadow=false;mesh.receiveShadow=false;
  group.add(mesh);candidates.push({x,y,low,high,mesh});
 }
 const previous=renderer.getRenderTarget(),oldAuto=renderer.autoClear,oldVisible=fog.visible;
 const oldShadowAuto=renderer.shadowMap.autoUpdate,oldShadowNeeds=renderer.shadowMap.needsUpdate;
 const render=(visible:boolean)=>{
  fog.visible=visible;renderer.autoClear=true;
  renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
  const data=new Uint8Array(width*height*4);
  renderer.readRenderTargetPixels(target,0,0,width,height,data);
  return data;
 };
 const sample=(a:Uint8Array,x:number,y:number)=>a.subarray(((height-y-1)*width+x)*4,((height-y-1)*width+x)*4+3);
 const magenta=(a:Uint8Array)=>a[0]>240&&a[1]<15&&a[2]>240;
 let changedPixels=0,lowChecked=0,lowLeaks=0,highChecked=0,highOccluded=0;
 try{
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
  // The real scene before witnesses: require actual color contribution,
  // not merely a valid standalone texture or a successful draw call.
  const clear=render(false),concealed=render(true);
  for(let i=0;i<clear.length;i+=4)
   if(Math.max(Math.abs(clear[i]-concealed[i]),Math.abs(clear[i+1]-concealed[i+1]),Math.abs(clear[i+2]-concealed[i+2]))>8)changedPixels++;
  scene.add(group);
  const lowOff=render(false),lowOn=render(true);
  for(const c of candidates){
   if(!magenta(sample(lowOff,c.x,c.y)))continue;
   lowChecked++;if(magenta(sample(lowOn,c.x,c.y)))lowLeaks++;
  }
  for(const c of candidates)c.mesh.position.copy(c.high);
  const highOff=render(false),highOn=render(true);
  for(const c of candidates){
   if(!magenta(sample(highOff,c.x,c.y)))continue;
   highChecked++;if(!magenta(sample(highOn,c.x,c.y)))highOccluded++;
  }
 }finally{
  scene.remove(group);geo.dispose();material.dispose();
  fog.visible=oldVisible;renderer.setRenderTarget(previous);renderer.autoClear=oldAuto;
  renderer.shadowMap.autoUpdate=oldShadowAuto;renderer.shadowMap.needsUpdate=oldShadowNeeds;
  target.dispose();
 }
 return {candidates:candidates.length,changedPixels,lowChecked,lowLeaks,highChecked,highOccluded};
}
