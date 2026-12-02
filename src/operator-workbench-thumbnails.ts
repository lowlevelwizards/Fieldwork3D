import * as THREE from 'three';
import {createOperatorRig,poseOperator,type OperatorRig} from './breach-operator-rig.ts';
import {specForPreset} from './operator-pose-library.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import {initialEquipmentLoadout} from './equipment-loadouts.ts';
import {frameStudioArmoryObject,visibleArmoryBounds,studioCatalogLightPositions} from './equipment-thumbnail-camera.ts';
import {copyLinearRgbaToSrgbFlipped} from './equipment-thumbnail-color.ts';
import {detachedCatalogModel} from './studio/catalog-preview-model.ts';

/** One detached rig, one reused render target, no extra WebGL context.
 * The caller schedules only visible cards and retires stale DOM jobs. */
export function createWorkbenchThumbnails(renderer:THREE.WebGLRenderer){
 const width=160,height=90;
 const cache=new Map<string,string>();
 let rig:OperatorRig|null=null,target:THREE.WebGLRenderTarget|null=null;
 const pixels=new Uint8Array(width*height*4);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const context=canvas.getContext('2d');
 let busy=false;
 async function capture(id:string,base:OperatorPose):Promise<string|null>{
  const hit=cache.get(id);if(hit)return hit;
  if(busy||!context)return null;
  busy=true;
  try{
   const spec=specForPreset(id);
   rig??=createOperatorRig('workbench-catalog','blue');
   poseOperator(rig,{...base,weapon:spec.weapon,weaponConfiguration:spec.configuration,equipment:initialEquipmentLoadout(spec.weapon),handlingOverride:'ready',aiming:false,aimBlend:0},0);
   const model=detachedCatalogModel(rig.weapon);if(!model)return null;
   const bounds=visibleArmoryBounds(model);if(bounds.isEmpty())return null;
   const shot=frameStudioArmoryObject(bounds,'weapon');
   const camera=new THREE.OrthographicCamera(-shot.halfWidth,shot.halfWidth,shot.halfHeight,-shot.halfHeight,.1,1200);
   camera.position.copy(shot.position);camera.lookAt(shot.center);
   const scene=new THREE.Scene();scene.background=new THREE.Color(0x263830);scene.add(model,new THREE.HemisphereLight(0xffffff,0x798a7f,1.65));
   const positions=studioCatalogLightPositions(shot.center,camera.position),key=new THREE.DirectionalLight(0xfff2d6,2.3),fill=new THREE.DirectionalLight(0xaec5c2,.65);
   key.position.copy(positions.key);fill.position.copy(positions.fill);key.target.position.copy(shot.center);fill.target.position.copy(shot.center);scene.add(key,key.target,fill,fill.target);
   target??=new THREE.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false});
   const previous=renderer.getRenderTarget();
   let pending:Promise<unknown>|undefined;
   try{renderer.setRenderTarget(target);renderer.render(scene,camera);
    if(typeof renderer.readRenderTargetPixelsAsync==='function')pending=renderer.readRenderTargetPixelsAsync(target,0,0,width,height,pixels);
    else renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
   }finally{renderer.setRenderTarget(previous);}
   if(pending)await pending;
   const image=context.createImageData(width,height);image.data.set(copyLinearRgbaToSrgbFlipped(pixels,width,height));context.putImageData(image,0,0);
   const url=canvas.toDataURL('image/png');cache.set(id,url);return url;
  }catch{return null;}finally{busy=false;}
 }
 return {capture,read:(id:string)=>cache.get(id)};
}
