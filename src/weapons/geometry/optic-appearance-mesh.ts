/** Fieldwork's fictional sight art. These silhouettes share only primitive
 * construction and the resolved visual seat, not meshes or simulation data. */
import * as THREE from 'three';
import type {OpticAppearance} from './optic-appearance.ts';
import {accessoryBox,accessoryProfile,accessoryMergedBoxes} from './accessory-primitives.ts';

type Point=readonly [number,number];
type Section=readonly [x:number,halfHeight:number,halfWidth:number];
const lens=new THREE.MeshStandardMaterial({color:0x668e87,roughness:.6});
const recess=new THREE.MeshStandardMaterial({color:0x192225,roughness:.85});
const prefix='weapon-accessory-optic-';
const bodyFinishes=new WeakMap<THREE.Material,THREE.Material[]>();

function windowArt(g:THREE.Group,name:string,x:number,y:number,z:number,
 outer:readonly Point[],inner:readonly Point[],depth:number,material:THREE.Material){
 const trace=(path:THREE.Path,points:readonly Point[])=>{
  path.moveTo(points[0][0],points[0][1]);
  for(const [u,v] of points.slice(1))path.lineTo(u,v);
  path.closePath();
 };
 const shape=new THREE.Shape(),hole=new THREE.Path();
 trace(shape,outer);trace(hole,inner);shape.holes.push(hole);
 const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1});
 geo.translate(0,0,-depth/2);
 geo.rotateY(Math.PI/2);
 const mesh=new THREE.Mesh(geo,material);
 mesh.name=prefix+name;mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;
 g.add(mesh);
}

const octagon:readonly Point[]=[[-.58,1],[.58,1],[1,.58],[1,-.58],
 [.58,-1],[-.58,-1],[-1,-.58],[-1,.58]];
// One flat-panel body with a design-specific axial profile. End sections
// step inward and back for inset color, not extra rings pasted onto the shell.
function bodyArt(g:THREE.Group,name:string,x:number,y:number,z:number,
 profile:readonly Section[],shell:THREE.Material){
 const endSize=.66;
 const [back,bh,bw]=profile[0], [front,fh,fw]=profile[profile.length-1];
 const rings:readonly Section[]=[
  [back+.11,bh*endSize,bw*endSize],[back,bh*endSize,bw*endSize],
  ...profile,[front,fh*endSize,fw*endSize],[front-.11,fh*endSize,fw*endSize]
 ];
 const positions:number[]=[];
 const p=(r:Section,i:number)=>{
  const [u,v]=octagon[i%8];return [r[0],v*r[1],u*r[2]];
 };
 const emit=(...vertices:number[][])=>{for(const v of vertices)positions.push(...v)};
 // Explicit face normals from non-indexed geometry keep planar faces flat.
 for(let j=0;j<rings.length-1;j++){
  for(let i=0;i<8;i++){
   const a=p(rings[j],i),b=p(rings[j],i+1),c=p(rings[j+1],i),d=p(rings[j+1],i+1);
   emit(a,b,c,b,d,c);
  }
 }
 const capStart=positions.length/3;
 for(let i=0;i<8;i++){
  emit([rings[0][0],0,0],p(rings[0],i+1),p(rings[0],i));
  emit([rings.at(-1)![0],0,0],p(rings.at(-1)!,i),p(rings.at(-1)!,i+1));
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
 geo.addGroup(0,48,1);geo.addGroup(48,capStart-96,0);
 geo.addGroup(capStart-48,48,1);geo.addGroup(capStart,48,2);
 let finishes=bodyFinishes.get(shell);
 if(!finishes){finishes=[shell,recess,lens];bodyFinishes.set(shell,finishes);}
 const mesh=new THREE.Mesh(geo,finishes);
 mesh.name=prefix+name;mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;
 g.add(mesh);
}

export function addStandardOpticArt(g:THREE.Group,look:OpticAppearance,
 x:number,y:number,z:number,metal:THREE.Material,polymer:THREE.Material):void{
 if(look==='reflex'){
  // A low wedge with a wide, upward-flared windshield, not a square ring.
  accessoryProfile(g,prefix+'reflex-base',x,y,z,
   [[-2.18,0],[1.95,0],[2.15,.34],[1.42,.82],[-.60,.82],[-2.18,.40]],3.22,metal);
  windowArt(g,'reflex-hood',x+.81,y+1.76,z,
   [[-1.59,-1.03],[1.59,-1.03],[2.01,.68],[1.63,1.11],[-1.63,1.11],[-2.01,.68]],
   [[-1.13,-.54],[1.13,-.54],[1.43,.53],[1.24,.67],[-1.24,.67],[-1.43,.53]],1.48,polymer);
  return;
 }
 if(look==='holo'||look==='holo-magnifier'){
  // An upright armored mailbox. Give the combo two separate feet and a
  // visible break between the rectangular hood and round rear pod.
  const combo=look==='holo-magnifier', hood=x+(combo?1.22:.12);
  accessoryBox(g,prefix+'holo-base',hood,y+.345,z,combo?2.98:4.18,.69,3.46,metal);
  windowArt(g,'holo-hood',hood,y+1.88,z,
   [[-1.86,-1.26],[1.86,-1.26],[1.86,1.26],[-1.86,1.26]],
   [[-1.21,-.63],[1.21,-.63],[1.21,.57],[-1.21,.57]],combo?2.36:3.24,polymer);
  accessoryBox(g,prefix+'holo-window',hood+.37,y+1.86,z,.065,1.22,2.43,lens,false);
  if(combo){
   const pod=x-1.73;
   accessoryProfile(g,prefix+'magnifier-foot',pod,y,z,
    [[-1.23,0],[1.18,0],[1.09,.51],[.59,1.13],[-.76,1.13],[-1.23,.50]],2.42,metal);
   bodyArt(g,'magnifier-pod',pod,y+1.92,z,[[-1.09,1.07,1.19],[-.84,1.22,1.32],
    [.63,1.22,1.32],[1.18,.97,1.09]],polymer);
  }
  return;
 }
 if(look==='tube-dot'){
  // Squat drum over a broad saddle, with one large side control.
  accessoryProfile(g,prefix+'tube-dot-saddle',x,y,z,
   [[-1.68,0],[1.69,0],[1.69,.50],[1.14,1.20],[-1.06,1.20],[-1.68,.51]],2.89,metal);
  bodyArt(g,'tube-dot-drum',x,y+1.99,z,[[-1.85,1.02,1.19],[-1.44,1.36,1.47],
   [1.24,1.36,1.47],[1.87,1.21,1.35]],polymer);
  accessoryBox(g,prefix+'tube-dot-side-control',x-.16,y+2.02,z+1.47,1.36,1.08,.54,metal);
  return;
 }
 if(look==='compact-scope'){
  // Broad prism and forward visor, deliberately unlike the drum or long scope.
  accessoryProfile(g,prefix+'magnified-mounts',x,y,z,
   [[-2.03,0],[1.96,0],[1.96,.54],[.83,1.28],[-1.29,1.28],[-2.03,.54]],3.07,metal);
  bodyArt(g,'magnified-prism',x,y+1.99,z,[[-2.25,1.06,1.31],[-1.83,1.29,1.51],
   [.39,1.29,1.51],[1.38,1.48,1.65],[2.54,1.48,1.65]],polymer);
  accessoryProfile(g,prefix+'magnified-prism-spine',x,y+2.87,z,
   [[-.94,0],[1.85,0],[2.54,.45],[2.54,.72],[.17,.72],[-.94,.25]],2.67,metal);
  return;
 }
 // One deliberate waist between a blunt eyepiece and oversized front bell.
 // It reads as the long scope without a spindly tube or fiddly hardware.
 accessoryMergedBoxes(g,prefix+'magnified-long-feet',[
  [x-1.76,y+.64,z,1.18,1.28,2.22],
  [x+1.35,y+.64,z,1.16,1.28,2.22]
 ],metal);
 bodyArt(g,'magnified-long-body',x,y+2.14,z,[[-3.71,1.20,1.30],[-2.60,1.20,1.30],
  [-1.87,.94,.99],[1.10,.94,.99],[2.13,1.62,1.69],[3.74,1.62,1.69]],polymer);
 accessoryBox(g,prefix+'magnified-long-cap',x-.40,y+3.10,z,1.22,.75,1.34,metal);
}
