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
const oval:readonly Point[]=[[0,1.69,.55],[0,1.15,1.22],[0,-.85,1.27],[0,-1.63,.51],[0,-1.63,-.57],[0,-.86,-1.3],[0,1.06,-1.18],[0,1.69,-.55]];
const slab:readonly Point[]=[[0,1.89,1.25],[0,-.75,1.25],[0,-.75,.82],[0,-1.91,.82],[0,-1.91,-1.24],[0,1.89,-1.24]];
export function createHeadsetArt(id:HeadsetId){
 const art=new T.Group();art.name='headset-art-'+id;
 const dark=mat(0x25292a),trim=mat(0x424849);
 const shell=id==='radio-hook'?dark:mat(HEADSET_COLORS.black.hex);
 const headband=new T.Group(),mounts=new T.Group();
 headband.name='headset-crown-band';mounts.name='headset-yokes';
 if(id==='radio-hook'){
  box(art,'ear-receiver',dark,[-4.08,2.96,.95],[.54,1.27,.80]);
  bar(art,'hook-back',trim,[-4.15,3.08,1.17],[-4.25,4.23,1.09],.27);
  bar(art,'hook-top',trim,[-4.25,4.23,1.09],[-4.31,4.49,.38],.27);
  bar(art,'hook-front',trim,[-4.31,4.49,.38],[-4.30,3.87,.06],.27);
  bar(art,'cable',dark,[-4.05,2.45,1.19],[-3.97,1.18,1.64],.17);
  bar(art,'cable-to-collar',dark,[-3.97,1.18,1.64],[-3.05,.08,1.69],.17);
 }else{
  const active=id==='active-comms',profile=active?slab:oval;
  for(const side of [-1,1]){
   cup(art,'ear-cushion',dark,[side*4.11,2.79,.24],.34,profile);
   cup(art,'ear-shell',shell,[side*(active?4.72:4.64),2.79,.24],active?.98:.84,
    profile.map(([,y,z])=>[0,y*.91,z*.91]));
   if(active)box(art,'microphone-block',trim,[side*5.24,3.71,-.57],[.16,.58,.63]);
   bar(mounts,'short-yoke',trim,[side*5.15,3.52,.76],[side*4.35,5.98,.53],.33);
  }
  const z=active?.63:.37,depth=active?.69:1.29;
  const arch:Point[]=[[-4.33,5.74,z],[-3.62,7.32,z],[3.62,7.32,z],[4.33,5.74,z]];
  for(let i=0;i<3;i++)bar(headband,'crown-strap',dark,arch[i],arch[i+1],.40,depth);
  if(active){
   bar(art,'boom-stem',dark,[-5.14,2.30,-.64],[-5.06,1.47,-3.38],.32);
   bar(art,'boom-elbow',dark,[-5.06,1.47,-3.38],[-4.34,1.46,-4.04],.31);
   box(art,'boom-capsule',trim,[-4.17,1.46,-4.13],[.64,.62,.67]);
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
   const bracket=box(group,'rail-shoe',dark,anchor.toArray(),[.48,.80,1.30]);
   bracket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(frame.normal,frame.up,frame.right.clone().negate()));
   bar(group,'rail-drop-arm',dark,anchor.toArray(),[s*5.32,3.31,.60],.41,.54);
  }
  model.art.add(group);model.rail.set(railKey,group);
 }
}
