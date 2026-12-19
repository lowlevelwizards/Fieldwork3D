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
 let shoulderFoldStart=0;
 const panel=(...p:Point[])=>{
  for(let i=1;i+1<p.length;i++)positions.push(...p[0],...p[i],...p[i+1]);
 };
 const bridge=(lower:Ring,upper:Ring,start=0)=>{
  for(let i=start;i<4;i++){
   const j=(i+1)%4;
   panel(lower[j],lower[i],upper[i],upper[j]);
  }
 };
 const pointedFold=(topLeft:Point,topRight:Point,bottomLeft:Point,bottomRight:Point,point:Point)=>{
  panel(topLeft,topRight,bottomRight,point,bottomLeft);
  const inset=([x,y,z]:Point):Point=>[x*.96,y+.21,z+.29];
  const hem=[topLeft,bottomLeft,point,bottomRight,topRight];
  for(let i=0;i<hem.length-1;i++){
   const a=hem[i],b=hem[i+1];
   panel(a,b,inset(b),inset(a));
  }
 };
 if(mode==='draped'){
  // Two folds of the same scarf. A squared collar seats into its
  // lower fold, which spreads sideways over both shoulders.
  const inner=rim(-1.76,1.76,-1.90,1.78,-1.19);
  const collar=rim(-4.46,4.46,-5.35,3.96,-1.01);
  const lip=rim(-4.46,4.46,-5.35,3.96,-3.01);
  const tuck=rim(-4.31,4.31,-5.26,3.80,-2.08,-2.08,-2.55,-2.55);
  bridge(collar,inner);bridge(lip,collar);bridge(tuck,lip);
  shoulderFoldStart=positions.length/3;

  const drape=(x:number,y:number):Point=>[x,y,-7.44+(y+3.89)*.49];
  const topLeft=drape(-5.45,-3.34),topRight=drape(5.45,-3.34);
  const shoulders:Ring=[topLeft,topRight,[5.42,-3.24,4.19],[-5.42,-3.24,4.19]];
  const backEdge=rim(-5.22,5.22,-7.15,4.00,-3.54);
  bridge(shoulders,tuck);bridge(backEdge,shoulders,1);

  const bottomLeft=drape(-3.45,-6.31),bottomRight=drape(3.45,-6.31);
  const point=drape(0,-8.72);
  pointedFold(topLeft,topRight,bottomLeft,bottomRight,point);
 }else if(mode==='face-wrap'){
  // Lift the upper fold over the nose. The separate shoulder drape
  // stays with the torso in either wearing mode.
  const upper:readonly Point[]=[
   [-4.40,2.09,-3.88],[-2.70,3.16,-5.00],
   [2.70,3.16,-5.00],[4.40,2.13,-3.88],
   [4.36,1.18,4.32],[-4.36,1.40,4.32],
  ];
  // Flat across the lower face, then turn inward under the chin before
  // opening out into the shoulder fold. Tilt the overlap, not the hem.
  const chin:readonly Point[]=[
   [-4.31,-.30,-3.82],[-2.70,-.76,-4.72],
   [2.70,-.48,-4.74],[4.31,-.36,-3.82],
   [4.29,-.61,4.20],[-4.29,-.60,4.20],
  ];
  const tucked:readonly Point[]=[
   [-4.72,-3.49,-4.17],[-3.95,-3.76,-6.42],
   [3.95,-3.69,-6.42],[4.72,-3.46,-4.17],
   [4.74,-3.46,3.98],[-4.74,-3.46,3.98],
  ];
  const lining=([x,y,z]:Point):Point=>[x*.95,y-.12,z*.91];
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   panel(upper[i],upper[j],chin[j],chin[i]);
   panel(chin[i],chin[j],tucked[j],tucked[i]);
   panel(upper[j],upper[i],lining(upper[i]),lining(upper[j]));
  }
 }else{
  const cuff=rim(-4.56,4.33,-4.56,4.52,4.62,4.62,3.94,3.30);
  const rear=4.52;
  const upper:readonly Point[]=[
   [-4.56,2.42,-3.80],[-2.80,3.16,-4.95],
   [2.74,3.16,-4.95],[4.33,2.42,-3.72],cuff[2],cuff[3]];
  const hem:readonly Point[]=[
   [-4.56,-1.05,-3.80],[-2.80,-.79,-4.95],
   [2.74,-.79,-4.95],[4.33,-.85,-3.72],
   [4.33,-.45,rear],[-4.56,-.86,rear]];
  const tucked=(p:Point):Point=>[p[0]*.86,p[1]-.10,p[2]*.83];
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   panel(upper[i],upper[j],hem[j],hem[i]);
   panel(hem[i],hem[j],tucked(hem[j]),tucked(hem[i]));
   if(i<3)panel(upper[j],upper[i],tucked(upper[i]),tucked(upper[j]));
  }
  // The eye slit is open at the front. The cloth joins around the
  // temples and nape, instead of looking like a hat over a separate mask.
  const roof=rim(-4.56,4.33,-4.56,4.52,7.60);
  bridge(cuff,roof);
  panel(...[...roof].reverse());
  panel(upper[3],cuff[1],cuff[2]);
  panel(cuff[3],cuff[0],upper[0]);
  const innerFront=(p:Point):Point=>[p[0]*.90,p[1]+.20,p[2]*.90];
  panel(cuff[0],cuff[1],innerFront(cuff[1]),innerFront(cuff[0]));
  // One wedge folded over its own back edge, with front and back faces.
  const a:Point=[-4.71,6.09,1.90],b:Point=[-4.29,5.62,4.81];
  const c:Point=[-5.69,-1.24,5.37],d:Point=[-6.11,-.77,2.46];
  panel(a,d,c,b);
  const inside=(p:Point):Point=>[p[0]+.32,p[1],p[2]-.22];
  panel(inside(b),inside(c),inside(d),inside(a));
  panel(a,b,inside(b),inside(a));
  panel(d,inside(d),inside(c),c);
  panel(a,inside(a),inside(d),d);
  panel(b,c,inside(c),inside(b));
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='shemagh-profile-'+mode;mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.userData.d2ClothExterior=true;
 if(mode==='draped')mesh.userData.shoulderFoldStart=shoulderFoldStart;
 root.add(mesh);
 return root;
}
