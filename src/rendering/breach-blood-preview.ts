/** V4 preview only: one mixed ground-mark draw and one bounded droplet draw.
 * Existing visibility owner decides which marks/particles are submitted.
 * Resources live with the existing persistent tactical effect root.
 */
import * as THREE from 'three';
import {enableLocalIlluminationMaterial} from './breach-local-illumination.ts';
import {EffectSlotCache} from './breach-effect-slot-cache.ts';
import {STAIN_CELL,STAIN_VARIANTS,STAIN_STYLE_COUNT,stainAlphaPixels,stainVariant,damageVariant} from './breach-stain-atlas.ts';

export function makeStainMarkBatch(capacity:number){
 const texture=new THREE.DataTexture(stainAlphaPixels(),STAIN_CELL*STAIN_STYLE_COUNT,STAIN_CELL,THREE.RGBAFormat);
 texture.minFilter=texture.magFilter=THREE.LinearFilter;
 texture.generateMipmaps=false;texture.needsUpdate=true;
 const geometry=new THREE.CircleGeometry(1,9);
 const style=new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
 style.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('stainStyle',style);
 const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,
  opacity:.93,depthTest:true,depthWrite:false,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.uniforms.fieldworkStainAtlas={value:texture};
  shader.vertexShader='attribute float stainStyle;\nvarying float vStainStyle;\nvarying vec2 vStainUV;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvStainStyle=stainStyle;vStainUV=uv;');
  shader.fragmentShader='uniform sampler2D fieldworkStainAtlas;\nvarying float vStainStyle;\nvarying vec2 vStainUV;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nif(vStainStyle>=0.0){vec2 at=vec2((vStainStyle+vStainUV.x)/'+STAIN_STYLE_COUNT.toFixed(1)+',vStainUV.y);vec4 mask=texture2D(fieldworkStainAtlas,at);diffuseColor.a*=mask.a*(vStainStyle<8.0?(vStainStyle<4.0?.76:.83):1.0);diffuseColor.rgb*=mask.rgb;}');
 };
 material.customProgramCacheKey=()=> 'fieldwork-v15-muted-blood-atlas';
 enableLocalIlluminationMaterial(material,true);
 const mesh=new THREE.InstancedMesh(geometry,material,capacity);
 mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;
 mesh.userData.fieldworkDrawFamily='mixed-impact-stain';
 const styleFor=(surface:string|undefined,x:number,y:number,kind?:'splat'|'drop'|'pool',art?:'shotgun')=>surface==='blood'?stainVariant(x,y)+(kind==='pool'||kind==='drop'?STAIN_VARIANTS:0):damageVariant(surface,x,y,art);
 return {mesh,texture,style,styleFor,
  setStyle(index:number,surface:string|undefined,x:number,y:number){
   style.setX(index,styleFor(surface,x,y));
  },
  finish(){style.needsUpdate=true;},
  dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();texture.dispose();}
 };
}

export const BLOOD_DROPLET_CAPACITY=80;
export function makeBloodDropletBatch(tracer:THREE.BufferGeometry,capacity=BLOOD_DROPLET_CAPACITY,drawFamily?:string){
 const geometry=tracer.clone();
 const opacity=new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
 opacity.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('dropletOpacity',opacity);
 const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthTest:true,depthWrite:false});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float dropletOpacity;\nvarying float vDropletOpacity;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvDropletOpacity=dropletOpacity;');
  shader.fragmentShader='varying float vDropletOpacity;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\ndiffuseColor.a*=vDropletOpacity;');
 };
 material.customProgramCacheKey=()=> 'fieldwork-v4-droplets';
 // Tracer artwork is deliberately luminous; physical chips and droplets are not.
 if(drawFamily!=='shot-tracer-batch')enableLocalIlluminationMaterial(material,true);
 const mesh=new THREE.InstancedMesh(geometry,material,capacity);
 mesh.count=0;mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 mesh.userData.fieldworkDrawFamily=drawFamily??(capacity===BLOOD_DROPLET_CAPACITY?'blood-droplet-batch':'material-impact-batch');
 const temp=new THREE.Object3D(),tint=new THREE.Color();
 let count=0,matrixDirty=false,opacityDirty=false,colorDirty=false;
 // Compare transform, opacity and tint independently. A fading tracer has a
 // fixed transform and tint; moving particles often retain their tint.
 const poses=new EffectSlotCache(capacity,9),alphas=new EffectSlotCache(capacity,1),colors=new EffectSlotCache(capacity,1);
 const pose=[0,0,0,0,0,0,0,0,0],alphaPayload=[0],colorPayload=[0];
 // Allocate the per-instance color buffer once, before first compilation.
 mesh.setColorAt(0,tint.setHex(0xa65a4e));
 mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
 function write(x:number,y:number,z:number,pitch:number,yaw:number,roll:number,width:number,length:number,alpha:number,color:number,depth=width){
  if(count>=capacity||alpha<=0)return false;
  pose[0]=x;pose[1]=y;pose[2]=z;pose[3]=pitch;pose[4]=yaw;pose[5]=roll;
  pose[6]=width;pose[7]=length;pose[8]=depth;alphaPayload[0]=alpha;colorPayload[0]=color;
  if(poses.changed(count,pose)){
   temp.position.set(x,y,z);temp.rotation.set(pitch,yaw,roll);
   temp.scale.set(width,length,depth);temp.updateMatrix();
   mesh.setMatrixAt(count,temp.matrix);matrixDirty=true;
  }
  if(colors.changed(count,colorPayload)){mesh.setColorAt(count,tint.setHex(color));colorDirty=true;}
  if(alphas.changed(count,alphaPayload)){opacity.setX(count,alpha);opacityDirty=true;}
  count++;return true;
 }
 return {mesh,opacity,addPose:write,
  begin(){count=0;matrixDirty=opacityDirty=colorDirty=false;},
  add(x:number,y:number,z:number,theta:number,i:number,progress:number,alpha:number){
   return write(x,y,z,i*.73,theta,Math.PI*.5+progress*1.8,.9,1.9,alpha,0xa65a4e);
  },
  addMaterial(p:{x:number;y:number;z:number;pitch:number;yaw:number;roll:number;width:number;length:number;opacity:number;color:number;depth?:number}){
   return write(p.x,p.y,p.z,p.pitch,p.yaw,p.roll,p.width,p.length,p.opacity,p.color,p.depth);
  },
  finish(){mesh.count=count;if(matrixDirty)mesh.instanceMatrix.needsUpdate=true;if(opacityDirty)opacity.needsUpdate=true;if(colorDirty)mesh.instanceColor!.needsUpdate=true;},
  reset(){count=0;mesh.count=0;matrixDirty=opacityDirty=colorDirty=false;poses.reset();alphas.reset();colors.reset();},
  dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();}
 };
}
