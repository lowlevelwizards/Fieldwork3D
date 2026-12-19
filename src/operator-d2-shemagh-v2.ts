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
  // Close collar on three sides; the fourth edge opens into a single
  // broad sheet carried by the left shoulder, not a symmetrical bib.
  const collar=rim(-2.90,2.88,-3.90,3.02,-1.18);
  const neck=rim(-1.65,1.65,-1.70,1.70,-1.44);
  const base=rim(-4.25,3.27,-4.42,3.86,-3.25,-2.95,-3.30,-3.15);
  bridge(base,collar,1);bridge(collar,neck);
  const fall=(x:number,y:number):Point=>[x,y,-7.70+(y+4)*.41];
  const tip=fall(-2.65,-7.94),outer=fall(-5.38,-6.14);
  const shoulder=fall(-5.75,-3.54),inner=fall(.96,-3.74);
  const end=fall(-1.72,-7.84);
  panel(shoulder,inner,end,tip,outer);
  panel(collar[0],collar[1],inner,shoulder);
  panel(collar[1],base[1],inner);
  panel(base[0],collar[0],shoulder);
  // Return the outline under itself so the corner still reads from the side.
  const tucked=(p:Point):Point=>[p[0]*.97,p[1]+.22,p[2]+.42];
  const hem=[shoulder,outer,tip,end,inner];
  for(let i=0;i<hem.length-1;i++)
   panel(hem[i],hem[i+1],tucked(hem[i+1]),tucked(hem[i]));
 }else if(mode==='face-wrap'){
  // The nose panel is deliberately quiet. The identity lives in the broad
  // side panel whose lower edge falls past the jaw into the collar.
  const upper:readonly Point[]=[
   [-4.38,2.42,-3.80],[-2.80,3.16,-4.95],
   [2.74,3.16,-4.95],[4.33,2.42,-3.72],
   [4.26,1.18,4.35],[-4.38,1.28,4.35]];
  const hem:readonly Point[]=[
   [-4.38,-1.05,-3.80],[-2.80,-.79,-4.95],
   [2.74,-.79,-4.95],[4.33,-.85,-3.72],
   [4.26,-.45,4.35],[-4.38,-.86,4.35]];
  const tucked=(p:Point):Point=>[p[0]*.86,p[1]-.10,p[2]*.83];
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   if(i===upper.length-1){
    const corner:Point=[-4.38,-3.53,-.17];
    const blunt:Point=[-4.38,-3.43,.79];
    panel(upper[i],upper[j],hem[j],corner,blunt,hem[i]);
    panel(hem[j],tucked(hem[j]),tucked(corner),corner);
    panel(corner,tucked(corner),tucked(blunt),blunt);
    panel(blunt,tucked(blunt),tucked(hem[i]),hem[i]);
   }else{
    panel(upper[i],upper[j],hem[j],hem[i]);
    panel(hem[i],hem[j],tucked(hem[j]),tucked(hem[i]));
   }
   panel(upper[j],upper[i],tucked(upper[i]),tucked(upper[j]));
  }
 }else{
  // One shallow hood of cloth, no separate lower-face wrap. Both the jaw
  // and ears have space to read. The rear edge turns into one broad tab.
  const cuff=rim(-4.56,4.33,-4.56,4.52,4.62,4.62,3.94,3.30);
  const roof=rim(-4.56,4.33,-4.56,4.52,7.60);
  bridge(cuff,roof);
  panel(...[...roof].reverse());
  const inset=([x,y,z]:Point):Point=>[x*.90,y+.20,z*.90];
  const inner:Ring=[inset(cuff[0]),inset(cuff[1]),inset(cuff[2]),inset(cuff[3])];
  bridge(cuff,inner);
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
 root.add(mesh);
 return root;
}
