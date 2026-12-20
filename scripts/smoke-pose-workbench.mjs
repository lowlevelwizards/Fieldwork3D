/** Focused mobile WebGL runtime check for the independent pose workbench. */
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4208,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,[
 'node_modules/vite/bin/vite.js','--host','127.0.0.1',
 '--port',String(port),'--strictPort'],{stdio:'ignore'});
const output='pose-workbench-captures';
await mkdir(output,{recursive:true});
const pause=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 let live=false;
 for(let i=0;i<120;i++){
  try{if((await fetch(origin+'/pose-workbench.html')).ok){live=true;break;}}
  catch{}
  await pause(140);
 }
 if(!live)throw Error('Pose Workbench Vite entry did not start');
 const browser=await chromium.launch({headless:true,
  args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage({
   viewport:{width:390,height:844},deviceScaleFactor:2,
   isMobile:true,hasTouch:true
  });
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/pose-workbench.html',
   {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
   const d=document.querySelector('#preview')?.dataset;
   return d?.ready==='true'&&Number(d.drawCalls)>0;
  },null,{timeout:40000});
  if(!await page.locator('#wbTargets').isVisible())
   throw Error('XYZ handle selection not visible on phone');
  if(!await page.locator('#xyzControls input[type=range]').first().isVisible())
   throw Error('XYZ sliders are not visible');
  if(await page.locator('[data-target]').count()!==9)
   throw Error('Missing stock, shoulders, hands, elbows, torso or weapon angle');
  if(await page.locator('[data-workspace-panel]:visible').count()!==1)throw Error('Workbench must start with one focused workspace');
  const workspace=async name=>page.locator('[data-workspace='+name+']').click();
  await page.screenshot({path:output+'/phone-default.png'});
  // W8: a stationary editing viewport should not render continuously.
  await page.waitForTimeout(450);
  const idleRenderCount=Number(await page.locator('#preview').getAttribute('data-render-count'));
  await page.waitForTimeout(300);
  const idleAfter=Number(await page.locator('#preview').getAttribute('data-render-count'));
  if(!Number.isFinite(idleRenderCount)||idleAfter-idleRenderCount>2)throw Error('Idle Workbench still renders continuously');
  await page.locator('#wbFine').check();
  if(await page.locator('#xyzControls input[type=range]').first().getAttribute('step')!=='.01')throw Error('Fine editing did not change positional step');
  const xBefore=Number(await page.locator('#xyzControls input[type=number]').first().inputValue());
  await page.locator('#xyzControls .nudge').nth(1).click();
  const xAfter=Number(await page.locator('#xyzControls input[type=number]').first().inputValue());
  if(Math.abs(xAfter-xBefore-.01)>.001)throw Error('Fine nudge did not adjust the selected axis');
  await page.locator('#wbResetTarget').click();
  await page.locator('#wbFine').uncheck();
  await page.locator('#wbDragAxis').selectOption('1');
  await page.locator('#wbDragAxis').selectOption('free');
  await page.locator('#wbFitReach').click();

  // W4–W5: discover an authored stance and transfer to an untouched weapon.
  await workspace('library');
  await page.locator('#wbCatalogSearch').fill('hk-g3');
  await page.locator('#wbCatalogGrid [data-preset="hk-g3"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>{const img=document.querySelector('#wbCatalogGrid [data-preset="hk-g3"] img[data-rendered="true"]');return img?.src?.startsWith('data:image/png');},null,{timeout:25000});
  await page.locator('#wbCatalogGrid [data-preset="hk-g3"] [data-slot="ads"]').click();
  if(await page.locator('#wbPoseSlot').inputValue()!=='ads')throw Error('Catalog stance cell did not select ADS');
  await workspace('library');
  await page.locator('#wbStanceTransfer').evaluate(e=>e.open=true);
  await page.locator('#wbPinStance').click();
  await page.locator('#wbWeapon').selectOption('ar-m4a1');
  await page.locator('#wbPlanTransfer').click();
  if(!(await page.locator('#wbTransferReview').innerText()).includes('1 candidates'))throw Error('Transfer plan did not review M4A1 ADS');
  const transferBefore=await page.evaluate(()=>localStorage.getItem('fieldwork.runtime-weapon-poses.draft.v3'));
  await page.locator('#wbTransferCandidates button').first().click();
  await page.waitForFunction(()=>document.querySelector('#wbTransferPreviewStatus')?.textContent.includes('candidate / published reference'));
  if(await page.evaluate(()=>localStorage.getItem('fieldwork.runtime-weapon-poses.draft.v3'))!==transferBefore)throw Error('Transfer preview unexpectedly saved a draft');
  await page.locator('#wbEndTransferPreview').click();
  await page.locator('#wbApplyTransfer').click();
  const transferred=await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork.runtime-weapon-poses.draft.v3')));
  if(transferred.poses['weapon:ar-m4a1']?.ads?.quality!=='generated')throw Error('Transferred draft was not stored as generated');
  if(transferred.poses['weapon:hk-g3']?.ads?.quality!=='tuned')throw Error('Authored ADS source was overwritten');
  await page.evaluate(()=>localStorage.removeItem('fieldwork.runtime-weapon-poses.draft.v3'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#preview')?.dataset.ready==='true');
  // W7: recover the exact unsaved stance and selection without publishing.
  await page.locator('#wbWeapon').selectOption('hk-g3');
  await page.locator('#wbPoseSlot').selectOption('ads');
  await page.locator('[data-target=stock]').click();
  await page.locator('#xyzControls input[type=number]').first().fill('4.73');
  await page.locator('#xyzControls input[type=number]').first().dispatchEvent('change');
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('fieldwork.pose-workbench.session.v1')||'null');return s?.edits.some(e=>e.pose.preset==='hk-g3'&&e.slot==='ads'&&e.pose.targets.stock[0]===4.73);});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#preview')?.dataset.ready==='true');
  if(await page.locator('#wbWeapon').inputValue()!=='hk-g3'||await page.locator('#wbPoseSlot').inputValue()!=='ads')throw Error('Session failed to restore weapon and stance');
  if(Number(await page.locator('#xyzControls input[type=number]').first().inputValue())!==4.73)throw Error('Recovered stance lost exact edit');
  if(await page.evaluate(()=>!!localStorage.getItem('fieldwork.runtime-weapon-poses.v3')))throw Error('Session recovery published gameplay unexpectedly');
  await workspace('files');
  await page.locator('#wbExportBackup').click();
  const backup=JSON.parse(await page.locator('#poseJson').inputValue());
  if(backup.kind!=='fieldwork-workbench-backup'||!backup.session.edits.some(e=>e.pose.preset==='hk-g3'&&e.slot==='ads'))throw Error('Backup lost recovered edit');
  await page.locator('#wbWeapon').selectOption('ar-m4a1');
  await page.locator('#wbPoseSlot').selectOption('ready');
  page.once('dialog',d=>d.accept());
  await page.locator('#wbImportBackup').click();
  if(await page.locator('#wbWeapon').inputValue()!=='hk-g3')throw Error('Workspace restore lost selection');
  await page.locator('#wbWeapon').selectOption('ar-m4a1');
  // PW v3: actual new path, separate draft and publication, real track.
  await page.locator('#wbPoseSlot').selectOption('ready');
  await page.locator('#wbSaveSlot').click();
  await page.locator('#wbSnap').click();
  await page.locator('#wbRuntimeDetails').evaluate(e=>e.open=true);
  await page.locator('#wbSupportOffset').fill('0.3,-0.2,0.1');await page.locator('#wbSupportOffset').dispatchEvent('change');
  const offsetBefore=await page.locator('#wbSupportOffset').inputValue();
  await page.locator('#xyzControls input[type=range]').first().evaluate(e=>{e.value=String(Number(e.value)+1);e.dispatchEvent(new Event('input',{bubbles:true}));});
  if(await page.locator('#wbSupportOffset').inputValue()!==offsetBefore)throw Error('PW weapon-local grip changed while moving stock');
  await page.locator('#wbSaveContacts').click();
  await workspace('test');
  // A direct scrub is position-based: it renders in both directions and
  // leaves the working draft untouched.
  const carry=page.locator('#wbCarrySlider');
  const poseValue=page.locator('#wbCarryValue');
  const renderBefore=Number(await page.locator('#preview').getAttribute('data-render-count'));
  const scrub=async value=>carry.evaluate((e,value)=>{e.value=String(value);e.dispatchEvent(new Event('input',{bubbles:true}));},value);
  for(const [mark,label] of [[0,'Fully down'],[1,'Low ready'],[2,'Ready'],[3,'Point shoot'],[4,'ADS'],[5,'High ready'],[6,'High-high ready'],[3.5,'Point shoot → ADS · 50%']]){
   await scrub(mark);
   if(await poseValue.textContent()!==label)throw Error('Carry sweep failed at '+mark);
   if(!/^Hand gap \d/.test(await page.locator('#wbCarryFit').textContent()))throw Error('Carry sweep fit is missing');
  }
  await page.waitForFunction(count=>Number(document.querySelector('#preview').dataset.renderCount)>count,renderBefore);
  await page.locator('#wbCarryMarks').getByRole('button',{name:'Low ready',exact:true}).click();
  if(await carry.inputValue()!=='1')throw Error('Carry mark did not seek backward');
  await page.locator('#wbCarryMarks').getByRole('button',{name:'Short-stock sweep',exact:true}).click();
  if(await poseValue.textContent()!=='Ready'||await carry.getAttribute('max')!=='4')throw Error('Short-stock sweep did not start at ready');
  await scrub(2);
  if(await poseValue.textContent()!=='Short-stock 50%')throw Error('Short-stock sweep did not seek to half compression');
  await scrub(4);
  if(await poseValue.textContent()!=='Short-stock')throw Error('Short-stock sweep did not reach the endpoint');
  await page.locator('#wbCarryMarks').getByRole('button',{name:'Low ready',exact:true}).click();
  if(await carry.getAttribute('max')!=='6'||await carry.inputValue()!=='1')throw Error('Could not return to the carry sweep');
  await page.locator('#wbCarryExit').click();
  if(await poseValue.textContent()!=='')throw Error('Carry sweep did not exit');
  if(await page.locator('#wbSupportOffset').inputValue()!==offsetBefore)throw Error('Carry preview changed the edited grip offset');
  await page.locator('#wbMotionTrack').selectOption('strafe-left');
  await page.locator('#wbMotionPlay').click();
  await page.waitForFunction(()=>document.querySelector('#wbMotionReport')?.textContent.includes('Actual gameplay'));
  await page.locator('#wbMotionPause').click();
  await page.locator('#wbTestCompare').check();
  await page.waitForFunction(()=>document.querySelector('#wbMotionReport')?.textContent.includes('Published reference grip'));
  await page.locator('#wbMotionTime').evaluate(e=>{e.value='1000';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#wbMotionStep').click();
  if(Number(await page.locator('#wbMotionTime').inputValue())<=1000)throw Error('Frame step failed');
  await page.locator('#wbTestCompare').uncheck();

  await page.locator('#wbMotionPlay').click();
  await workspace('library');
  await page.locator('#wbPublicationDetails').evaluate(e=>e.open=true);
  await page.locator('#wbPublishRuntime').click();
  if(!await page.evaluate(()=>!!localStorage.getItem('fieldwork.runtime-weapon-poses.v3')))throw Error('PW explicit publication missing');
  await page.locator('#wbRevertRuntime').click();
  if(await page.evaluate(()=>!!localStorage.getItem('fieldwork.runtime-weapon-poses.v3')))throw Error('PW local revert failed');
  // Keep the old v2 authoring regression independent of the deliberately
  // offset v3 draft; a fresh browser draft must not mutate its references.
  await page.evaluate(()=>localStorage.removeItem('fieldwork.runtime-weapon-poses.draft.v3'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#preview')?.dataset.ready==='true');
  await page.locator('#wbPoseSlot').selectOption('short');
  // Slider must remain mounted across repeated input events, or the
  // iPhone's touch drag loses capture after a single update.
  const slider=page.locator('#xyzControls input[type=range]').first();
  const before=await slider.evaluate(e=>e.value);
  await slider.evaluate(e=>{
   e.value=String(Number(e.value)-3);
   e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const after=await slider.evaluate(e=>e.value);
  if(!(Number(after)<Number(before)))
   throw Error('Slider input did not change authored stock');
  await slider.evaluate(e=>{
   e.value=String(Number(e.value)-1);
   e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  if(Number(await slider.inputValue())>=Number(after))
   throw Error('XYZ slider DOM reset or drag could not continue');
  const editedX=Number(await slider.inputValue());
  await page.locator('#wbUndo').click();
  if(Number(await slider.inputValue())===editedX)throw Error('Pose undo did not restore an earlier edit');
  await page.locator('#wbRedo').click();
  if(Number(await slider.inputValue())!==editedX)throw Error('Pose redo did not restore the edited target');
  await page.locator('[data-target=firingElbow]').click();
  if(await page.locator('#xyzControls input[type=range]').count()!==3)
   throw Error('Firing elbow editor missing XYZ sliders');
  await page.locator('[data-target=torso]').click();
  if(!(await page.locator('#wbAxisHint').innerText()).includes('degrees'))
   throw Error('Upper-body rotation not in degrees');
  await page.locator('[data-target=weaponRotation]').click();
  await page.locator('#xyzControls input[type=range]').last().evaluate(e=>{
   e.value='-12';e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.locator('[data-target=stock]').click();
  // Static sample that a user can share later; not live short-stock data.
  await page.locator('#wbSnap').click();
  await page.screenshot({path:output+'/phone-authored.png'});
  await workspace('files');
  await page.locator('#wbExport').click();
  const recipe=JSON.parse(await page.locator('#poseJson').inputValue());
  if(recipe.version!==1||recipe.stance!=='short'||recipe.preset!=='ar-m4a1'||
    !recipe.targets.stock||!recipe.targets.firingElbow)
   throw Error('Exported pose JSON omitted authored model targets');
  await page.locator('#wbPoseSlot').selectOption('ads');
  await page.locator('#poseJson').fill(JSON.stringify(recipe));
  await page.locator('#wbImport').click();
  if(await page.locator('#wbPoseSlot').inputValue()!=='short')throw Error('Stance-labelled import restored wrong stance');
  await page.locator('#wbSave').click();
  await workspace('pose');
  await page.locator('#wbReset').click();
  await workspace('files');
  await page.locator('#wbLoad').click();
  await page.locator('#wbExport').click();
  const loaded=JSON.parse(await page.locator('#poseJson').inputValue());
  if(JSON.stringify(loaded)!==JSON.stringify(recipe))
   throw Error('Local save/load did not roundtrip pose recipe');
  await workspace('test');
  await page.locator('#wbPreviewDetails').evaluate(e=>e.open=true);
  await page.locator('#wbTransitionFrom').selectOption('ready');
  if(await page.locator('#blend').inputValue()!=='0')throw Error('Selecting a transition source did not reset progress');
  await page.locator('#wbTestCompare').check();
  await page.locator('#wbTestCompare').uncheck();

  await page.locator('#blend').evaluate(e=>{
   e.value='40';e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.waitForFunction(()=>
   document.querySelector('#preview')?.dataset.poseBlend==='0.400');
  await page.locator('#wbEnd').click();
  // A1: exercise real mobile WebGL sequence authoring, not just DOM IDs.
  await workspace('animate');
  await page.locator('#wbChoreographyDetails').evaluate(e=>e.open=true);
  await page.locator('#wbTimelineTime').evaluate(e=>{
   e.value='600';e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.waitForFunction(()=>
   document.querySelector('#preview')?.dataset.choreographyTime==='0.600');
  await page.locator('#wbTimelineEdit').click();
  await page.locator('#wbTimelineCapture').click();
  await page.locator('#wbCueName').fill('support grip');
  await page.locator('#wbCueKind').selectOption('contact');
  await page.locator('#wbCueAdd').click();
  await page.locator('#wbTimelineExport').click();
  const clip=JSON.parse(await page.locator('#poseJson').inputValue());
  if(clip.format!=='fieldwork-pose-choreography'||
   clip.preset!=='ar-m4a1'||clip.keys.length!==3||
   clip.markers[0]?.name!=='support grip')
   throw Error('A1 mobile timeline failed capture/marker/export');
  await page.locator('#wbTimelineSave').click();
  await page.screenshot({path:output+'/phone-choreography.png'});
  await page.locator('#wbTimelineReset').click();
  await page.locator('#wbTimelineImport').click();
  await page.locator('#wbTimelineExport').click();
  if(JSON.stringify(clip)!==JSON.stringify(
    JSON.parse(await page.locator('#poseJson').inputValue())))
   throw Error('A1 mobile sequence import/export lost keyframes');
  await page.locator('#wbTimelinePlay').click();
  if(!(await page.locator('#wbTimelinePlay').innerText())
    .includes('PAUSE'))throw Error('A1 mobile playback did not start');
  await page.locator('#wbTimelinePlay').click();
  await page.locator('#wbTimelineTime').evaluate(e=>{e.value='600';e.dispatchEvent(new Event('input',{bubbles:true}));});
  const frameBefore=Number(await page.locator('#wbTimelineTime').inputValue());
  await page.locator('#wbFrameBack').click();
  if(Number(await page.locator('#wbTimelineTime').inputValue())>=frameBefore)
   throw Error('HA14 backward frame control did not advance');
  await page.locator('#wbTimelineIsolation').selectOption('torso');
  await page.locator('#wbTimelineBaseline').check();
  await page.locator('#wbTimelineBaseline').uncheck();
  await page.locator('#wbTimelineIsolation').selectOption('all');
  await page.locator('#wbTimelineCompare').check();
  await page.screenshot({path:output+'/phone-ha14-reference.png'});
  await page.locator('#wbTimelineCompare').uncheck();
  await page.locator('#wbBodyDetails').evaluate(e=>e.open=true);
  await page.locator('#wbBodyChannel').selectOption('torsoForward');
  await page.locator('#wbBodyValue').fill('.15');
  await page.locator('#wbBodyKey').click();
  await page.locator('#wbBodyPreview').check();
  await page.locator('#wbBodyMarkerName').fill('stance');
  await page.locator('#wbBodyMarkerAdd').click();
  await page.locator('#wbBodyExport').click();
  const bodyClip=JSON.parse(await page.locator('#poseJson').inputValue());
  if(bodyClip.format!=='fieldwork-body-choreography'||bodyClip.keys.length!==3||
    bodyClip.keys[1].value.torsoForward!==.15||bodyClip.markers[0]?.name!=='stance')
   throw Error('HA14 body editor lost key or contact note');
  await page.screenshot({path:output+'/phone-ha14-body.png'});
  await page.locator('#wbBodyMirror').click();
  await page.locator('#wbBodyImport').click();
  await page.locator('#wbBodyPreview').uncheck();
  await page.locator('#wbTimelineEdit').click();
  await page.locator('#wbWeapon').selectOption('ak-akm');
  await page.waitForFunction(()=>
   document.querySelector('#preview')?.dataset.workbenchWeapon==='rifle');
  if(!(await page.locator('#wbPresetStatus').innerText())
    .includes('HUMAN REFERENCE'))
   throw Error('Original AKM reference was not loaded');
  await workspace('library');
  await page.locator('#wbApplyAll').click();
  if(!(await page.locator('#wbLibraryStats').innerText())
    .includes('transferred drafts'))
   throw Error('Full-catalog bulk transfer did not finish');
  await page.locator('#wbWeapon').selectOption('ar-m16a1');
  await page.waitForFunction(()=>
    document.querySelector('#preview')?.dataset.workbenchWeapon==='rifle');
  if(!(await page.locator('#wbPresetStatus').innerText())
    .includes('TRANSFER DRAFT'))
   throw Error('M16 must be its own retargeted draft');
  await workspace('pose');
  const m16Stock=page.locator('#xyzControls input[type=range]').first();
  const startM16=Number(await m16Stock.inputValue());
  await m16Stock.evaluate(e=>{
   e.value=String(Number(e.value)-2);
   e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const tunedX=Number(await m16Stock.inputValue());
  if(tunedX>=startM16)throw Error('Could not tune generated M16 draft');
  await page.locator('#wbWeapon').selectOption('ar-m4a1');
  await page.locator('#wbWeapon').selectOption('ar-m16a1');
  if(Math.abs(Number(await page.locator(
    '#xyzControls input[type=range]').first().inputValue())-tunedX)>.001)
   throw Error('M16 individual edit lost after weapon switch');
  if(!(await page.locator('#wbPresetStatus').innerText())
    .includes('YOUR TUNED POSE'))
   throw Error('Adjusted weapon was not marked tuned');
  await workspace('library');
  await page.locator('#wbExportLibrary').click();
  const full=JSON.parse(await page.locator('#poseJson').inputValue());
  if(full.version!==2||full.kind!=='fieldwork-pose-library'||
    full.entries['ar-m16a1']?.quality!=='tuned'||
    full.entries['ar-m4a1']?.quality!=='tuned'||
    full.entries['ak-akm']?.quality!=='reference')
   throw Error('Library export lost AK reference or hand-tuned M4/M16 status: '+
    JSON.stringify(Object.fromEntries(
     ['ar-m4a1','ak-akm','ar-m16a1'].map(id=>[id,full.entries[id]?.quality]))));
  await page.locator('#wbSaveLibrary').click();
  await workspace('pose');
  await page.locator('#wbReset').click();
  await workspace('library');
  await page.locator('#wbLoadLibrary').click();
  await page.locator('#wbExportLibrary').click();
  if(JSON.stringify(JSON.parse(await page.locator(
    '#poseJson').inputValue()))!==JSON.stringify(full))
   throw Error('Complete pose library save/load failed');
  await page.locator('#wbCaptureSource').click();
  await page.locator('#wbWeapon').selectOption('hk-mp5k');
  await page.locator('#wbTransferSelected').click();
  if(!(await page.locator('#wbPresetStatus').innerText())
    .includes('TRANSFER DRAFT'))
   throw Error('Pinned-source individual weapon transfer failed');
  await page.screenshot({path:output+'/phone-all-weapons.png'});
  if(errors.length)throw Error('Runtime errors: '+errors.join('; '));
  console.log('Pose Workbench iPhone WebGL PASS',JSON.stringify({
   targets:9,preset:recipe.preset,blend:'0.400',weaponSwitch:'ak-akm'
  }));
  await page.setViewportSize({width:1120,height:820});
  await page.screenshot({path:output+'/desktop-workbench.png'});
 }finally{await browser.close();}
}finally{
 server.kill('SIGTERM');
}
