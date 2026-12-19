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
 const panel=(...p:Point[])=>{
  for(let i=1;i+1<p.length;i++)positions.push(...p[0],...p[i],...p[i+1]);
 };
 const bridge=(lower:Ring,upper:Ring,start=0)=>{
  for(let i=start;i<4;i++){
   const j=(i+1)%4;
   panel(lower[j],lower[i],upper[i],upper[j]);
  }
 };
 if(mode==='draped'){
  // One collar break and one flat bib. The asymmetric, blunt hem
  // supplies the silhouette without an embossed ridge or diagonal facets.
  const lip=rim(-3.7,3.9,-3.9,3.55,-1.17);
  const inside=rim(-1.6,1.6,-1.65,1.65,-1.36);
  const shoulder=rim(-4.5,4.65,-6.34,3.85,-2.72);
  bridge(shoulder,lip);bridge(lip,inside);
  const tuck=(p:Point):Point=>[p[0]*.78,p[1]-.76,p[2]*.83];
  for(let i=1;i<4;i++){
   const j=(i+1)%4;
   panel(shoulder[i],shoulder[j],tuck(shoulder[j]),tuck(shoulder[i]));
  }
  const bib=(x:number,y:number):Point=>[x,y,-6.34+(y+2.72)*.49];
  const endLeft=bib(-1.85,-8.21),endRight=bib(2.06,-8.78);
  panel(endLeft,bib(-3.22,-5.95),shoulder[0],shoulder[1],bib(3.80,-5.30),endRight);
  const turn=(p:Point):Point=>[p[0],p[1]+.18,p[2]+.26];
  panel(endLeft,endRight,turn(endRight),turn(endLeft));
 }else{
  // A broad, squared band with a slightly raised nose edge and no bib.
  // Keep the full front panel coplanar; its outline reads as the fold.
  const front=-4.76;
  const lower=rim(-4.27,4.28,front,4.41,-1.30,-1.04);
  const cheeks=rim(-4.27,4.28,front,4.41,2.54,2.91);
  const nose:Point=[.42,3.26,front];
  panel(lower[0],cheeks[0],nose,cheeks[1],lower[1]);
  bridge(lower,cheeks,1);
  const inset=(p:Point):Point=>[p[0]*.92,p[1]-.15,p[2]*.84];
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   panel(lower[i],lower[j],inset(lower[j]),inset(lower[i]));
  }
  if(mode==='head-wrap'){
   // A pitched crown and an off-side folded tail, not a fitted ski mask.
   // Only the front bridge is omitted, leaving a real eye opening.
   const brow=rim(-4.84,4.55,-4.67,4.41,4.00,4.82);
   const crown=rim(-4.84,4.55,-4.67,4.41,8.08,7.51);
   bridge(cheeks,brow,1);bridge(brow,crown);
   panel(...[...crown].reverse());
   // Blunt, slightly canted folded strip; the crown and tail carry the read.
   const hang=(x:number,y:number):Point=>[x,y,4.42+(8-y)*.122];
   const a=hang(-4.84,8.08),b=hang(-3.24,7.6);
   const c=hang(-4.10,-1.96),d=hang(-5.76,-2.23);
   const back=(p:Point):Point=>[p[0]+.14,p[1],p[2]-.35];
   panel(d,c,b,a);
   panel(back(a),back(b),back(c),back(d));
   panel(d,a,back(a),back(d));
   panel(c,d,back(d),back(c));
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='shemagh-profile-'+mode;mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.userData.d2ClothExterior=true;
 root.add(mesh);
 return root;
}
