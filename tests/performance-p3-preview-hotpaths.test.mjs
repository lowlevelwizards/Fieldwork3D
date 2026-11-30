import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=(name)=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');

test('mobile inspection draws its real selected dot but skips hidden 3D hotspot bounds',()=>{
 const code=src('equipment-preview.ts');
 const method=code.slice(code.indexOf(' private syncHotspots():void{'),
  code.indexOf(' private tapEquipmentAt('));
 assert.ok(method.startsWith(' private syncHotspots():void{'));
 const phone=method.indexOf('if(this.host.clientWidth<=620)');
 const deep=method.indexOf('this.rig.root.updateWorldMatrix(true,true)');
 assert.ok(phone>=0&&phone<deep,'phone path must branch before rig traversal');
 assert.match(method.slice(phone,deep),/this\.syncSelectionDot\(\)/);
 assert.match(method.slice(phone,deep),/this\.hotspotButtons\.values\(\)/);
 assert.match(method.slice(phone,deep),/return;/);
 assert.match(method.slice(deep),/new THREE\.Box3\(\)\.setFromObject/);
});

test('equipment thumbnail capture reuses one GPU target and restores live framebuffer',()=>{
 const code=src('equipment-preview.ts');
 const capture=code.slice(code.indexOf(' renderModelThumbnail('),
  code.indexOf(' private previewGearMesh('));
 assert.match(code,/private thumbnailTarget:THREE\.WebGLRenderTarget\|null=null/);
 assert.match(capture,/let targetBuffer=asyncReadback\?this\.thumbnailAsyncTarget:this\.thumbnailTarget/);
 assert.match(capture,/else this\.thumbnailTarget=targetBuffer/);
 assert.match(capture,/targetBuffer\.setSize\(shot\.width,shot\.height\)/);
 assert.match(capture,/if\(!pixels\|\|pixels\.length!==byteLength\)pixels=new Uint8Array/);
 assert.match(capture,/if\(!this\.thumbnailCanvas\)/);
 assert.match(capture,/finally\{[\s\S]*?this\.renderer\.setRenderTarget\(previousTarget\)/);
 assert.doesNotMatch(capture,/targetBuffer\.dispose\(\)/);
 assert.match(code,/this\.thumbnailTarget\?\.dispose\(\)/);
 assert.match(code,/this\.thumbnailCanvas=null/);
});

test('arsenal delegates thumbnail invalidation and hero priority to shared queue',()=>{
 const code=src('arsenal/gallery-main.ts');
 const queue=src('arsenal/preview-job-queue.ts');
 assert.match(code,/const previewQueue=createArsenalPreviewQueue\(\)/);
 assert.match(code,/previewQueue\.enqueue\(host,task,hero\)/);
 assert.match(code,/previewQueue\.pruneDetached\(\)/);
 assert.match(code,/previewQueue\.dispose\(\)/);
 assert.match(code,/\},size==='hero'\)/);
 assert.match(queue,/const revisions=new WeakMap<HTMLElement,number>\(\)/);
 assert.match(queue,/pending\[i\]\.host===host/);
 assert.match(queue,/host\.isConnected&&revisions\.get\(host\)===revision/);
 assert.match(queue,/if\(priority\)pending\.unshift\(job\)/);
 assert.match(queue,/if\(!pending\[i\]\.host\.isConnected\)pending\.splice\(i,1\)/);
});

test('secondary inspector coalesces pointer renders and only resizes on change',()=>{
 const code=src('arsenal/glock-viewport.ts');
 assert.match(code,/if\(width!==this\.renderedWidth\|\|height!==this\.renderedHeight\)/);
 assert.match(code,/if\(this\.disposed\|\|this\.frameId!==null\)return/);
 assert.match(code,/this\.frameId=requestAnimationFrame/);
 assert.match(code,/if\(this\.frameId!==null\)cancelAnimationFrame\(this\.frameId\)/);
 assert.match(code,/this\.frameId=null;this\.observer\.disconnect\(\)/);
});

test('Studio pauses its idle scheduler on hidden tabs and releases the visibility listener',()=>{
 const code=src('equipment-preview.ts');
 const visibility=code.slice(code.indexOf('private readonly studioVisibilityChange='),code.indexOf(' private renderedWidth='));
 assert.match(visibility,/if\(document\.hidden\)\{this\.stopInspectionIdle\(\);/);
 assert.match(visibility,/this\.studioPoseMotion=null;this\.studioPendingFeedback=null;/);
 assert.match(visibility,/else\{[^}]*this\.repaintInspectionPose\(\);this\.startInspectionIdle\(\);\}/);
 const stop=code.slice(code.indexOf(' private stopInspectionIdle()'),code.indexOf(' private repaintInspectionPose()'));
 assert.match(stop,/this\.cancelStudioVisualAction\(false\)/);
 assert.match(stop,/cancelAnimationFrame\(this\.idleFrame\)/);
 assert.match(code,/document\.addEventListener\('visibilitychange',this\.studioVisibilityChange\)/);
 assert.match(code,/document\.removeEventListener\('visibilitychange',this\.studioVisibilityChange\)/);
 assert.match(code,/this\.studioBounds\.getSize\(this\.studioBoundsSize\)/);
 const draw=code.slice(code.indexOf(' private draw(){'),code.indexOf(' dispose(){'));
 assert.doesNotMatch(draw,/new THREE\.Vector3/);
});

test('Studio restores retained inspection settings with at most one full pose repaint',()=>{
 const code=src('equipment-preview.ts'),s=code.slice(code.indexOf(' setStudioInspectionState('),code.indexOf(' setClothesOnly('));
 assert.equal((s.match(/this\.repaintInspectionPose\(\)/g)??[]).length,1);
 assert.match(s,/if\(!changed\)return/);
 assert.match(s,/if\(animate\)this\.beginStudioPoseMotion\(/);
 assert.match(s,/else this\.repaintInspectionPose\(\)/);
 assert.match(src('studio/operator-equipment.ts'),/preview\.setStudioInspectionState\(held,clothesActive\(\),contextPose\(\),inspectionAnimation,clothesActive\(\)&&identityFace,contextSidearm\(\)\)/);
});

test('cold Studio timing is opt-in and separates renderer, rig and first pose',()=>{
 const code=src('equipment-preview.ts');assert.match(code,/get\('studioDebug'\)==='1'/);
 for(const name of ['renderer-and-lighting','rig-construction','first-pose-and-draw'])assert.ok(code.includes("phase('"+name+"')"));
 assert.match(code,/if\(clothesChanged\)this\.clearTransientSelection\(false\)/);
});

test('unified Studio uses existing lazy wardrobe rig and materializes NVG catalog fallback on demand',()=>{
 const code=src('equipment-preview.ts');
 assert.match(code,/this\.rig=createOperatorRig\(id,'blue',studio\)/);
 assert.match(code,/if\(!layers\[shell\]&&!layers\.ach\)head\.deferredHeadwear\.ach\?\.\(\)/);
});
