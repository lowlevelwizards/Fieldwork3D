/** Gallery thumbnails are renders of the SAME actual weapon geometry.
 * A single reused WebGL context handles both card and hero snapshots.
 * No separate, misleading illustration assets or per-card WebGL renderers.
 */
import * as THREE from 'three';
import {WEAPON_ACCESSORY_STEEL,WEAPON_ACCESSORY_POLYMER} from '../weapons/geometry/weapon-visual-palette.ts';
import {addArsenalInspectionLighting} from './inspection-lighting.ts';
import {configureGraphicRendererOutput} from '../rendering/graphic-lighting-profile.ts';
import {buildWeaponSilhouette,clearWeaponSilhouette} from '../breach-weapon-geometry.ts';
import {buildWeaponAccessories} from '../breach-weapon-accessories.ts';
import {weaponVisualLayout} from '../weapons/geometry/weapon-visual-layout.ts';
import {workbenchFitDistance} from '../weapons/geometry/weapon-workbench-camera-fit.ts';
import {arsenalRecipeToLegacy,arsenalRecipeVisualKey,type ArsenalRecipeV2} from './recipes.ts';
import {readStudioThumbnail,rememberStudioThumbnail} from '../studio/thumbnail-cache.ts';
import {ArsenalWeaponGeometryPool} from './weapon-geometry-pool.ts';
import {compileArsenalRigidPartSiblings} from './weapon-part-batching.ts';

export class ArsenalThumbnailer{
 private renderer:THREE.WebGLRenderer|null=null;
 private readonly scene=new THREE.Scene();
 private readonly camera=new THREE.PerspectiveCamera(37,2.4,.1,300);
 private readonly steel=WEAPON_ACCESSORY_STEEL;
 private readonly dark=WEAPON_ACCESSORY_POLYMER;
 private readonly cache=new Map<string,string>();
 private readonly geometryPool=new ArsenalWeaponGeometryPool();
 private readonly bakeParts=new URLSearchParams(location.search)
  .get('e627PartBake')==='1';
 private readonly poolEnabled=this.bakeParts||
  new URLSearchParams(location.search).get('e626Weapon')==='1';
 private unavailable=false;
 constructor(){
  addArsenalInspectionLighting(this.scene);
 }
 render(recipe:ArsenalRecipeV2,size:'card'|'hero'='card'):string|undefined{
  const id=JSON.stringify([arsenalRecipeVisualKey(recipe),size]);
  const cached=readStudioThumbnail(this.cache,id);if(cached!==undefined)return cached;
  const config=arsenalRecipeToLegacy(recipe);
  if(!config||this.unavailable)return undefined;
  let body:THREE.Group|null=null,extras:THREE.Group|null=null,gun:THREE.Group|null=null;
  try{
   if(!this.renderer){
    this.renderer=new THREE.WebGLRenderer({alpha:false,antialias:false,
     preserveDrawingBuffer:true,powerPreference:'low-power'});
    configureGraphicRendererOutput(this.renderer);
   this.renderer.setPixelRatio(1);
   }
   const width=size==='hero'?900:400,height=size==='hero'?350:160;
   this.renderer.setSize(width,height,false);
   this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
   body=buildWeaponSilhouette(config.weapon,this.steel,this.dark,config);
   if(this.poolEnabled){
    const stats=this.geometryPool.adopt(body);
    document.body.dataset.e626GalleryHits=String(stats.hits);
    document.body.dataset.e626GalleryGeometries=String(stats.geometries);
   }
   if(this.bakeParts){
    const baked=compileArsenalRigidPartSiblings(body);
    document.body.dataset.e627GalleryAvoided=String(baked.avoidedDraws);
   }
   extras=buildWeaponAccessories(config,this.steel,this.dark);
   gun=new THREE.Group();
   gun.add(body,extras);
   gun.scale.x=weaponVisualLayout(config).longitudinalScale;
   this.scene.add(gun);gun.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(gun);
   const center=bounds.getCenter(new THREE.Vector3());
   const distance=workbenchFitDistance(bounds,width,height,37,.72,
    config.build?.parts.receiver==='hk-mp5k-stockless');
   this.camera.position.set(center.x,center.y,distance);
   this.camera.lookAt(center);this.camera.updateProjectionMatrix();
   this.renderer.render(this.scene,this.camera);
   const encoded=this.renderer.domElement.toDataURL('image/webp',.74);
   // Bounded per-view LRU: avoid a full cache flush at the 102nd card.
   rememberStudioThumbnail(this.cache,id,encoded,101);
   return encoded;
  }catch{
   this.unavailable=true;
   return undefined;
  }finally{
   // Release every geometry lease even when the GPU readback fails.
   if(gun)this.scene.remove(gun);
   if(body){
    if(this.poolEnabled)this.geometryPool.release(body);
    else clearWeaponSilhouette(body);
   }
   if(extras)clearWeaponSilhouette(extras);
  }
 }
 dispose(){
  this.renderer?.dispose();this.renderer?.forceContextLoss();this.renderer=null;
  // Finish materials belong to the registry, buffers to this viewer.
  this.geometryPool.clear();this.cache.clear();
 }
}
