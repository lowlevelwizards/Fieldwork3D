/** VA2: deterministic item-shot composition. A model must fit the entire
 * viewport; category presets only change the angle and final aspect ratio.
 * No gameplay or wardrobe silhouettes are created here.
 */
import * as THREE from 'three';
export type ArmoryShotCategory=
 'operator'|'weapon'|'sidearm'|'headset'|'head'|'armor'|'rig'|'belt'|'backpack'|'small'|'top'|'legs'|'feet';
export function armoryShotPreset(category:ArmoryShotCategory){
 switch(category){
  case 'operator':
   return {width:160,height:224,direction:new THREE.Vector3(1,.12,.76).normalize()};
  case 'weapon':
   return {width:320,height:176,direction:new THREE.Vector3(.12,.14,1).normalize()};
  case 'sidearm':
   return {width:256,height:224,direction:new THREE.Vector3(.12,.14,1).normalize()};
  case 'headset':
   return {width:232,height:212,direction:new THREE.Vector3(.38,.12,-1).normalize()};
  case 'head':
   return {width:232,height:212,direction:new THREE.Vector3(1,.18,.76).normalize()};
  case 'armor':case 'rig':
   return {width:256,height:216,direction:new THREE.Vector3(1,.2,.75).normalize()};
  case 'belt':
   return {width:256,height:204,direction:new THREE.Vector3(.9,.63,.82).normalize()};
  case 'backpack':
   return {width:236,height:212,direction:new THREE.Vector3(-1,.22,.8).normalize()};
  case 'top':
   return {width:256,height:224,direction:new THREE.Vector3(.85,.12,1).normalize()};
  case 'legs':
   return {width:212,height:256,direction:new THREE.Vector3(.83,.1,1).normalize()};
  case 'feet':
   return {width:256,height:200,direction:new THREE.Vector3(.9,.28,1).normalize()};
  default:
   return {width:212,height:212,direction:new THREE.Vector3(.83,.35,1).normalize()};
 }
}
/** Project all 8 corners onto the camera's view plane, so long guns, tall
 * antennae and side-mounted packs always fit regardless of their orientation.
 */
export function frameArmoryObject(bounds:THREE.Box3,
 category:ArmoryShotCategory,fovDegrees=34){
 const preset=armoryShotPreset(category);
 const center=bounds.getCenter(new THREE.Vector3());
 const forward=preset.direction;
 const right=new THREE.Vector3().crossVectors(
  new THREE.Vector3(0,1,0),forward).normalize();
 const up=new THREE.Vector3().crossVectors(forward,right).normalize();
 let halfX=0,halfY=0,halfDepth=0;
 const corner=new THREE.Vector3();
 for(let a=0;a<8;a++){
  corner.set((a&1)?bounds.max.x:bounds.min.x,
   (a&2)?bounds.max.y:bounds.min.y,
   (a&4)?bounds.max.z:bounds.min.z).sub(center);
  halfX=Math.max(halfX,Math.abs(corner.dot(right)));
  halfY=Math.max(halfY,Math.abs(corner.dot(up)));
  halfDepth=Math.max(halfDepth,Math.abs(corner.dot(forward)));
 }
 const vtan=Math.tan(fovDegrees*Math.PI/360);
 const htan=vtan*(preset.width/preset.height);
 const distance=Math.max(halfX/htan,halfY/vtan,1)*1.12+
  halfDepth+.8;
 return {center,position:center.clone().addScaledVector(forward,distance),
  width:preset.width,height:preset.height,distance};
}

/** SR8: ignore hidden alternative equipment when fitting a catalog shot. */
export function visibleArmoryBounds(root:THREE.Object3D):THREE.Box3{
 root.updateWorldMatrix(true,true);
 const bounds=new THREE.Box3(),part=new THREE.Box3();
 root.traverseVisible(node=>{
  if(!(node instanceof THREE.Mesh))return;
  const geometry=node.geometry;if(!geometry.boundingBox)geometry.computeBoundingBox();
  if(geometry.boundingBox&&!geometry.boundingBox.isEmpty())bounds.union(part.copy(geometry.boundingBox).applyMatrix4(node.matrixWorld));
 });
 return bounds;
}
/** Orthographic card framing is independent of model depth and viewport size. */
export function frameStudioArmoryObject(bounds:THREE.Box3,category:ArmoryShotCategory){
 const preset=armoryShotPreset(category),center=bounds.getCenter(new THREE.Vector3());
 const width=category==='operator'?160:category==='weapon'?320:256,height=category==='weapon'?180:224;
 // Studio weapons use the canonical authored +X muzzle axis, with a
 // shallow forward three-quarter angle; legacy side-profile shots stay intact.
 const forward=category==='weapon'?new THREE.Vector3(.43,.16,1).normalize():category==='sidearm'?new THREE.Vector3(.30,.16,1).normalize():preset.direction;
 const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),forward).normalize();
 const up=new THREE.Vector3().crossVectors(forward,right).normalize();
 const half=bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
 const extent=(v:THREE.Vector3)=>Math.abs(v.x)*half.x+Math.abs(v.y)*half.y+Math.abs(v.z)*half.z;
 const halfHeight=Math.max(.05,extent(up),extent(right)*height/width)*1.12;
 return {center,position:center.clone().addScaledVector(forward,Math.max(30,extent(forward)+10)),
  width,height,halfHeight,halfWidth:halfHeight*width/height};
}

/** Neutral camera-relative catalog lighting, independent of the gear's position
 * in the operator rig. All directional lights aim at the actual item center. */
export function studioCatalogLightPositions(center:THREE.Vector3,cameraPosition:THREE.Vector3){
 const forward=cameraPosition.clone().sub(center).normalize();
 const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),forward).normalize();
 return {key:center.clone().addScaledVector(forward,55).addScaledVector(right,-32).add(new THREE.Vector3(0,55,0)),
  fill:center.clone().addScaledVector(forward,35).addScaledVector(right,48).add(new THREE.Vector3(0,18,0))};
}
