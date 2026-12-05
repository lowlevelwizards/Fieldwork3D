import * as THREE from 'three';
import type {ShieldModel} from './equipment-shields.ts';
/** Standalone visual asset, +X forward and +Y up. All dimensions are
 * miniature art units and do not define the simulation protection surface. */
export const SHIELD_VISUAL_SIZE=Object.freeze({
 compact:{width:12,height:19,depth:1.5},
 heavy:{width:15,height:26,depth:1.9}
} as const);
export function createOperatorShield(model:ShieldModel,body:THREE.Material,
 trim:THREE.Material,window:THREE.Material):THREE.Group{
 const root=new THREE.Group();
 root.name='fieldwork-shield-'+model;
 const {width,height,depth}=SHIELD_VISUAL_SIZE[model];
 const part=(name:string,size:[number,number,number],position:[number,number,number],material:THREE.Material)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  mesh.name=name;mesh.position.set(...position);root.add(mesh);return mesh;
 };
 // Broad slab with deliberately large stepped shoulders; no micro-bevels.
 part('main-panel',[depth,height-2,width],[0,-1,0],body);
 part('upper-panel',[depth,2,width-2],[0,height/2-1,0],body);
 part('lower-rim',[depth+.2,1,width],[0,-height/2+.5,0],trim);
 part('viewport-frame',[depth+.45,3.1,7],[0,height/2-4,0],trim);
 part('viewport',[.3,1.8,5.5],[depth/2+.27,height/2-4,0],window);
 part('rear-pad',[.7,5.2,5],[-depth/2-.35,1,0],trim);
 part('rear-grip-post-a',[1.8,1,1],[-depth/2-.9,1,2],trim);
 part('rear-grip-post-b',[1.8,1,1],[-depth/2-.9,1,-2],trim);
 part('rear-grip',[1,1,5],[-depth/2-1.8,1,0],trim);
 // Bold, abstract condition marks, toggled by the presentation owner.
 for(let i=0;i<3;i++){
  const mark=part('condition-mark-'+i,[.22,.65,2.3],[depth/2+.15,-height/2+3+i*1.5,-width/2+2],trim);
  mark.rotation.x=(i%2===0?.20:-.18);mark.visible=false;
 }
 root.userData.supportGrip=[-depth/2-1.8,1,0];
 return root;
}
