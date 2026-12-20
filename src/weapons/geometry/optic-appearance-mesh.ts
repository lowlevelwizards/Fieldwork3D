/** Game-art silhouettes only. Use the resolved visual seat without altering
 * the fitted item, simulation profile, or family-specific weapon model. */
import * as THREE from 'three';
import type {OpticAppearance} from './optic-appearance.ts';
import {accessoryBox,accessoryFrame,accessoryTube,accessoryMergedBoxes}
 from './accessory-primitives.ts';

const lens=new THREE.MeshStandardMaterial({color:0x52767a,roughness:.45,metalness:.12});
const shade=new THREE.MeshStandardMaterial({color:0x1c2729,roughness:.72});
export function addStandardOpticArt(g:THREE.Group,look:OpticAppearance,
 x:number,y:number,z:number,metal:THREE.Material,polymer:THREE.Material):void{
 if(look==='reflex'){
  accessoryBox(g,'weapon-accessory-optic-reflex-base',x,y+.37,z,4,.74,3,metal);
  accessoryFrame(g,'weapon-accessory-optic-reflex-hood',x+.52,y+1.77,z,
   3.28,2.20,.90,.35,polymer);
  return;
 }
 if(look==='holo'||look==='holo-magnifier'){
  const combo=look==='holo-magnifier';
  const hoodX=x+(combo?.93:.15);
  const hoodLength=combo?1.65:2.76;
  const baseHeight=combo?.69:.72;
  accessoryBox(g,'weapon-accessory-optic-holo-base',x,y+baseHeight/2,z,
   combo?4:3.80,baseHeight,3.14,metal);
  accessoryFrame(g,'weapon-accessory-optic-holo-hood',hoodX,y+1.96,z,
   3.35,2.56,hoodLength,.42,polymer);
  accessoryBox(g,'weapon-accessory-optic-holo-window',hoodX+hoodLength*.32,y+1.96,z,
   .04,1.70,2.45,lens,false);
  if(combo){
   const pod=x-1.24;
   accessoryBox(g,'weapon-accessory-optic-holo-magnifier-stand',pod,y+1.02,z,1.07,.76,1.42,shade);
   accessoryTube(g,'weapon-accessory-optic-holo-magnifier',pod,y+1.96,z,1.45,1.02,1.02,polymer);
   accessoryTube(g,'weapon-accessory-optic-holo-magnifier-lens',pod-.742,y+1.96,z,.06,.74,.74,lens,8,false);
  }
  return;
 }
 if(look==='tube-dot'){
  accessoryBox(g,'weapon-accessory-optic-tube-dot-base',x,y+.49,z,2.65,.98,2.15,metal);
  accessoryTube(g,'weapon-accessory-optic-tube-dot-body',x,y+1.82,z,3.64,1.03,1.03,polymer);
  accessoryTube(g,'weapon-accessory-optic-tube-dot-bezel',x+1.54,y+1.82,z,.58,1.14,1.14,metal);
  accessoryTube(g,'weapon-accessory-optic-tube-dot-lens',x+1.847,y+1.82,z,.065,.82,.82,lens,8,false);
  accessoryBox(g,'weapon-accessory-optic-tube-dot-cap',x-.70,y+2.84,z+.23,.76,.42,.86,metal,false);
  return;
 }
 // The short body and the long silhouette share the existing mount envelope.
 const long=look==='long-scope',axis=y+2.16;
 const prefix='weapon-accessory-optic-magnified-';
 accessoryMergedBoxes(g,prefix+'mounts',[
  [x-1.65,y+.74,z,.97,1.48,1.72],
  [x+1.45,y+.74,z,.97,1.48,1.72]
 ],metal);
 accessoryTube(g,prefix+'body',x,axis,z,long?6.40:4.23,long?.87:1.04,long?.90:1.04,polymer);
 accessoryTube(g,prefix+'objective',x+(long?2.67:1.99),axis,z,
  long?2.02:1.35,long?.91:1.03,long?1.75:1.40,metal);
 accessoryTube(g,prefix+'ocular',x-(long?3.03:2.06),axis,z,
  long?1.25:1.10,long?1.29:1.23,long?1.06:1.08,metal);
 accessoryBox(g,prefix+'turret',x-.39,axis+.97,z,.94,.66,long?1.35:1.03,metal,false);
}
