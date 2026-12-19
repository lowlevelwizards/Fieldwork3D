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
  // One shallow fold down the center and one flat plane per cheek.
  // Keep the nose point low and leave the torso-bound drape alone.
  const edge=rim(-4.42,4.42,-4.82,4.32,1.73,1.73,.72,.72);
  const tucked=rim(-4.42,4.42,-5.86,4.04,-3.70,-3.70,-3.48,-3.48);
  const peakY=2.25,depth=.53;
  const pitch=(edge[0][2]-tucked[0][2])/(edge[0][1]-tucked[0][1]);
  const peak:Point=[0,peakY,edge[0][2]+(peakY-edge[0][1])*pitch-depth];
  const foot:Point=[0,tucked[0][1],tucked[0][2]-depth];
  const upper=[edge[0],peak,...edge.slice(1)];
  const lower=[tucked[0],foot,...tucked.slice(1)];
  const lining=([x,y,z]:Point):Point=>[x*.95,y-.12,z*.91];
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   panel(lower[j],lower[i],upper[i],upper[j]);
   panel(upper[j],upper[i],lining(upper[i]),lining(upper[j]));
  }
 }else{
  // Square, flat cloth crown: no crown taper or bevels. Keep the
  // lower face and open eye strip part of the same head wrap.
  const half=4.72;
  const cuff=rim(-half,half,-half,half,4.47);
  const rear=half;
  const upper:readonly Point[]=[
   [-half,2.42,-3.80],[-2.80,3.16,-4.95],
   [2.74,3.16,-4.95],[half,2.42,-3.72],cuff[2],cuff[3]];
  const hem:readonly Point[]=[
   [-half,-1.05,-3.80],[-2.80,-.79,-4.95],
   [2.74,-.79,-4.95],[half,-.85,-3.72],
   [half,-.45,rear],[-half,-.86,rear]];
  const tucked=(p:Point):Point=>[p[0]*.86,p[1]-.10,p[2]*.83];
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   panel(upper[i],upper[j],hem[j],hem[i]);
   panel(hem[i],hem[j],tucked(hem[j]),tucked(hem[i]));
   if(i<3)panel(upper[j],upper[i],tucked(upper[i]),tucked(upper[j]));
  }
  // The eye slit is open at the front. The cloth joins around the
  // temples and nape, instead of looking like a hat over a separate mask.
  const roof=rim(-half,half,-half,half,7.64);
  bridge(cuff,roof);
  panel(...[...roof].reverse());
  panel(upper[3],cuff[1],cuff[2]);
  panel(cuff[3],cuff[0],upper[0]);
  const innerFront=(p:Point):Point=>[p[0]*.90,p[1]+.20,p[2]*.90];
  panel(cuff[0],cuff[1],innerFront(cuff[1]),innerFront(cuff[0]));
  // One wedge folded over its own back edge, with front and back faces.
  const a:Point=[-4.82,6.09,1.90],b:Point=[-4.46,5.62,4.96];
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
