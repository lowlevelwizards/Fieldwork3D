/** Compact costume meshes in canonical head space: -Z forward, -X left. */
import * as T from 'three';
import {arcFrontAccessoryFrame} from './operator-helmet-field-rails.ts';
import {HEADSET_COLORS,headsetColors,headsetRailShell,type HeadsetColor,type HeadsetId} from './operator-headset-catalog.ts';
type Point=[number,number,number];
const mat=(hex:number)=>new T.MeshStandardMaterial({color:hex,roughness:.88,flatShading:true});
function box(root:T.Group,name:string,material:T.Material,at:Point,size:Point){
 const mesh=new T.Mesh(new T.BoxGeometry(...size),material);
 mesh.name=name;mesh.position.set(...at);root.add(mesh);return mesh;
}
function bar(root:T.Group,name:string,material:T.Material,from:Point,to:Point,width:number,depth=width){
 const a=new T.Vector3(...from),b=new T.Vector3(...to),delta=b.clone().sub(a);
 const mesh=box(root,name,material,a.lerp(b,.5).toArray(),[width,delta.length()+width*.32,depth]);
 mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
 return mesh;
}
function cup(root:T.Group,name:string,material:T.Material,at:Point,depth:number,outline:readonly Point[]){
 // Profile points lie in the Y/Z plane. Extrude a closed cap and keep broad
 // flat side panels instead of a bevel around every edge.
 const shape=new T.Shape(outline.map(([,y,z])=>new T.Vector2(-z,y)));
 const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1,curveSegments:1});
 geo.translate(0,0,-depth/2);geo.rotateY(Math.PI/2);
 const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.position.set(...at);root.add(mesh);
}
// Broad, flat forms in a deliberately exaggerated game scale.
const hook:readonly Point[]=[
 [0,1.50,-1.21],[0,1.50,.75],[0,.95,1.26],[0,-1.28,1.26],
 [0,-1.28,-.07],[0,.58,-.07],[0,.58,-1.21]
];
const drum:readonly Point[]=[
 [0,2.12,.91],[0,1.03,2.02],[0,-1.03,2.02],[0,-2.12,.91],
 [0,-2.12,-.91],[0,-1.03,-2.02],[0,1.03,-2.02],[0,2.12,-.91]
];
const slab:readonly Point[]=[
 [0,2.36,1.89],[0,-1.66,1.89],[0,-2.35,1.22],[0,-2.35,-1.94],[0,2.36,-1.94]
];
function crownBand(root:T.Group,material:T.Material,z:number,depth:number){
 // One solid ribbon; its sides taper into the hinges without stacked blocks.
 const outline=[
  [-4.97,5.76],[-4.70,6.95],[-3.70,8.34],[3.70,8.34],[4.70,6.95],[4.97,5.76],
  [4.24,5.76],[3.97,6.60],[3.25,7.50],[-3.25,7.50],[-3.97,6.60],[-4.24,5.76]
 ];
 const geo=new T.ExtrudeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))),
  {depth,bevelEnabled:false,steps:1,curveSegments:1});
 geo.translate(0,0,z-depth*.5);
 const mesh=new T.Mesh(geo,material);mesh.name='crown-strap';root.add(mesh);
}
export function createHeadsetArt(id:HeadsetId){
 const art=new T.Group();art.name='headset-art-'+id;
 const dark=mat(0x25292a);
 const shell=id==='radio-hook'?dark:mat(HEADSET_COLORS.black.hex);
 const headband=new T.Group(),mounts=new T.Group();
 headband.name='headset-crown-band';mounts.name='headset-yokes';
 if(id==='radio-hook'){
  cup(art,'ear-receiver',dark,[-4.36,3.40,.47],1.19,hook);
 }else{
  const active=id==='active-comms',profile=active?slab:drum;
  for(const side of [-1,1]){
   // The soft inner pad meets the head but doesn't outline the main shell.
   cup(art,'ear-cushion',dark,[side*4.14,2.73,.23],.78,
    profile.map(([,y,z])=>[0,y*.92,z*.92]));
   cup(art,'ear-shell',shell,[side*5.10,2.73,.23],1.54,profile);
   bar(mounts,'short-yoke',dark,[side*5.13,4.40,.40],[side*4.58,5.96,.40],
    active?.91:1.01,active?1.35:1.92);
  }
  crownBand(headband,dark,.40,active?1.35:1.92);
  if(active){
   // Single blunt mic instead of a stick plus a separate capsule.
   bar(art,'boom-capsule',dark,[-5.84,2.88,-.78],[-5.47,2.01,-3.54],.83,1.02);
  }
  art.add(headband,mounts);
 }
 return {art,shell,headband,mounts,rail:new Map<string,T.Group>()};
}
export function fitHeadsetArt(model:ReturnType<typeof createHeadsetArt>,id:HeadsetId,
 color:HeadsetColor|undefined,head:string,rail:boolean,covered:boolean){
 if(id!=='radio-hook')model.shell.color.setHex(HEADSET_COLORS[color&&headsetColors(id).includes(color)?color:'black'].hex);
 const mounted=id==='active-comms'&&rail&&headsetRailShell(head);
 model.headband.visible=!mounted&&!headsetRailShell(head);
 model.mounts.visible=!mounted;
 const railKey=mounted?head+':'+covered:'';
 for(const [key,group] of model.rail)group.visible=key===railKey;
 if(mounted&&!model.rail.has(railKey)){
  const group=new T.Group();group.name='headset-rail-adapter';
  const dark=mat(0x363b3c);
  for(const side of ['left','right'] as const){
   const s=side==='left'?-1:1,frame=arcFrontAccessoryFrame(head,side);
   const anchor=frame.position.clone();
   if(!covered)anchor.x-=s*.08;
   const bracket=box(group,'rail-shoe',dark,anchor.toArray(),[1.52,.94,.80]);
   bracket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(frame.right,frame.up,frame.normal));
   bar(group,'rail-drop-arm',dark,anchor.toArray(),[s*5.48,4.29,.56],.91,1.07);
  }
  model.art.add(group);model.rail.set(railKey,group);
 }
}
