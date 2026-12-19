/** Three deliberately different silhouettes, with no voxel tiers. Canonical
 * -Z forward; dimensions follow the existing square head and neck. */
import * as THREE from 'three';
import {D2_FACE_SOLID_COLORS} from './operator-head-accessory-catalog.ts';
import {SHEMAGH_PALETTE,SHEMAGH_DEFAULT_COLOR,type ShemaghColor} from './operator-shemagh-palette.ts';

export type D2ShemaghMode='draped'|'face-wrap'|'head-wrap';
type Point=readonly [number,number,number];
type UV=readonly [number,number];
type Ring=readonly [Point,Point,Point,Point];
// Shared UV grid for the body, crown and sewn border.
const WEAVE_SIZE=64,WEAVE_PITCH=1.8,DRAPE_SLOPE=.49;
// The tucked course uses the same weave, shifted a few texels sideways.
const FOLD_ROW=54;
const UPPER_PHASE:UV=[0,41];
const NO_PHASE:UV=[0,0];
const drapePitch=WEAVE_PITCH*Math.hypot(1,DRAPE_SLOPE);
function bibChart(compact:boolean){
 return {center:compact?48:16,origin:37,topY:-3.34,pointY:compact?-7.30:-8.72,
  hemY:compact?-5.65:-6.31,hemHalf:compact?2.65:3.45,frontHalf:compact?4.32:4.95};
}
const rim=(left:number,right:number,front:number,back:number,
 frontLeft:number,frontRight=frontLeft,rearLeft=frontLeft,rearRight=frontRight):Ring=>
 [[left,frontLeft,front],[right,frontRight,front],
  [right,rearRight,back],[left,rearLeft,back]];

export function createD2ShemaghMode(mode:D2ShemaghMode,material:THREE.Material,compactChest=false):THREE.Group{
 const root=new THREE.Group();root.name='d2-wrap-'+mode;
 root.userData.d2WrapMode=mode;
 const positions:number[]=[],uvs:number[]=[];
 let shoulderFoldStart=0;
 // With the seam at the nape, adjacent panels share the same cloth phase.
 // Unwrap each panel around its first vertex; RepeatWrapping joins the nape.
 const wrapped=([x,y,z]:Point):UV=>[.5+Math.atan2(x,-z)/(2*Math.PI),(17+y*WEAVE_PITCH)/WEAVE_SIZE];
 const panel=(points:readonly Point[],map:(p:Point)=>UV=wrapped,phase=NO_PHASE)=>{
  const [a]=points, seam=map(a)[0];
  for(let i=1;i+1<points.length;i++)for(const point of [a,points[i],points[i+1]]){
   const [u,v]=map(point);
   positions.push(...point);
   uvs.push(map===wrapped?u+Math.round(seam-u)+phase[0]/WEAVE_SIZE:u,v+phase[1]/WEAVE_SIZE);
  }
 };
 const bridge=(lower:readonly Point[],upper:readonly Point[],start=0,frontMap?:(p:Point)=>UV,phase=NO_PHASE)=>{
  for(let i=start;i<lower.length;i++){
   const j=(i+1)%lower.length;
   panel([lower[j],lower[i],upper[i],upper[j]],i===0?frontMap:undefined,phase);
  }
 };
 const pointedFold=(topLeft:Point,topRight:Point,bottomLeft:Point,bottomRight:Point,point:Point,map:(p:Point)=>UV)=>{
  panel([topLeft,topRight,bottomRight,point,bottomLeft],map);
  const inset=([x,y,z]:Point):Point=>[x*.96,y+.21,z+.29];
  const hem=[topLeft,bottomLeft,point,bottomRight,topRight];
  for(let i=0;i<hem.length-1;i++){
   const a=hem[i],b=hem[i+1],c=inset(b),d=inset(a);
   const hemMap=(p:Point)=>map(p===c?b:p===d?a:p);
   panel([a,b,c,d],hemMap);
  }
 };
 // A lower course rises into a shallow ledge and the narrower upper course.
 // The offset is along the same woven grid, not a different-sized texture.
 const layered=(base:readonly Point[],outer:readonly Point[],inner:readonly Point[],top:readonly Point[])=>{
  bridge(base,outer);
  bridge(outer,inner);
  bridge(inner,top,0,undefined,UPPER_PHASE);
 };
 if(mode==='draped'){
  // Two folds of the same scarf. A squared collar seats into its
  // lower fold, which spreads sideways over both shoulders.
  const inner=rim(-1.76,1.76,-1.90,1.78,-.76);
  const collar=rim(-4.38,4.38,-5.35,3.92,-.58);
  const lip=rim(-4.53,4.53,-5.44,4.02,-3.01);
  const outer=rim(-4.61,4.61,-5.59,4.03,-1.62,-1.62,-1.72,-1.72);
  const innerEdge=rim(-4.31,4.31,-5.29,3.75,-1.57,-1.57,-1.67,-1.67);
  const tuck=rim(-4.31,4.31,-5.26,3.80,-2.08,-2.08,-2.55,-2.55);
  bridge(collar,inner,0,undefined,UPPER_PHASE);layered(lip,outer,innerEdge,collar);bridge(tuck,lip);
  shoulderFoldStart=positions.length/3;

  const {center,origin,topY,pointY,hemY,hemHalf,frontHalf}=bibChart(compactChest);
  const drape=(x:number,y:number):Point=>[x,y,-7.44+(y+3.89)*DRAPE_SLOPE];
  // The shoulder fold and front bib share this exact edge.
  const topLeft=drape(-frontHalf,topY),topRight=drape(frontHalf,topY);
  const shoulders:Ring=[topLeft,topRight,[4.76,-3.24,4.19],[-4.76,-3.24,4.19]];
  const backEdge=rim(-4.62,4.62,-7.15,4.00,-3.54);
  const bottomLeft=drape(-hemHalf,hemY),bottomRight=drape(hemHalf,hemY);
  const point=drape(0,pointY);
  // Unfold the two planes at their common edge. Both bib sizes keep the
  // same texels per model unit; the compact bib shows less of the pattern.
  const bibMap=([x,y,z]:Point):UV=>{
   const along=y>topY?(topY-pointY)*drapePitch+
    Math.hypot(y-topY,z-topLeft[2])*WEAVE_PITCH:(y-pointY)*drapePitch;
   return [(center+x*WEAVE_PITCH)/WEAVE_SIZE,(origin+along)/WEAVE_SIZE];
  };
  bridge(shoulders,tuck,0,bibMap);bridge(backEdge,shoulders,1);
  pointedFold(topLeft,topRight,bottomLeft,bottomRight,point,bibMap);
 }else{
  // One shallow fold down the center and one flat plane per cheek.
  // Keep the nose point low and leave the torso-bound drape alone.
  const sidePlane=(ring:Ring,halfAt:(y:number)=>number):Ring=>{
   const onPlane=([x,y,z]:Point):Point=>[Math.sign(x)*halfAt(y),y,z];
   return [onPlane(ring[0]),onPlane(ring[1]),onPlane(ring[2]),onPlane(ring[3])];
  };
  const cheekHalf=(y:number)=>mode==='head-wrap'?4.72+(y-1.73)*.026:4.42;
  const edge=sidePlane(rim(-1,1,-4.82,4.32,1.73,1.73,.72,.72),cheekHalf);
  const tucked=sidePlane(rim(-1,1,-5.86,4.04,-3.70,-3.70,-3.48,-3.48),cheekHalf);
  const peakY=2.25,depth=.53;
  const pitch=(edge[0][2]-tucked[0][2])/(edge[0][1]-tucked[0][1]);
  const peak:Point=[0,peakY,edge[0][2]+(peakY-edge[0][1])*pitch-depth];
  const foot:Point=[0,tucked[0][1],tucked[0][2]-depth];
  const upper=[edge[0],peak,...edge.slice(1)];
  const lower=[tucked[0],foot,...tucked.slice(1)];
  const lining=([x,y,z]:Point):Point=>[x*.95,y-.12,z*.91];
  const innerFold=lower.map(([x,y,z],i):Point=>{
   const [ux,uy,uz]=upper[i];
   return [x+(ux-x)*.43,y+(uy-y)*.43,z+(uz-z)*.43];
  });
  const widen=([x,y,z]:Point,amount:number,drop=0):Point=>
   [x+Math.sign(x)*amount,y-drop,z+Math.sign(z)*amount];
  layered(lower.map(p=>widen(p,.36,.08)),innerFold.map(p=>widen(p,.36,.08)),innerFold,upper);
  for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   panel([upper[j],upper[i],lining(upper[i]),lining(upper[j])],wrapped,UPPER_PHASE);
  }
  if(mode==='head-wrap'){
   // Trim the crown side to side without pulling it back off the forehead.
   const half=4.26,back=edge[2][2],front=back-8.84;
   const roofY=7.64,templeY=3.72;
   // Keep each crown side on a single plane all the way to the mask.
   const crownHalf=(y:number)=>half-.20*(y-templeY)/(roofY-templeY);
   const temples=sidePlane(rim(-1,1,front,back,templeY,templeY,4.47,4.47),crownHalf);
   const roof=sidePlane(rim(-1,1,front+.17,back-.17,roofY),crownHalf);
   // Tuck the side hem just under the mask edge, preserving the eye opening.
   const nape=sidePlane(rim(-1,1,front,back,.37),crownHalf);
   const join=(sign:number,a:Point,b:Point):Point=>{
    const y=a[1]+(b[1]-a[1])*.43-.35;
    return [sign*crownHalf(y),y,a[2]+(b[2]-a[2])*.43];
   };
   const left=join(-1,edge[0],edge[3]),right=join(1,edge[1],edge[2]);
   panel([temples[1],temples[2],nape[2],right]);
   panel([temples[3],temples[0],left,nape[3]]);
   panel([nape[3],nape[2],temples[2],temples[3]]);
   panel([temples[1],right,lining(right),lining(temples[1])]);
   panel([left,temples[0],lining(temples[0]),lining(left)]);
   bridge(temples,roof,1);
   panel([...roof].reverse(),([x,,z])=>[(32+x*WEAVE_PITCH)/WEAVE_SIZE,(17+z*WEAVE_PITCH)/WEAVE_SIZE]);
   const browZ=front+.17*(5.33-templeY)/(roofY-templeY);
   const opening:readonly Point[]=[
    temples[0],[-2.42,5.33,browZ],[2.42,5.33,browZ],temples[1],
   ];
   const browTop=([x]:Point):Point=>[x*roof[1][0]/half,roof[1][1],roof[1][2]];
   for(let i=0;i<opening.length-1;i++){
    const a=opening[i],b=opening[i+1];
    panel([b,a,browTop(a),browTop(b)]);
    panel([a,b,lining(b),lining(a)]);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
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

// The current atlas uses two texels per UV-grid unit, giving the fine
// threads room to read without flattening the knots into the same weight.
const WEAVE_DETAIL=2;
const WING_ROW=[
 '...##.....##...',
 '..####...####..',
 '....#######....',
 '......###......',
 '.......#.......',
] as const;

function clothInk(x:number,y:number,bold:boolean){
 const dark=bold?1:.94;
 // The two bib islands are cuts from cloth folded on the bias, not a
 // full-atlas trim. A single intact border crosses each bib diagonally.
 if(y>=68&&y<108){
  const center=x<64?32:96;
  const across=x-center;
  const fromBand=y-87-Math.floor(across*.75);
  if(Math.abs(across)<=22&&fromBand>=-8&&fromBand<=9){
   if((fromBand>=-1&&fromBand<=1)||fromBand===-4||fromBand===4)return dark;
   return WING_ROW[9-fromBand]?.[(across+37)%15]==='#'?dark:0;
  }
 }
 const folded=y>=FOLD_ROW*WEAVE_DETAIL;
 const v=(y-(folded?UPPER_PHASE[1]*WEAVE_DETAIL:0))%16;
 // Thirteen shorter courses round the cloth, with the final course
 // shortened to close cleanly at the nape. Keep the rectangular knots
 // stronger than the open web even on the small model.
 const col=(x+(folded?7:0))%128;
 const u=col>=120?Math.floor((col-120)*10/8):col%10;
 const cross=Math.floor(v*10/16);
 if((v<=1&&(u<=1||u===9))||(v>=8&&v<=9&&u>=4&&u<=6))return dark;
 if(u===cross||((u+cross)%10===0))return bold?.60:.56;
 return 0;
}
// One cached atlas per used dye, shared by all rigs and both UI pickers.
const weaveMaps=new Map<ShemaghColor,THREE.DataTexture>();
export function shemaghWeaveTexture(color:ShemaghColor=SHEMAGH_DEFAULT_COLOR):THREE.DataTexture{
 const cached=weaveMaps.get(color);
 if(cached)return cached;
 const {cloth,thread,boldBorder}=SHEMAGH_PALETTE[color];
 // Bake the exact previous material × grayscale texture for saved Winter White.
 const legacyRamp=color==='winter-white'?new Map([196,205,211,225,233,235,255].map(tone=>{
  const factor=new THREE.Color().setRGB(tone/255,tone/255,tone/255,THREE.SRGBColorSpace);
  const hex=new THREE.Color(D2_FACE_SOLID_COLORS['winter-white'].hex).multiply(factor).getHex();
  return [tone,[(hex>>16)&255,(hex>>8)&255,hex&255,255]];
 })):undefined;
 const channel=(shift:number,amount:number)=>{
  const base=(cloth>>shift)&255,yarn=(thread>>shift)&255;
  return Math.round(base+(yarn-base)*amount);
 };
 const size=WEAVE_SIZE*(legacyRamp?1:WEAVE_DETAIL),bytes=new Uint8Array(size*size*4);
 const charts=legacyRamp?[bibChart(false),bibChart(true)]:[];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let rgba:number[];
  if(legacyRamp){
   const upper=y>=FOLD_ROW,row=y-FOLD_ROW;
   const oldX=(upper?x+4+row:x)%8,oldY=(upper?row+2:y)%6,d=Math.min(oldX,8-oldX);
   const oldKnot=(d===0&&oldY===0)||(d===4&&oldY===3);
   const oldLine=d===Math.round(Math.min(oldY,6-oldY)*4/3);
   let previousTone=y<34||upper?(oldKnot?205:oldLine?233:255):(oldKnot?196:oldLine?225:255);
   if(y>=35&&!upper){
    const {center,origin,topY,pointY,hemY,hemHalf,frontHalf}=charts[x<32?0:1];
    const off=Math.abs(x+.5-center)/WEAVE_PITCH;
    const hem=off<hemHalf?pointY+(hemY-pointY)*off/hemHalf:
     hemY+(topY-hemY)*(off-hemHalf)/(frontHalf-hemHalf);
    const edge=Math.floor(y+.5-(origin+(hem-pointY)*drapePitch));
    if(off<=frontHalf+1){
     if(edge<=1)previousTone=211;
     else if(edge===2)previousTone=235;
    }
   }
   rgba=legacyRamp.get(previousTone)!;
  }else{
   const ink=clothInk(x,y,!!boldBorder);
   rgba=[channel(16,ink),channel(8,ink),channel(0,ink),255];
  }
  bytes.set(rgba,(y*size+x)*4);
 }
 const texture=new THREE.DataTexture(bytes,size,size);
 texture.name='Shemagh pixel weave: '+color;
 texture.colorSpace=THREE.SRGBColorSpace;
 texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
 texture.magFilter=THREE.NearestFilter;
 texture.minFilter=THREE.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;
 texture.needsUpdate=true;
 weaveMaps.set(color,texture);
 return texture;
}
