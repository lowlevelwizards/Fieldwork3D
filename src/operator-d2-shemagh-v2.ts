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
  // Follow the high shoulder diagonally into a blunt, off-center end.
  // The one folded overlap is the break; both sides of it stay planar.
  const lip=rim(-3.85,3.78,-3.96,3.55,-1.16);
  const inside=rim(-1.6,1.6,-1.65,1.65,-1.36);
  const sheet=(x:number,y:number,over=0):Point=>[x,y,-6.84+(y+3)*.47-over];
  const high=sheet(-5.03,-2.32),low=sheet(4.53,-3.38);
  const shoulder:Ring=[high,low,[4.16,-3.54,3.85],[-4.58,-3.21,3.85]];
  bridge(shoulder,lip,1);bridge(lip,inside);
  const upper=sheet(-2.56,-2.60), hem=sheet(1.08,-8.57);
  const endL=sheet(-.48,-8.22),endR=sheet(3.12,-8.13);
  const overlap=(p:Point):Point=>sheet(p[0],p[1],.36);
  panel(endR,hem,upper,low,sheet(4.39,-5.63));
  panel(overlap(endL),overlap(sheet(-3.47,-5.49)),overlap(high),overlap(upper),overlap(hem));
  panel(overlap(hem),overlap(upper),upper,hem);
  const lipBreak:Point=[-1.89,-1.16,-3.96];
  panel(overlap(high),lip[0],lipBreak,overlap(upper));
  panel(upper,lipBreak,lip[1],low);
  panel(overlap(upper),lipBreak,upper);
  panel(high,lip[0],overlap(high));
 }else{
  // An angled overlap rides across the nose and turns the near cheek.
  // One bent surface around the jaw, rather than a block stuck on its front.
  const front=-4.67, rear=4.38;
  const faceRim=(yLeft:number,yNose:number,yRight:number,over=0):Point[]=>[
   [-4.34,yLeft,-3.98],[-2.59,(yLeft+yNose)/2,front-over],
   [.43,yNose,front-over],[4.20,yRight,front-over]];
  const base=faceRim(-.40,-1.25,-.88);
  const seam=faceRim(1.22,.76,.05);
  const rolled=faceRim(1.22,.76,.05,.37);
  const top=faceRim(2.07,3.27,2.79,.37);
  for(let i=0;i<3;i++){
   const j=i+1;
   panel(base[i],seam[i],seam[j],base[j]);
   if(i>0)panel(seam[i],rolled[i],rolled[j],seam[j]);
   else panel(seam[0],rolled[1],seam[1]);
   panel(rolled[i],top[i],top[j],rolled[j]);
  }
  const lower:Ring=[base[0],base[3],[4.20,.05,rear],[-4.34,.08,rear]];
  const cheeks:Ring=[top[0],top[3],[4.20,2.79,rear],[-4.34,2.07,rear]];
  bridge(lower,cheeks,1);
  const inset=(p:Point):Point=>[p[0]*.92,p[1]-.15,p[2]*.84];
  for(let i=0;i<3;i++)panel(base[i],base[i+1],inset(base[i+1]),inset(base[i]));
  for(let i=1;i<4;i++){
   const j=(i+1)%4;
   panel(lower[i],lower[j],inset(lower[j]),inset(lower[i]));
  }
  if(mode==='head-wrap'){
   // Flatten the crown over the skull. The side fold runs from temple
   // to rear, where the same strip turns down into its offset end.
   const brow=rim(-4.50,4.24,-4.58,rear,4.46,3.94,3.34,4.30);
   const crown=rim(-4.50,4.24,-4.58,rear,7.56,7.26,7.56,7.26);
   bridge(cheeks,brow,1);bridge(brow,crown);
   panel(...[...crown].reverse());
   const sideTop:Point=[-4.78,6.20,-4.34];
   const sideBottom:Point=[-4.78,4.60,-4.34];
   const turnTop:Point=[-4.78,5.38,4.54];
   const turnBottom:Point=[-4.78,3.63,4.54];
   panel(turnBottom,turnTop,sideTop,sideBottom);
   panel(sideTop,[-4.50,6.20,-4.34],[-4.50,5.39,4.40],turnTop);
   const tailEnd=(x:number,y:number):Point=>[x,y,4.54-(x+4.78)*.43];
   const endTop=tailEnd(-5.03,-1.49),endBottom=tailEnd(-6.52,-1.89);
   const inside=(p:Point):Point=>[p[0]+.12,p[1],p[2]-.23];
   panel(endBottom,endTop,turnTop,turnBottom);
   panel(inside(turnBottom),inside(turnTop),inside(endTop),inside(endBottom));
   panel(endTop,endBottom,inside(endBottom),inside(endTop));
   panel(turnTop,endTop,inside(endTop),inside(turnTop));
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
