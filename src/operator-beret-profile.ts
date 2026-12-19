/** One piece of felt pulled over the right side in canonical head space.
 * The fitted band clears the square 8×8 skull, including its corners.
 * Above it, the broad fold drops into the same continuous shell.
 */
import * as THREE from 'three';
import {PIXEL_WORLD_SIZE} from './rendering/pixel-recipes.ts';

type Point=readonly [number,number,number];
const band:readonly Point[]=[
 [-3.91,5.53,-4.28],[3.89,5.53,-4.28],[4.29,5.42,-3.91],
 [4.29,5.42,3.91],[3.91,5.52,4.27],[-3.91,5.52,4.27],
 [-4.27,5.55,3.91],[-4.27,5.55,-3.91]
];
const hem=band.map(([x,y,z]):Point=>[x,y+.57,z]);
const fold:readonly Point[]=[
 [-3.83,7.47,-4.63],[3.96,7.33,-4.70],[6.29,6.48,-3.13],
 [6.43,6.42,2.70],[4.31,7.09,4.64],[-3.73,7.36,4.62],
 [-4.63,7.35,3.57],[-4.69,7.46,-3.44]
];
// The end of the drape spans a broad plane instead of tapering to a tip.
const topFootprint:readonly (readonly [number,number])[]=[
 [-2.80,-3.67],[3.06,-3.75],[5.52,-2.68],[5.68,2.24],
 [3.42,3.63],[-2.73,3.64],[-3.98,2.42],[-4.06,-2.36]
];
// One shallow tilted roof: no radial shading or raised disc on top.
const roof=topFootprint.map(([x,z]):Point=>[x,8.47-.158*x-.030*z,z]);
const turnedUnder=band.map(([x,y,z]):Point=>[x*.86,y+.12,z*.86]);

export const BERET_PROFILE_METRICS={
 frontExtent:Math.min(...fold.map(p=>p[2])),
 rearExtent:Math.max(...fold.map(p=>p[2])),
 top:Math.max(...roof.map(p=>p[1])),
 earEdge:band[2][1],foreheadEdge:band[0][1],billLength:0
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
  face([hem[j],hem[i],fold[i],fold[j]],0,i===2?.88:.96);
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
