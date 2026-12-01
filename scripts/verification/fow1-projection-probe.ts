import * as THREE from 'three';
import type {WorldBounds} from '../../src/breach-site.ts';

/** Read the actual live fog material and mesh in isolation, using the
 * production renderer. Exclude edge pixels (linear sampling / triangle
 * coverage) so the witness tests stable interiors, not antialias policy.
 * This does NOT establish full-scene depth/occlusion correctness. */
export function probeFogProjection(renderer:THREE.WebGLRenderer,mesh:THREE.Mesh,canvas:HTMLCanvasElement,b:WorldBounds){
 const w=canvas.width,h=canvas.height,dx=b.maxX-b.minX,dy=b.maxY-b.minY;
 const camera=new THREE.OrthographicCamera(-dx/2,dx/2,dy/2,-dy/2,.1,3000);
 camera.position.set((b.minX+b.maxX)/2,1000,(b.minY+b.maxY)/2);
 camera.up.set(0,0,-1);
 camera.lookAt((b.minX+b.maxX)/2,0,(b.minY+b.maxY)/2);
 camera.updateMatrixWorld();
 const isolated=new THREE.Scene();
 const copy=mesh.clone();copy.visible=true;isolated.add(copy);
 const target=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true});
 const previous=renderer.getRenderTarget();
 const color=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
 const oldAutoClear=renderer.autoClear;
 const data=new Uint8Array(w*h*4);
 const source=canvas.getContext('2d')!.getImageData(0,0,w,h).data;
 try{
  renderer.autoClear=true;renderer.setClearColor(0,0);
  renderer.setRenderTarget(target);renderer.clear();renderer.render(isolated,camera);
  renderer.readRenderTargetPixels(target,0,0,w,h,data);
 }finally{
  renderer.setRenderTarget(previous);renderer.setClearColor(color,alpha);
  renderer.autoClear=oldAutoClear;target.dispose();isolated.remove(copy);
 }
 let samples=0,mismatches=0,maxDelta=0,opaque=0,clear=0;
 const at=(x:number,y:number)=>source[(y*w+x)*4+3];
 const examples:{x:number;y:number;expected:number;actual:number}[]=[];
 for(let y=2;y<h-2;y+=4)for(let x=2;x<w-2;x+=4){
  const expected=at(x,y);
  if(Math.abs(at(x-1,y)-expected)>1||Math.abs(at(x+1,y)-expected)>1||
     Math.abs(at(x,y-1)-expected)>1||Math.abs(at(x,y+1)-expected)>1)continue;
  const actual=data[((h-y-1)*w+x)*4+3],delta=Math.abs(actual-expected);
  samples++;if(expected>=250)opaque++;if(expected<=5)clear++;
  maxDelta=Math.max(maxDelta,delta);
  if(delta>4){mismatches++;if(examples.length<12)examples.push({
   x:b.minX+(x+.5)*dx/w,y:b.minY+(y+.5)*dy/h,expected,actual
  });}
 }
 return {samples,mismatches,maxDelta,opaque,clear,examples};
}
