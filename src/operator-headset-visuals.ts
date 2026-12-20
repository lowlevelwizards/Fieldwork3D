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
// Three readable silhouettes: open hook, broad drum, upright slab.
const hook:readonly Point[]=[
 [0,1.30,-.88],[0,1.30,.67],[0,.79,1.05],[0,-1.07,1.05],
 [0,-1.07,.04],[0,.69,.04],[0,.69,-.88]
];
const oval:readonly Point[]=[
 [0,1.91,.78],[0,1.18,1.70],[0,-1.08,1.70],[0,-1.91,.78],
 [0,-1.91,-.80],[0,-1.08,-1.70],[0,1.18,-1.70],[0,1.91,-.80]
];
const slab:readonly Point[]=[
 [0,2.02,1.54],[0,-1.54,1.54],[0,-2.08,1.01],[0,-2.08,-1.61],[0,2.02,-1.61]
];
export function createHeadsetArt(id:HeadsetId){
 const art=new T.Group();art.name='headset-art-'+id;
 const dark=mat(0x25292a),trim=mat(0x424849);
 const shell=id==='radio-hook'?dark:mat(HEADSET_COLORS.black.hex);
 const headband=new T.Group(),mounts=new T.Group();
 headband.name='headset-crown-band';mounts.name='headset-yokes';
 if(id==='radio-hook'){
  cup(art,'ear-receiver',dark,[-4.29,3.35,.49],.94,hook);
  // A short dark tab suggests the lead without a wire dangling in silhouette.
  bar(art,'lead-tab',trim,[-4.20,2.33,1.08],[-4.11,1.64,1.33],.38,.45);
 }else{
  const active=id==='active-comms',profile=active?slab:oval;
  for(const side of [-1,1]){
   cup(art,'ear-cushion',dark,[side*4.22,2.76,.20],.53,profile);
   cup(art,'ear-shell',shell,[side*(active?4.97:4.94),2.76,.20],active?1.28:1.23,
    profile.map(([,y,z])=>[0,y*.94,z*.94]));
   bar(mounts,'short-yoke',dark,[side*5.21,3.92,.72],[side*4.55,6.21,.48],
    active?.68:.81,active?.99:1.30);
  }
  const z=active?.58:.35,depth=active?1.26:1.85;
  const arch:Point[]=[[-4.51,6.06,z],[-3.61,7.72,z],[3.61,7.72,z],[4.51,6.06,z]];
  for(let i=0;i<3;i++)bar(headband,'crown-strap',dark,arch[i],arch[i+1],.65,depth);
  if(active){
   bar(art,'boom-stem',dark,[-5.42,2.43,-.74],[-5.16,1.82,-3.26],.57,.61);
   box(art,'boom-capsule',dark,[-5.05,1.82,-3.36],[.78,.75,.86]);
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
   const bracket=box(group,'rail-shoe',dark,anchor.toArray(),[1.52,.94,.66]);
   bracket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(frame.right,frame.up,frame.normal));
   bar(group,'rail-drop-arm',dark,anchor.toArray(),[s*5.43,3.65,.66],.67,.78);
  }
  model.art.add(group);model.rail.set(railKey,group);
 }
}
