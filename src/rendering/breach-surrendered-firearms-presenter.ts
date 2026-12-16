/** Render-only view of physical Session-owned surrendered firearms.
 * One stable geometry/model per world object; never invent a gun from a pose.
 * Disclosure is supplied by the caller, not by this presenter or hidden AI.
 */
import * as THREE from 'three';
import {weaponGrips} from '../breach-weapon-pose.ts';
import {GROUND_PRIMARY_HEIGHT} from '../breach-ground-action-pose.ts';
import {applyLocalIllumination} from './breach-local-illumination.ts';
import type {DroppedFirearm} from '../breach-suspect-weapons.ts';
import {buildWeaponSilhouette,clearWeaponSilhouette}
 from '../breach-weapon-geometry.ts';
import {buildWeaponAccessories} from '../breach-weapon-accessories.ts';
import {buildGlockAppearance}
 from '../weapons/geometry/glock-family-silhouettes.ts';

export class SurrenderedFirearmsPresenter{
 private readonly objects=new Map<number,THREE.Group>();
 // An item marked SECURED is no longer a loose gun on the floor. The
 // evidence tag stays in its recorded position for visual confirmation.
 private readonly tag=new THREE.MeshStandardMaterial({
  color:0xc9b481,roughness:1,metalness:0,flatShading:true});
 private readonly ink=new THREE.MeshStandardMaterial({
  color:0x23332d,roughness:1,metalness:0,flatShading:true});
 private readonly metal=new THREE.MeshStandardMaterial({
  color:0x343c40,roughness:.85,metalness:.12,flatShading:true});
 private readonly polymer=new THREE.MeshStandardMaterial({
  color:0x25262d,roughness:.98,metalness:0,flatShading:true});
 constructor(private readonly scene:THREE.Scene){}
 private create(item:DroppedFirearm):THREE.Group{
  const root=new THREE.Group();
  root.name='surrendered-firearm-'+item.id;
  root.userData.fieldworkRenderCategory='equipment';
  let model:THREE.Group;
  if(item.secondaryWeapon){
   model=buildGlockAppearance(item.secondaryWeapon);
  }else{
   model=buildWeaponSilhouette(item.weapon,this.metal,this.polymer,
     item.weaponConfiguration);
   if(item.weaponConfiguration)
     model.add(buildWeaponAccessories(item.weaponConfiguration,
       this.metal,this.polymer));
  }
  model.rotation.x=Math.PI/2;
  if(!item.secondaryWeapon)model.scale.set(weaponGrips(item.weapon,item.weaponConfiguration,'ready').lengthScale,1,1);
  else model.scale.setScalar(1);
  applyLocalIllumination(model);
  root.add(model);
  const evidence=new THREE.Group();
  evidence.name='secured-evidence-marker';
  // Fit a low, sealed evidence package to the actual dropped silhouette.
  // Bounds include the equipped accessories, but are used only for art.
  model.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model);
  const size=bounds.getSize(new THREE.Vector3());
  const w=Math.max(9,Math.min(100,size.x+4));
  const z=Math.max(8,Math.min(100,size.z+4));
  const h=item.secondaryWeapon?2.5:3.5;
  const pouch=new THREE.Mesh(new THREE.BoxGeometry(w,h,z),this.tag);
  pouch.name='evidence-pouch';
  pouch.position.y=h*.5-GROUND_PRIMARY_HEIGHT;
  const seal=new THREE.Mesh(new THREE.BoxGeometry(w,.45,1.2),this.ink);
  seal.position.set(0,h-GROUND_PRIMARY_HEIGHT+.3,z*.38);
  const label=new THREE.Mesh(new THREE.BoxGeometry(Math.min(w*.45,9),.4,Math.min(z*.5,6)),this.ink);
  label.position.set(0,h-GROUND_PRIMARY_HEIGHT+.3,0);
  evidence.add(pouch,seal,label);
  evidence.visible=false;
  applyLocalIllumination(evidence);
  root.add(evidence);
  root.position.set(item.p.x,GROUND_PRIMARY_HEIGHT,item.p.y);
  root.rotation.y=-item.heading;
  this.scene.add(root);
  this.objects.set(item.id,root);
  return root;
 }
 update(items:readonly DroppedFirearm[],
  isDisclosed:(item:DroppedFirearm)=>boolean):void{
  const retained=new Set<number>();
  for(const item of items){
   if(item.status==='retrieved')continue;
   retained.add(item.id);
   const root=this.objects.get(item.id)??this.create(item);
   root.position.set(item.p.x,GROUND_PRIMARY_HEIGHT,item.p.y);
   root.rotation.y=-item.heading;
   // Only a loose firearm presents a pickup/rearm silhouette; a secured
   // item leaves a fitted sealed evidence pouch instead.
   root.children[0].visible=item.status==='loose';
   root.children[1].visible=item.status==='secured';
   root.visible=isDisclosed(item);
  }
  for(const [id,root] of this.objects)if(!retained.has(id)){
   this.scene.remove(root);
   clearWeaponSilhouette(root);
   this.objects.delete(id);
  }
 }
 clear():void{
  for(const root of this.objects.values()){
   this.scene.remove(root);
   clearWeaponSilhouette(root);
  }
  this.objects.clear();
 }
 dispose():void{
  this.clear();
  this.metal.dispose();
  this.polymer.dispose();
  this.tag.dispose();this.ink.dispose();
 }
}
