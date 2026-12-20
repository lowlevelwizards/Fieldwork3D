/** Isolated, posed garment thumbnail assembly. Borrow geometry/materials;
 * never own or dispose the actual rig's resources. */
import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {LoadoutSlot} from './equipment-loadouts.ts';
import type {resolvedWardrobe} from './operator-wardrobe-data.ts';

type Looks=ReturnType<typeof resolvedWardrobe>;
type Root={object:THREE.Object3D;deep?:boolean};
function visible(object:THREE.Object3D){
 for(let node:THREE.Object3D|null=object;node;node=node.parent)if(!node.visible)return false;
 return true;
}
/** Flatten only visible meshes to world-space transforms. Inactive variant
 * children and unrelated gear must not contaminate framing or the image. */
export function assembleVisibleThumbnail(roots:readonly Root[]):THREE.Group|null{
 const group=new THREE.Group(),seen=new Set<THREE.Object3D>();
 const add=(object:THREE.Object3D)=>{
  if(seen.has(object)||!(object instanceof THREE.Mesh)||!visible(object))return;
  if(!object.geometry.getAttribute('position')?.count)return;
  const materials=Array.isArray(object.material)?object.material:[object.material];
  if(materials.every(m=>!m.visible))return;
  seen.add(object);object.updateWorldMatrix(true,false);
  const copy=object.clone(false);copy.matrixAutoUpdate=false;copy.matrix.copy(object.matrixWorld);
  group.add(copy);
 };
 for(const {object,deep=true} of roots){
  if(!visible(object))continue;
  if(deep)object.traverseVisible(add);else add(object);
 }
 return group.children.length?group:null;
}
export function wardrobeGarmentThumbnail(rig:OperatorRig,slot:LoadoutSlot,looks:Looks,includeBoots=false,mannequin=false):THREE.Group|null{
 const v=rig.visualKit;
 let roots:Root[]=[];
 const all=(objects:readonly THREE.Object3D[])=>objects.map(object=>({object}));
 if(slot==='top'){
  const top=looks.top;
  const blouse=top==='bdu-shirt'||top==='acu-shirt'?v.fieldBlouses[top]:null;
  const outer=top==='combat-shirt'||top==='smock-jacket'||top==='gorka-jacket'?v.newUpper.cuts[top]:null;
  const casual=top==='t-shirt'||top==='button-up-shirt'||top==='polo-shirt'||top==='tank-top'||top==='hoodie'||top==='casual-jacket'?v.casualShirts.cuts[top]:null;
  const model=blouse??outer??casual;
  if(model){
   roots=all([model.torso,...model.upper,...model.lower,...model.cuffedLower,...model.rolledUpper]);
   // Blouses are detail overlays on the real fabric torso. The upper
   // garment families also use articulated base sleeves, not full shells.
   if(blouse||casual)roots.unshift({object:v.baseTorso,deep:false});
   if(blouse)roots.push(...all(blouse.cuffed));
   for(const arm of rig.arms)for(const segment of [arm.upper,arm.lower])
    if(mannequin||segment.material!==rig.skinMaterial)roots.push({object:segment,deep:false});
  }
  else roots=[{object:v.baseTorso,deep:false},...rig.arms.flatMap(arm=>[arm.upper,arm.lower].filter(segment=>mannequin||segment.material!==rig.skinMaterial).map(object=>({object,deep:false})))];
 }else if(slot==='legs'){
  const cut=looks.trousers;
  if(cut==='bdu-trousers'||cut==='acu-trousers'||cut==='gorka-trousers'){
   const model=v.fieldTrousers[cut];roots=[...rig.feet.flatMap(leg=>[{object:leg.upper,deep:false},{object:leg.lower,deep:false}]),...all([...model.thigh,...model.unbloused,...model.bloused,...model.cuffed])];
  }else roots=[...rig.feet.flatMap(leg=>[{object:leg.upper,deep:false},{object:leg.lower,deep:false}]),...all(v.wardrobeBody.trousers[cut]??[])];
  if(includeBoots||mannequin)for(const models of v.footwear.models){const boot=models[v.footwear.active];if(boot)roots.push(...all([boot.foot,boot.shaft]));}
 }else if(slot==='feet'){
  const model=v.footwear.models[0]?.[v.footwear.active];
  if(model)roots=all([model.foot,model.shaft]);
  if(mannequin&&rig.feet[0])roots.unshift({object:rig.feet[0].lower,deep:false});
 }else if(slot==='hands'){
  const glove=rig.gloveCovers.find(visible);
  if(glove)roots=all([glove]);
  else if(rig.arms[0])roots=[{object:rig.arms[0].hand,deep:false}];
  if(mannequin&&rig.arms[0])roots.push({object:rig.arms[0].lower,deep:false});
 }
 return assembleVisibleThumbnail(roots);
}

/** Cosmetic accessory thumbnails show only the effective visible model. */
export type CosmeticThumbnailSlot='facewear'|'eyewear'|'headset'|'knees'|'wrist';
export function isCosmeticThumbnailSlot(slot:string):slot is CosmeticThumbnailSlot{
 return ['facewear','eyewear','headset','knees','wrist'].includes(slot);
}
export function wardrobeAccessoryThumbnail(rig:OperatorRig,slot:CosmeticThumbnailSlot,id:string):THREE.Group|null{
 const v=rig.visualKit;
 const objects:(THREE.Object3D|undefined)[]=slot==='knees'?v.wardrobeBody.knees[id]??[]:
  slot==='wrist'?[v.wardrobeBody.wrist[id]]:[v.wardrobeHead[slot][id]];
 // The shemagh drape is mounted on the torso, outside the head accessory
 // subtree. The visible-assembly helper chooses the full or compact drape.
 if(slot==='facewear'&&id==='shemagh')objects.push(v.wardrobeHead.shemaghChest,v.wardrobeHead.shemaghCompactChest);
 return assembleVisibleThumbnail(objects.filter(object=>!!object).map(object=>({object})));
}

/** Compose an isolated worn gear card with only the intended body region.
 * The caller supplies the detached, already posed rig; no live transforms or
 * unrelated equipped items are included. Existing extracted meshes keep their
 * world transforms, while base-body meshes provide silhouette context. */
export function wardrobeGearMannequin(rig:OperatorRig,slot:LoadoutSlot,gear:THREE.Object3D):THREE.Group|null{
 const roots:Root[]=[{object:gear}];
 if(slot==='head'){
  for(const child of rig.head.children)if(child instanceof THREE.Mesh&&(child.material===rig.faceSkinMaterial||child.material===rig.skinMaterial||child.material===rig.neckSkinMaterial))roots.push({object:child,deep:false});
 }else if(slot==='armor'||slot==='rig'||slot==='backpack'){
  roots.push({object:rig.visualKit.baseTorso,deep:false});
  for(const arm of rig.arms)roots.push({object:arm.upper,deep:false});
 }else if(slot==='belt'){
  roots.push({object:rig.visualKit.baseTorso,deep:false});
  for(const leg of rig.feet)roots.push({object:leg.upper,deep:false});
 }
 return assembleVisibleThumbnail(roots);
}
