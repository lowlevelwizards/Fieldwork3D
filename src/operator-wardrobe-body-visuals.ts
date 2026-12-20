/** Body wardrobe accents on existing articulated parts. No new bones or
 * runtime model construction. A choice toggles a small, cohesive geometry
 * family; the true hitbox, inventory and IK contacts are untouched.
 */
import * as THREE from 'three';
import {garmentBoxUV} from './operator-fabric-camo-materials.ts';
import {consolidateVisualGroup} from './operator-visual-mesh-merge.ts';
import {wardrobeItemsForSlot} from './operator-wardrobe-data.ts';
type Limb={upper:THREE.Mesh;lower:THREE.Mesh;hand?:THREE.Mesh};
type Groups=Record<string,THREE.Group[]>;
export type WardrobeBodyLayers={
 tops:Record<string,THREE.Group>;
 trousers:Groups;knees:Groups;
 wrist:Record<string,THREE.Group>;
};
const part=(p:THREE.Group,m:THREE.Material,
 x:number,y:number,z:number,w:number,h:number,d:number)=>{
 const mesh=new THREE.Mesh(garmentBoxUV(new THREE.BoxGeometry(w,h,d),w,h,d,m,x,y,z),m);
 mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;
 p.add(mesh);return mesh;
};
const group=(p:THREE.Object3D)=>{
 const g=new THREE.Group();g.visible=false;p.add(g);return g;
};
// Broad flat faces read better at the gameplay camera than small bevels.
function face(g:THREE.Group,material:THREE.Material,name:string,x:number,y:number,z:number,
 width:number,height:number,depth:number,corner=.22){
 const w=width/2,h=height/2,c=w*corner,k=h*corner;
 const outline=new THREE.Shape();
 outline.moveTo(-w+c,-h);
 for(const [u,v] of [[w-c,-h],[w,-h+k],[w,h-k],[w-c,h],[-w+c,h],[-w,h-k],[-w,-h+k]])
  outline.lineTo(u,v);
 outline.closePath();
 const geo=new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:false});
 geo.rotateY(Math.PI/2);
 const mesh=new THREE.Mesh(geo,material);mesh.name=name;
 mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
 return mesh;
}
// Four faces form a hollow band: accessory cards show a strap rather
// than a solid block where the wrist or leg would be.
function band(g:THREE.Group,m:THREE.Material,name:string,y:number,w:number,h:number,d:number,t:number){
 for(const side of [-1,1]){
  part(g,m,side*(w-t)/2,y,0,t,h,d-2*t).name=name;
  part(g,m,0,y,side*(d-t)/2,w,h,t).name=name;
 }
}
const finish=(hex:number,roughness=1)=>new THREE.MeshStandardMaterial({color:hex,roughness});
const trackWhite=finish(0xf7f7f4),padCarrier=finish(0x363835),
 padShell=finish(0x51534c,.78),watchCase=finish(0x4c4d49,.57),
 dial=finish(0x222522,.55),watchMark=finish(0xd7d7c8,.65),navScreen=finish(0x95a591,.69);
export function createWardrobeBodyLayers(chest:THREE.Group,
 legs:readonly Limb[],arms:readonly Limb[],
 cloth:THREE.Material,trousersMaterial:THREE.Material,
 _accent:THREE.Material,dark:THREE.Material):WardrobeBodyLayers{
 // Legacy cuboid upper-body accents are deleted, not hidden.
 // Approved BDU / ACU actual torso and sleeves live in field-blouse-prototypes.
 void cloth;
 const tops:Record<string,THREE.Group>={};
 for(const item of wardrobeItemsForSlot('top'))
  tops[item.id]=group(chest);
 const legAccents:Groups={},kneePads:Groups={};
 for(const item of wardrobeItemsForSlot('trousers')){
  legAccents[item.id]=legs.flatMap(leg=>{
   const g=group(leg.upper);
   // Civilian cuts use the existing solid leg foundation, not a second
   // military trouser shell. Only large silhouette-defining accents.
   if(item.id==='cargo-shorts'){
    // Knee-length cloth uses the existing full upper-leg segment. A single
    // broad cargo pocket and hem make the cut readable at gameplay scale.
    part(g,trousersMaterial,2.65,-.08,0,.85,.38,3.1).name='cargo-shorts:pocket';
    part(g,trousersMaterial,3.08,.08,0,.28,.12,3.2).name='cargo-shorts:flap';
    part(g,trousersMaterial,0,.43,0,5.0,.10,5.0).name='cargo-shorts:hem';
   }else if(item.id==='civilian-cargo'){
    part(g,trousersMaterial,2.65,-.05,0,.85,.48,3.1);
    part(g,trousersMaterial,3.1,.17,0,.28,.14,3.25);
   }else if(item.id==='jeans'){
    part(g,trousersMaterial,2.4,-.34,0,.28,.26,2.6);
   }else if(item.id==='track-pants'){
    // Anatomical frame makes +X the outside of either leg.
    const shin=group(leg.lower);
    part(g,trackWhite,2.36,0,0,.11,1,.62).name='track:outer-thigh-stripe';
    part(shin,trackWhite,2.01,-.006,0,.11,.99,.57).name='track:outer-shin-stripe';
    return [g,shin];
   }
   return [g];
  });
 }
 for(const item of wardrobeItemsForSlot('knees')){
  kneePads[item.id]=legs.map((leg,i)=>{
   const g=group(leg.lower);
   if(item.id!=='knee-none'){
    band(g,dark,'knee:strap-upper',-.29,4.60,.10,4.91,.26);
    band(g,dark,'knee:strap-lower',-.10,4.56,.10,4.87,.26);
    // Local Z changes sign between left/right IK legs. Mirror the cap onto
    // the front of the knee, never the outer face used for cargo pockets.
    const mount=new THREE.Group();mount.rotation.y=i===0?Math.PI/2:-Math.PI/2;g.add(mount);
    face(mount,padCarrier,'knee:pad-carrier',2.10,-.335,0,3.83,.36,.51,.28);
    face(mount,padShell,'knee:molded-cap',2.58,-.352,0,3.25,.27,.48,.34);
   }
   return g;
  });
 }
 const wrist:Record<string,THREE.Group>={};
 for(const item of wardrobeItemsForSlot('wrist')){
  const g=group(arms[0].lower);wrist[item.id]=g;
  if(item.id==='watch'){
   band(g,dark,'watch:strap',.322,3.95,.175,3.96,.28);
   face(g,watchCase,'watch:case',1.92,.32,0,2.56,.29,.58,.58);
   face(g,dial,'watch:dial',2.49,.32,0,2.05,.217,.05,.56);
   part(g,watchMark,2.551,.352,0,.02,.083,.13).name='watch:minute-hand';
   part(g,watchMark,2.554,.32,-.26,.02,.018,.52).name='watch:hour-hand';
  }else if(item.id==='wrist-nav'){
   band(g,dark,'wrist-nav:strap',.29,3.95,.21,4,.28);
   part(g,watchCase,2.19,.29,0,.72,.35,3.05).name='wrist-nav:case';
   part(g,navScreen,2.565,.30,0,.04,.227,2.49).name='wrist-nav:screen';
   part(g,dial,2.567,.154,0,.042,.039,.50).name='wrist-nav:button';
  }
 }
 for(const groupList of [Object.values(tops),...Object.values(legAccents),
  ...Object.values(kneePads),Object.values(wrist)])
  for(const g of groupList)consolidateVisualGroup(g);
 return {tops,trousers:legAccents,knees:kneePads,wrist};
}
export function updateWardrobeBodyLayers(v:WardrobeBodyLayers,
 top:string,trousers:string,knee:string,wrist:string){
 for(const [id,g] of Object.entries(v.tops))g.visible=id===top;
 for(const [id,groups] of Object.entries(v.trousers))
  for(const g of groups)g.visible=id===trousers;
 for(const [id,groups] of Object.entries(v.knees))
  for(const g of groups)g.visible=id===knee;
 for(const [id,g] of Object.entries(v.wrist))g.visible=id===wrist;
}
