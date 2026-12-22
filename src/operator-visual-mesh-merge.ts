/** Combine rigid, single-material parts after kit construction.
 * Preserves category visibility and all simulation transforms, while reducing
 * draw calls on iOS. Dynamic magazine slots and articulated limbs stay separate.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bakeGearGeometryAO,bakeGearContactAO} from './operator-baked-gear-ao.ts';
import {rememberUnmergedShadowVolumes} from './operator-baked-gear-cast.ts';
import {refineStaticReceiver} from './operator-gear-shadow-receivers.ts';

export const OPERATOR_LIGHTING_MASK_KEYS=[
 'fieldworkSelfOcclusionMask','fieldworkExternalOcclusionMask',
 'fieldworkContactBaseTone','fieldworkContactComposedTone'
] as const;
export type LightingPieceSpan={partId:string;role:string;start:number;count:number};
/** The renderer merges identical-material geometry into one draw call. UserData
 * does NOT survive mergeGeometries(), so retain each logical piece's baked
 * grayscale channels in vertex-order CPU arrays for atlas work/inspection.
 * When an indexed mesh becomes non-indexed, duplicate its mask using the
 * actual index buffer: never trust the original vertex order.
 */
export function transferLightingMasksToMerge(
 output:THREE.BufferGeometry,
 originals:readonly THREE.Mesh[],
 transformed:readonly THREE.BufferGeometry[]
):void{
 const count=output.getAttribute('position')?.count??0;
 if(!count||originals.length!==transformed.length)return;
 const partSpans:LightingPieceSpan[]=[];
 let cursor=0;
 for(let i=0;i<originals.length;i++){
  const mesh=originals[i];
  const vertices=transformed[i].getAttribute('position')?.count??0;
  partSpans.push({
   partId:String(mesh.userData.fieldworkShadowPartId??
    mesh.name??'piece-'+i),
   role:String(mesh.userData.fieldworkShadowRole??'surface'),
   start:cursor,count:vertices
  });
  cursor+=vertices;
 }
 if(cursor!==count)return;
 // Pure CPU metadata. No new vertex attributes, samplers or draw calls.
 output.userData.fieldworkLightingPartSpans=partSpans;
 for(const key of OPERATOR_LIGHTING_MASK_KEYS){
  if(!originals.some(mesh=>
   mesh.geometry.userData[key] instanceof Uint8Array))continue;
  const result=new Uint8Array(count);
  let offset=0;
  for(let i=0;i<originals.length;i++){
   const geo=originals[i].geometry;
   const sourceMask=geo.userData[key] as Uint8Array|undefined;
   const originalCount=geo.getAttribute('position')?.count??0;
   const newCount=transformed[i].getAttribute('position')?.count??0;
   if(sourceMask?.length===originalCount){
    if(newCount===originalCount)
     result.set(sourceMask,offset);
    else if(geo.index?.count===newCount)
     for(let j=0;j<newCount;j++)
      result[offset+j]=sourceMask[geo.index.getX(j)];
   }
   offset+=newCount;
  }
  output.userData[key]=result;
 }
}
/** Shared geometry-only merge. The caller retains source ownership and
 * decides whether to replace authoring meshes or borrow their render state. */
export function mergeRigidVisualGeometry(meshes:readonly THREE.Mesh[],
 transforms?:readonly THREE.Matrix4[]):THREE.BufferGeometry|null{
 const mixedIndex=meshes.some(mesh=>mesh.geometry.index===null)&&
  meshes.some(mesh=>mesh.geometry.index!==null);
 const geometryParts=meshes.map((item,i)=>{
  const source=item.geometry.clone().applyMatrix4(transforms?.[i]??item.matrix);
  if(!mixedIndex||source.index===null)return source;
  const flat=source.toNonIndexed();
  source.dispose();return flat;
 });
 const combined=mergeGeometries(geometryParts,false);
 if(combined)transferLightingMasksToMerge(combined,meshes,geometryParts);
 for(const source of geometryParts)source.dispose();
 return combined;
}
export function consolidateVisualGroup(group:THREE.Group):void{
 // Only the large, STATIC armor/rig receiver families need extra sampling.
 // Never subdivide animated garment limbs or unsupported accessories.
 if(group.name.startsWith('authored-rig-')||
   group.parent?.name.startsWith('authored-armor-'))
  refineStaticReceiver(group);
 // Bake actual neighboring-volume contact before authored panels and pouch
 // flaps are merged. One-time CPU work only; no per-frame AO traversal.
 bakeGearContactAO(group);
 rememberUnmergedShadowVolumes(group);
 // Preserve the authored shadow contract when batching cosmetic pieces.
 // In particular the lightweight helmet bands must never become large
 // shadow casters merely because another piece shares their material.
 const buckets=new Map<THREE.Material,Map<string,THREE.Mesh[]>>();
 for(const item of group.children){
  // Preserve per-mesh attribute parity in the existing iOS draw-call merge.
  if(item instanceof THREE.Mesh&&!Array.isArray(item.material))
   bakeGearGeometryAO(item.geometry,item.material);
  if(!(item instanceof THREE.Mesh)||item.children.length||
    Array.isArray(item.material)||item.userData.armorCompressible||
    item.userData.armorContactShell||item.userData.keepSeparate)continue;
  const byShadow=buckets.get(item.material)??new Map<string,THREE.Mesh[]>();
  const flags=String(Number(item.castShadow))+String(Number(item.receiveShadow));
  const bucket=byShadow.get(flags)??[];
  bucket.push(item);byShadow.set(flags,bucket);
  buckets.set(item.material,byShadow);
 }
 for(const [material,byShadow] of buckets)
 for(const [flags,meshes] of byShadow){
  if(meshes.length<2)continue;
  // Armor uses both extruded (non-indexed) and box (indexed) faces.
  // Normalize that *one-time* mismatch instead of silently forfeiting
  // batching when both kinds share a material.
  for(const item of meshes)item.updateMatrix();
  const combined=mergeRigidVisualGeometry(meshes);
  if(!combined)continue;
  for(const part of meshes){
   group.remove(part);
   part.geometry.dispose();
  }
  const mesh=new THREE.Mesh(combined,material);
  mesh.castShadow=flags[0]==='1';mesh.receiveShadow=flags[1]==='1';
  group.add(mesh);
 }
}
