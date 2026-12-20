/** Compact costume meshes in canonical head space: -Z forward, -X left. */
import * as T from 'three';
import {arcHeadsetAccessoryFrame} from './operator-helmet-field-rails.ts';
import {HEADSET_COLORS,headsetColors,headsetRailShell,type HeadsetColor,type HeadsetId} from './operator-headset-catalog.ts';
type Point=[number,number,number];
const EAR_SEAT_Z=.70; // Positive is rearward in head space.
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
// Preserve the large, flat shapes. Add geometry only where it explains the item.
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
  [-4.97,5.76],[-4.70,6.95],[-3.68,8.12],[3.68,8.12],[4.70,6.95],[4.97,5.76],
  [4.24,5.76],[3.97,6.60],[3.25,7.50],[-3.25,7.50],[-3.97,6.60],[-4.24,5.76]
 ];
 const geo=new T.ExtrudeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))),
  {depth,bevelEnabled:false,steps:1,curveSegments:1});
 geo.translate(0,0,z-depth*.5);
 const mesh=new T.Mesh(geo,material);mesh.name='crown-strap';root.add(mesh);
}
export function createHeadsetArt(id:HeadsetId){
 const art=new T.Group();art.name='headset-art-'+id;
 const dark=mat(0x25292a),rubber=mat(0x373d3c);
 const shell=mat(HEADSET_COLORS.black.hex);
 const headband=new T.Group(),mounts=new T.Group(),seat=new T.Group();
 seat.name='headset-ear-seat';seat.position.z=EAR_SEAT_Z;art.add(seat);
 headband.name='headset-crown-band';mounts.name='headset-yokes';
 if(id==='radio-hook'){
  cup(seat,'ear-hook',rubber,[-4.30,3.49,.45],.70,
   hook.map(([,y,z])=>[0,y*.90,z*.90]));
  box(seat,'ear-receiver',shell,[-4.44,2.87,1.04],[.96,1.16,1.06]);
  bar(seat,'radio-lead',dark,[-4.38,2.37,1.23],[-4.12,1.53,1.59],.34,.36);
 }else{
  const active=id==='active-comms',profile=active?slab:drum;
  for(const side of [-1,1]){
   // Show the soft pad as a single dark layer, not a decorative outline.
   cup(seat,'ear-cushion',dark,[side*4.28,2.73,.23],.83,profile);
   cup(seat,'ear-shell',shell,[side*(active?4.97:4.92),2.73,.23],active?1.26:1.16,
    profile.map(([,y,z])=>[0,y*.93,z*.94]));
   bar(mounts,'short-yoke',rubber,[side*5.08,4.31,active?.54:.24],[side*4.57,5.97,.38],
    active?.67:.76,active?.94:1.32);
  }
  crownBand(headband,dark,.40,active?1.94:2.36);
  if(active){
   // The stepped pivot and blunt mic distinguish comms from hearing protection.
   box(seat,'boom-pivot',rubber,[-5.61,2.89,-.91],[.41,.90,.93]);
   bar(seat,'boom-stem',dark,[-5.70,2.69,-1.06],[-5.44,2.06,-3.41],.43,.52);
   box(seat,'boom-capsule',rubber,[-5.38,2.03,-3.53],[.75,.68,.89]);
  }
  seat.add(headband,mounts);
 }
 return {art,shell,headband,mounts,rail:new Map<string,T.Group>()};
}
export function fitHeadsetArt(model:ReturnType<typeof createHeadsetArt>,id:HeadsetId,
 color:HeadsetColor|undefined,head:string,rail:boolean,covered:boolean){
 model.shell.color.setHex(HEADSET_COLORS[color&&headsetColors(id).includes(color)?color:'black'].hex);
 const mounted=id==='active-comms'&&rail&&headsetRailShell(head);
 model.headband.visible=!mounted&&!headsetRailShell(head);
 model.mounts.visible=!mounted;
 const railKey=mounted?head+':'+covered:'';
 for(const [key,group] of model.rail)group.visible=key===railKey;
 if(mounted&&!model.rail.has(railKey)){
  const group=new T.Group();group.name='headset-rail-adapter';
  const dark=mat(0x363b3c);
  for(const side of ['left','right'] as const){
   const s=side==='left'?-1:1,frame=arcHeadsetAccessoryFrame(head,side);
   const anchor=frame.position.clone();
   if(!covered)anchor.x-=s*.08;
   const bracket=box(group,'rail-shoe',dark,anchor.toArray(),[1.18,1.03,.62]);
   bracket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(frame.right,frame.up,frame.normal));
   bar(group,'rail-drop-arm',dark,anchor.toArray(),[s*5.39,4.08,.57+EAR_SEAT_Z],.67,.85);
  }
  model.art.add(group);model.rail.set(railKey,group);
 }
}
