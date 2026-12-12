import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CampaignKitPreview} from '../src/equipment-preview.ts';
import {createEquipmentWorkspace} from '../src/ui/equipment-workspace.ts';
import {ArsenalViewport} from '../src/arsenal/viewport.ts';
import {arsenalRecipeVisualKey,arsenalRecipeFromLegacy} from '../src/arsenal/recipes.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,readWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {clearWeaponSilhouette} from '../src/breach-weapon-geometry.ts';
import {rememberStudioThumbnail,readStudioThumbnail} from '../src/studio/thumbnail-cache.ts';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve};};
test('D1 actual serialized preview method rejects obsolete queued and in-flight work',async()=>{
 const pending=deferred();let valid=true;const calls=[];
 const preview={renderer:{},thumbnailRevision:0,chromeOwner:'campaign',thumbnailReadbackTail:Promise.resolve(),
  captureModelThumbnail(target){calls.push(target);return target==='first'?pending.promise:'new-image';}};
 const render=CampaignKitPreview.prototype.renderModelThumbnailAsync.bind(preview);
 const first=render('first',()=>valid),obsolete=render('old',()=>valid);
 await Promise.resolve();assert.deepEqual(calls,['first']);
 valid=false;const current=render('new',()=>true);
 pending.resolve('old-image');
 assert.equal(await first,null);assert.equal(await obsolete,null);
 assert.equal(await current,'new-image');assert.deepEqual(calls,['first','new']);
});
test('D2/D3 actual workspace invalidates independent tile and retired gallery provider',async()=>{
 const work=createEquipmentWorkspace({createGallery:options=>({options,dispose(){}})});
 let tileCurrent=true,captured=null,invocations=0;
 const gallery=work.mountGallery('rook',{renderModel:(slot,id,valid)=>{
  invocations++;captured=valid;return 'data';
 }});
 assert.equal(gallery.options.renderModel('head','helmet',()=>tileCurrent),'data');
 assert.equal(captured(),true);tileCurrent=false;assert.equal(captured(),false);
 assert.equal(gallery.options.renderModel('head','old',()=>tileCurrent),null);
 tileCurrent=true;assert.equal(captured(),true);work.retireGallery();
 assert.equal(captured(),false);assert.equal(gallery.options.renderModel('head','retired'),null);
 assert.equal(invocations,1);
});
const normal=()=>selectWeaponFamilyPreset(initialWeaponConfiguration('rifle'),'g36-service');
test('D2/D6 exact thumbnail identity distinguishes folding and mount positions, not record order or origin label',()=>{
 const config=normal(),recipe=arsenalRecipeFromLegacy(config);
 const folded=arsenalRecipeFromLegacy(readWeaponConfiguration({...config,stockPosition:'folded'},config.weapon));
 assert.notEqual(arsenalRecipeVisualKey(recipe),arsenalRecipeVisualKey(folded));
 const reordered={...recipe,sourcePresetId:'different-metadata',
  parts:Object.fromEntries(Object.entries(recipe.parts).reverse()),
  accessories:Object.fromEntries(Object.entries(recipe.accessories).reverse())};
 assert.equal(arsenalRecipeVisualKey(recipe),arsenalRecipeVisualKey(reordered));
 const mounted={...recipe,mountSelections:{optic:{attachmentId:'optic-x',ownerPartId:'receiver-x',surfaceId:'rail-x',face:'top',standard:'picatinny',position:.2}}};
 const moved=structuredClone(mounted);moved.mountSelections.optic.position=.8;
 assert.notEqual(arsenalRecipeVisualKey(mounted),arsenalRecipeVisualKey(moved));
});
test('D4 actual viewport method preserves identical rig and selection while applying original view reset',()=>{
 const config=normal(),recipe=arsenalRecipeFromLegacy(config);
 const body=new THREE.Group(),attachments=new THREE.Group(),model=new THREE.Group();
 const material=new THREE.MeshBasicMaterial(),geometry=new THREE.BoxGeometry(30,4,4);
 body.add(new THREE.Mesh(geometry,material));model.add(body,attachments);
 const fake={disposed:false,body,attachments,model,config,
  canvas:{getBoundingClientRect:()=>({width:400,height:200})},
  fitDistance:55,distance:75,yaw:.4,pitch:.2,selected:'receiver',
  clearParts(){throw Error('identical recipe rebuilt')},
  rebuildSocketDots(){throw Error('identical recipe rebuilt dots')},
  setSelectedSlot(slot){assert.equal(slot,'receiver');}};
 assert.equal(ArsenalViewport.prototype.setRecipe.call(fake,recipe,false),true);
 assert.equal(fake.body,body);assert.equal(fake.distance,fake.fitDistance);
 assert.equal(fake.yaw,.12);assert.equal(fake.pitch,.12);
 fake.disposed=true;assert.equal(ArsenalViewport.prototype.setRecipe.call(fake,recipe),false);
 geometry.dispose();material.dispose();
});
test('D5 owned weapon/attachment geometry and instance storage retire once without palette disposal',()=>{
 const root=new THREE.Group(),geo=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshBasicMaterial();
 const instance=new THREE.InstancedMesh(geo,mat,2);
 root.add(new THREE.Mesh(geo,mat),new THREE.Mesh(geo,mat),instance);
 let g=0,m=0,i=0;geo.addEventListener('dispose',()=>g++);mat.addEventListener('dispose',()=>m++);
 instance.addEventListener('dispose',()=>i++);
 clearWeaponSilhouette(root);clearWeaponSilhouette(root);
 assert.equal(g,1);assert.equal(m,0);assert.equal(i,1);assert.equal(root.children.length,0);
 mat.dispose();
});
test('D6 bounded LRU retains recent card instead of clearing all thumbnails',()=>{
 const cache=new Map();rememberStudioThumbnail(cache,'first','1',2);
 rememberStudioThumbnail(cache,'second','2',2);assert.equal(readStudioThumbnail(cache,'first'),'1');
 rememberStudioThumbnail(cache,'third','3',2);assert.deepEqual([...cache.keys()],['first','third']);
});
