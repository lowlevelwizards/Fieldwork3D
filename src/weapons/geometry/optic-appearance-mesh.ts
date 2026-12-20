/** Fieldwork's fictional sight art. These silhouettes share only primitive
 * construction and the resolved visual seat, not meshes or simulation data. */
import * as THREE from 'three';
import type {OpticAppearance} from './optic-appearance.ts';
import {accessoryBox,accessoryProfile,accessoryMergedBoxes,accessoryTube} from './accessory-primitives.ts';

type Point=readonly [number,number];
type Section=readonly [x:number,halfHeight:number,halfWidth:number];
const lens=new THREE.MeshStandardMaterial({color:0x668e87,roughness:.6});
const recess=new THREE.MeshStandardMaterial({color:0x192225,roughness:.85});
const roofInset=new THREE.MeshStandardMaterial({color:0xa54839,roughness:.83});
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
  // A shallow, broad saddle leaves the open window as the main feature.
  accessoryProfile(g,prefix+'reflex-base',x,y,z,
   [[-2.06,0],[1.98,0],[2.04,.27],[1.33,.59],[-.56,.59],[-2.06,.38]],3.26,metal);
  windowArt(g,'reflex-hood',x+.76,y+1.59,z,
   [[-1.40,-1.07],[1.40,-1.07],[1.80,.71],[1.58,.94],[1.07,.94],
    [.58,.82],[-.58,.82],[-1.07,.94],[-1.58,.94],[-1.80,.71]],
   [[-1.04,-.69],[1.04,-.69],[1.36,.56],[-1.36,.56]],1.11,polymer);
  return;
 }
 if(look==='holo'||look==='holo-magnifier'){
  // Both variants use the same clipped hood and longer, low nose. The
  // difference is the separate, round rear pod and the gap between houses.
  const combo=look==='holo-magnifier',hood=x+(combo?1.23:-.40);
  accessoryBox(g,prefix+'holo-base',hood+.16,y+.26,z,3.05,.52,3.46,metal);
  accessoryProfile(g,prefix+'holo-nose',hood,y,z,
   [[-.94,.47],[2.13,.47],[2.58,.68],[2.58,1.01],[2.25,1.32],
    [1.39,1.32],[1.11,1.47],[-.94,1.47]],3.36,polymer);
  accessoryBox(g,prefix+'holo-nose-face',hood+2.58,y+.88,z,.075,.31,2.71,metal,false);
  windowArt(g,'holo-hood',hood,y+2.11,z,
   [[-1.90,-1.27],[1.90,-1.27],[1.90,.79],[1.52,1.13],[-1.52,1.13],[-1.90,.79]],
   [[-1.29,-.63],[1.29,-.63],[1.29,.53],[-1.29,.53]],2.30,metal);
  accessoryBox(g,prefix+'holo-window',hood+.24,y+2.06,z,.065,1.20,2.60,lens,false);
  if(combo){
   const pod=x-1.88;
   accessoryProfile(g,prefix+'magnifier-foot',pod,y,z,
    [[-1.32,0],[1.21,0],[1.06,.59],[.60,1.17],[-.74,1.17],[-1.32,.53]],2.25,metal);
   bodyArt(g,'magnifier-pod',pod,y+2.02,z,[[-1.72,1.22,1.25],[-1.01,1.22,1.25],
    [-.53,1.00,1.03],[.96,1.00,1.03],[1.27,.85,.90]],polymer);
  }
  return;
 }
 if(look==='tube-dot'){
  // Closed round silhouette and one blunt dial, without a box above it.
  accessoryProfile(g,prefix+'tube-dot-saddle',x,y,z,
   [[-1.57,0],[1.62,0],[1.62,.46],[1.02,1.21],[-1.02,1.21],[-1.57,.46]],2.43,metal);
  bodyArt(g,'tube-dot-drum',x,y+2.05,z,[[-1.59,1.12,1.14],[-1.26,1.26,1.29],
   [1.05,1.26,1.29],[1.57,1.21,1.21]],polymer);
  const dial=accessoryTube(g,prefix+'tube-dot-side-control',x-.36,y+2.08,z+1.32,
   .63,.63,.60,metal);
  dial.rotateY(-Math.PI/2);
  return;
 }
 if(look==='compact-scope'){
  // An asymmetric wedge instead of a tube: low eyepiece, wide front mass,
  // and a single broad color break following the flat roof.
  accessoryProfile(g,prefix+'magnified-mounts',x,y,z,
   [[-2.25,0],[2.20,0],[2.20,.53],[1.40,1.16],[-1.51,1.16],[-2.25,.52]],2.94,metal);
  bodyArt(g,'magnified-prism',x,y+1.98,z,[[-3.21,.91,.94],[-2.23,.91,1.04],
   [-.50,1.46,1.29],[.92,1.52,1.51],[3.18,1.46,1.69]],polymer);
  accessoryProfile(g,prefix+'magnified-prism-roof-inset',x,y+1.98,z,
   [[-1.92,1.00],[-.47,1.45],[.93,1.50],[2.27,1.47],[2.27,1.62],
    [.91,1.66],[-.49,1.61],[-1.92,1.16]],.49,roofInset);
  return;
 }
 // Separate the eyepiece and front bell with a visible waist. The broad
 // center knob is the only small form that earns space in the side profile.
 accessoryMergedBoxes(g,prefix+'magnified-long-feet',[
  [x-1.66,y+.67,z,1.04,1.34,2.04],
  [x+1.47,y+.67,z,1.02,1.34,2.04]
 ],metal);
 bodyArt(g,'magnified-long-body',x,y+2.07,z,[[-3.82,1.10,1.15],[-2.78,1.10,1.15],
  [-1.91,.77,.81],[.89,.77,.81],[2.28,1.59,1.66],[3.82,1.59,1.66]],polymer);
 const cap=accessoryTube(g,prefix+'magnified-long-cap',x-.55,y+3.01,z,
  .73,.64,.64,metal);
 cap.rotateZ(Math.PI/2);
}
