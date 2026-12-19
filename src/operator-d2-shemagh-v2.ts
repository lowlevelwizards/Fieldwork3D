/** Three deliberately different silhouettes, with no voxel tiers. Canonical
 * -Z forward; dimensions follow the existing square head and neck. */
import * as THREE from 'three';

export type D2ShemaghMode='draped'|'face-wrap'|'head-wrap';
type Point=readonly [number,number,number];
type Ring=readonly [Point,Point,Point,Point];
const rim=(left:number,right:number,front:number,back:number,
 frontLeft:number,frontRight=frontLeft,rearLeft=frontLeft,rearRight=frontRight):Ring=>
 [[left,frontLeft,front],[right,frontRight,front],
  [right,rearRight,back],[left,rearLeft,back]];

export function createD2ShemaghMode(mode:D2ShemaghMode,material:THREE.Material):THREE.Group{
 const root=new THREE.Group();root.name='d2-wrap-'+mode;
 root.userData.d2WrapMode=mode;
 const positions:number[]=[];
 const corners:THREE.Vector3[]=[];
 let surface=new Map<Point,THREE.Vector3>();
 const panel=(...p:Point[])=>{
  // Treat each authored fold as a panel, not as separate shading triangles.
  // A corner shared by panels receives one averaged normal. Ending a surface
  // at a turned hem or overlapping tail keeps the cloth edge deliberate.
  const n=new THREE.Vector3();
  for(let i=0;i<p.length;i++){
   const [ax,ay,az]=p[i], [bx,by,bz]=p[(i+1)%p.length];
   n.x+=(ay-by)*(az+bz); n.y+=(az-bz)*(ax+bx); n.z+=(ax-bx)*(ay+by);
  }
  n.normalize();
  const normals=p.map(point=>{
   let sum=surface.get(point);
   if(!sum){sum=new THREE.Vector3();surface.set(point,sum);}
   return sum.add(n);
  });
  for(let i=1;i+1<p.length;i++){
   positions.push(...p[0],...p[i],...p[i+1]);
   corners.push(normals[0],normals[i],normals[i+1]);
  }
 };
 const bridge=(lower:Ring,upper:Ring,start=0)=>{
  for(let i=start;i<4;i++){
   const j=(i+1)%4;
   panel(lower[j],lower[i],upper[i],upper[j]);
  }
 };
 if(mode==='draped'){
  // A rolled collar and one large, asymmetric folded sheet over the chest.
  const lip=rim(-3.7,3.9,-3.9,3.55,-1.17,-1.30);
  const inside=rim(-1.6,1.6,-1.65,1.65,-1.36);
  const shoulder=rim(-4.5,4.65,-6.34,3.85,-2.72,-3.02,-3.91,-3.91);
  bridge(shoulder,lip,1);bridge(lip,inside);
  for(let i=1;i<4;i++){
   const j=(i+1)%4;
   const tuck=(p:Point):Point=>[p[0]*.78,p[1]-.76,p[2]*.83];
   panel(shoulder[i],shoulder[j],tuck(shoulder[j]),tuck(shoulder[i]));
  }
  const left=shoulder[0],right=shoulder[1];
  const ridge:Point=[.65,-2.89,-6.43];
  panel(left,lip[0],lip[1],ridge);
  panel(ridge,lip[1],right);
  const dropLeft:Point=[-2.44,-5.88,-8.58];
  const dropRight:Point=[3.61,-5.47,-8.58];
  const crease:Point=[.82,-5.87,-8.93];
  const endLeft:Point=[-.94,-8.20,-8.78];
  const endRight:Point=[1.77,-8.83,-8.92];
  panel(dropLeft,left,ridge,crease);
  panel(crease,ridge,right,dropRight);
  panel(endLeft,dropLeft,crease,endRight);
  panel(endRight,crease,dropRight);
  // A single rolled hem visible from low angles; no dangling voxels.
  surface=new Map();
  panel(endLeft,endRight,[1.72,-8.58,-8.73],[-.92,-8.03,-8.60]);
 }else{
  // A low, broad crossover keeps the shemagh distinct from a hanging
  // bandana. The upper edge follows the nose, not a straight fabric wall.
  const lower=rim(-4.11,4.15,-4.24,4.14,-1.30,-1.04,-.55,-.68);
  const cheeks=rim(-4.27,4.28,-4.31,4.25,2.54,2.91,2.89,2.89);
  const nose:Point=[.42,3.31,-4.89];
  const fold:Point=[-.88,-1.18,-4.72];
  panel(fold,lower[0],cheeks[0],nose);
  panel(lower[1],fold,nose,cheeks[1]);
  bridge(lower,cheeks,1);
  const inset=(p:Point):Point=>[p[0]*.92,p[1]-.15,p[2]*.84];
  {
   const wrapSurface=surface;
   surface=new Map();
   const liner=lower.map(inset);
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    panel(lower[i],lower[j],liner[j],liner[i]);
   }
   surface=wrapSurface;
  }
  if(mode==='head-wrap'){
   // A pitched crown and an off-side folded tail, not a fitted ski mask.
   // Only the front bridge is omitted, leaving a real eye opening.
   const brow=rim(-4.76,4.54,-4.61,4.41,4.00,4.83,4.01,4.57);
   const crown=rim(-4.95,4.49,-4.46,4.58,8.03,7.48,8.03,7.48);
   bridge(cheeks,brow,1);bridge(brow,crown);
   panel(...[...crown].reverse());
   const edge:Point=[-3.32,5.78,4.67];
   const tip:Point=[-4.65,-2.50,5.60];
   const hem:Point=[-5.83,-1.88,5.42];
   surface=new Map();
   panel(hem,tip,edge,crown[3]);
   surface=new Map();
   panel(hem,tip,[-4.43,-2.29,5.27],[-5.64,-1.72,5.12]);
   panel(hem,[-5.64,-1.72,5.12],crown[3]);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 for(const corner of new Set(corners))corner.normalize();
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(
  corners.flatMap(({x,y,z})=>[x,y,z]),3));
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='shemagh-profile-'+mode;mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.userData.d2ClothExterior=true;
 root.add(mesh);
 return root;
}
