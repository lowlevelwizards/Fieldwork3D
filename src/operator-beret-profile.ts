/** One piece of felt pulled over the right side in canonical head space.
 * The fitted band clears the square 8×8 skull, including its corners.
 * Above it, the broad fold drops into the same continuous shell.
 */
import * as THREE from 'three';
import {PIXEL_WORLD_SIZE} from './rendering/pixel-recipes.ts';

type Point=readonly [number,number,number];
// Square on purpose: the hat echoes the game's blocky head rather than
// rounding every corner into another lit facet.
const band:readonly Point[]=[
 [-4.22,5.48,-4.23],[4.22,5.48,-4.23],
 [4.22,5.48,4.23],[-4.22,5.48,4.23]
];
const hem=band.map(([x,y,z]):Point=>[x,y+.57,z]);
// A single fabric slab over a tucked underside. The straight right edge
// falls toward the ear; the left edge stays proud above the band.
const fold:readonly Point[]=[
 [-4.50,7.07,-4.54],[6.68,6.64,-4.54],
 [6.68,6.64,4.54],[-4.50,7.07,4.54]
];
const roof=fold.map(([x,,z]):Point=>[x,9.61-.15*x,z]);
const turnedUnder=band.map(([x,y,z]):Point=>[x*.86,y+.12,z*.86]);

export const BERET_PROFILE_METRICS={
 frontExtent:Math.min(...fold.map(p=>p[2])),
 rearExtent:Math.max(...fold.map(p=>p[2])),
 top:Math.max(...roof.map(p=>p[1])),
 earEdge:band[1][1],foreheadEdge:band[0][1],billLength:0
};

export function createBeretProfileGeometry():THREE.BufferGeometry{
 const positions:number[]=[],normals:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[];
 const face=(points:readonly Point[],region:0|1|3,tone:number)=>{
  const normal=new THREE.Vector3();
  const origin=new THREE.Vector3(...points[0]);
  // One authored normal across a panel, even if its two halves aren't coplanar.
  for(let i=1;i<points.length-1;i++){
   normal.add(new THREE.Vector3(...points[i]).sub(origin)
    .cross(new THREE.Vector3(...points[i+1]).sub(origin)));
  }
  normal.normalize();
  const axis=[Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z)];
  const dominant=axis.indexOf(Math.max(...axis));
  const start=positions.length/3;
  for(const p of points){
   positions.push(...p);normals.push(normal.x,normal.y,normal.z);
   colors.push(tone,tone,tone);
   const u=dominant===0?p[2]:p[0],v=dominant===1?p[2]:p[1];
   uv.push(((region%2)*32+16+u/PIXEL_WORLD_SIZE)/64,
    (Math.floor(region/2)*32+16+v/PIXEL_WORLD_SIZE)/64);
  }
  for(let i=1;i<points.length-1;i++)indices.push(start,start+i,start+i+1);
 };
 for(let i=0;i<band.length;i++){
  const j=(i+1)%band.length;
  face([band[j],band[i],hem[i],hem[j]],1,.81);
  face([hem[j],hem[i],fold[i],fold[j]],0,.93);
  face([fold[j],fold[i],roof[i],roof[j]],0,1);
  face([band[i],band[j],turnedUnder[j],turnedUnder[i]],1,.82);
 }
 face([...roof].reverse(),3,1);
 face(turnedUnder,1,.82); // Cap is hidden inside the skull, clear of the face.
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 geometry.userData.materialRegions=true;
 return geometry;
}
