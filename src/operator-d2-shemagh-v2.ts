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
  // Boxy collar sides and one uninterrupted planar face. The short,
  // centered point does the work, not a series of shaded creases.
  const collar=rim(-3.93,3.93,-3.92,3.02,-1.23);
  const neck=rim(-1.65,1.65,-1.70,1.70,-1.44);
  const base=rim(-3.93,3.93,-4.24,3.70,-3.12);
  bridge(base,collar,1);bridge(collar,neck);

  const cloth=(x:number,y:number):Point=>[x,y,-7.40+(y+3.35)*.44];
  const topLeft=cloth(-4.12,-3.35),topRight=cloth(4.12,-3.35);
  const bottomLeft=cloth(-3.05,-6.13),bottomRight=cloth(3.05,-6.13);
  const point=cloth(0,-8.30);
  panel(topLeft,topRight,bottomRight,point,bottomLeft);
  panel(collar[0],collar[1],topRight,topLeft);

  // The small return tucks away from the camera underneath the sheet.
  const inset=([x,y,z]:Point):Point=>[x*.96,y+.23,z+.27];
  const edge=[topLeft,bottomLeft,point,bottomRight,topRight];
  for(let i=0;i<edge.length-1;i++){
   const a=edge[i],b=edge[i+1];
   panel(a,b,inset(b),inset(a));
  }
  panel(topLeft,base[0],collar[0]);
  panel(collar[1],base[1],topRight);
 }else{
  const full=mode==='head-wrap';
  const cuff=rim(-4.56,4.33,-4.56,4.52,4.62,4.62,3.94,3.30);
  const left=full?cuff[0][0]:-4.38;
  const right=4.33;
  const rear=full?4.52:4.35;
  const upper:readonly Point[]=[
   [left,2.42,-3.80],[-2.80,3.16,-4.95],
   [2.74,3.16,-4.95],[right,2.42,-3.72],
   full?cuff[2]:[4.26,1.18,rear],full?cuff[3]:[left,1.28,rear]];
  const hem:readonly Point[]=[
   [left,-1.05,-3.80],[-2.80,-.79,-4.95],
   [2.74,-.79,-4.95],[right,-.85,-3.72],
   [full?right:4.26,-.45,rear],[left,-.86,rear]];
  const tucked=(p:Point):Point=>[p[0]*.86,p[1]-.10,p[2]*.83];
  const under=(edge:readonly Point[])=>{
   for(let i=0;i<edge.length-1;i++){
    const [a,b]=[edge[i],edge[i+1]];
    panel(b,a,tucked(a),tucked(b));
   }
  };
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   panel(upper[i],upper[j],hem[j],hem[i]);
   if(i===1&&!full){
    // One broad forward drop, continuous from the nose panel. The short
    // diagonal hem suggests a folded scarf rather than a pointed bandana.
    const drop=(x:number,y:number):Point=>[x,y,-4.95+(y+.79)*.69];
    const rightEnd=drop(2.21,-4.02);
    const centerEnd=drop(.12,-6.02);
    const leftEnd=drop(-1.29,-5.82);
    panel(hem[i],hem[j],rightEnd,centerEnd,leftEnd);
    under([hem[j],rightEnd,centerEnd,leftEnd,hem[i]]);
   }else{
    under([hem[j],hem[i]]);
   }
   if(!full||i<3)
    panel(upper[j],upper[i],tucked(upper[i]),tucked(upper[j]));
  }
  if(full){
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
