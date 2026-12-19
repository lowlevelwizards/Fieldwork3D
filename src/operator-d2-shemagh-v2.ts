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
  // Two folds of the same scarf. A squared collar seats into its
  // lower fold, which spreads sideways over both shoulders.
  const inner=rim(-1.76,1.76,-1.90,1.78,-1.19);
  const collar=rim(-4.46,4.46,-5.35,3.96,-1.01);
  const lip=rim(-4.46,4.46,-5.35,3.96,-3.01);
  const tuck=rim(-4.31,4.31,-5.26,3.80,-2.08,-2.08,-2.55,-2.55);
  bridge(collar,inner);bridge(lip,collar);bridge(tuck,lip);

  const drape=(x:number,y:number):Point=>[x,y,-7.44+(y+3.89)*.49];
  const topLeft=drape(-5.45,-3.34),topRight=drape(5.45,-3.34);
  const shoulders:Ring=[topLeft,topRight,[5.42,-3.24,4.19],[-5.42,-3.24,4.19]];
  const backEdge=rim(-5.22,5.22,-7.15,4.00,-3.54);
  bridge(shoulders,tuck);bridge(backEdge,shoulders,1);

  const bottomLeft=drape(-3.45,-6.31),bottomRight=drape(3.45,-6.31);
  const point=drape(0,-8.72);
  panel(topLeft,topRight,bottomRight,point,bottomLeft);
  const inset=([x,y,z]:Point):Point=>[x*.96,y+.21,z+.29];
  const hem=[topLeft,bottomLeft,point,bottomRight,topRight];
  for(let i=0;i<hem.length-1;i++){
   const a=hem[i],b=hem[i+1];
   panel(a,b,inset(b),inset(a));
  }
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
