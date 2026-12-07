/** L2.7 real Chromium acceptance: compact equipment editor on phone and
 * desktop, including the actual THREE character preview where available.
 * Install playwright@1.56.1 and chromium in CI before running.
 */
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4279,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js',
 '--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;
 for(let i=0;i<120;i++){
  try{if((await fetch(origin+'/loadout-prep-visual-smoke.html')).ok){ready=true;break}}
  catch{}
  await new Promise(r=>setTimeout(r,150));
 }
 assert.ok(ready,'Vite test page available');
 browser=await chromium.launch({headless:true,args:[
  '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'
 ]});
 await mkdir('reports',{recursive:true});
 const results=[];
 for(const [device,width,height] of [['phone',390,844],['desktop',1280,850]]){
  const page=await browser.newPage({viewport:{width,height},
   deviceScaleFactor:device==='phone'?2:1,
   isMobile:device==='phone',hasTouch:device==='phone'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/loadout-prep-visual-smoke.html',
   {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.loadoutPrepReady==='1');
  const launch=page.getByRole('button',{name:'Prepare Campaign squad field equipment before GO'});
  await launch.click();
  const panel=page.getByRole('dialog',{name:'Campaign squad preparation'});
  await panel.waitFor({state:'visible'});
  const assertStage=async()=>{
   const stage=await panel.locator('.fw-pre-go-preview').boundingBox();
   assert.ok(stage&&stage.width>=140&&stage.height>=120&&stage.x>=0&&stage.y>=0&&stage.x+stage.width<=width+1&&stage.y+stage.height<=height+1,'Campaign preview stays fully visible: '+JSON.stringify(stage));
   assert.equal(await panel.locator('.fw-pre-go-preview canvas').count(),1,'One live Campaign preview');
  };
  await assertStage();
  await panel.getByText('ISSUE / RETURN CONSUMABLES',{exact:true}).click();
  await panel.getByText('AUTO PACK / UNDO / SQUAD TOOLS',{exact:true}).click();
  const row=panel.locator('.fw-field-inventory-item').filter({hasText:'Flashbang'});
  assert.match(await row.locator('.fw-field-inventory-quantity').innerText(),/×1/);
  const rigMeter=panel.getByRole('meter',{name:'RIG occupied carrying spaces'});
  assert.equal(await panel.locator('.fw-field-inventory-gauge').count(),4,'all physical carrier gauges exist');
  for(const location of ['belt','pocket','backpack','rig']){
   await panel.locator('.fw-field-inventory-zone-jump[data-location="'+location+'"]').click();
   assert.ok(await panel.getByRole('meter',{name:location.toUpperCase()+' occupied carrying spaces'}).isVisible(),'selected carrier gauge is readable');
  }
  const rigItems=panel.locator('.fw-field-inventory-slot[data-location="rig"]')
   .locator('.fw-field-inventory-carry-tile');
  assert.ok(await rigItems.count()>0,'rig lists actual carried items');
  assert.equal(await rigItems.filter({hasText:'Flashbang'}).count(),1,
   'actual issued flashbang appears in its carrier');
  const before=Number(await rigMeter.getAttribute('aria-valuenow'));
  assert.ok(before>=1,'issued flash occupies a rig carrying space');
  const action=panel.getByRole('button',{name:'Add one Flashbang'});
  assert.ok((await action.boundingBox()).height>=38,'quantity touch target');
  await row.getByRole('button',{name:'Remove one Flashbang'}).click();
  assert.match(await row.locator('.fw-field-inventory-quantity').innerText(),/×0/);
  assert.equal(Number(await rigMeter.getAttribute('aria-valuenow')),before-1,
   'physical capacity gauge reflects removing one flashbang');
  await panel.getByRole('button',{name:'Undo last gadget change'}).click();
  assert.match(await row.locator('.fw-field-inventory-quantity').innerText(),/×1/);
  assert.equal(Number(await rigMeter.getAttribute('aria-valuenow')),before,
   'undo restores physical capacity gauge');
  for(const [item,name] of [['smoke','Smoke grenade'],['frag','Fragmentation grenade'],['door-charge','Door charge'],['chem-light','Chem light']]){
   const utilityRow=panel.locator('.fw-field-inventory-item').filter({hasText:name});
   const add=utilityRow.getByRole('button',{name:'Add one '+name});
   const remove=utilityRow.getByRole('button',{name:'Remove one '+name});
   assert.equal(await add.isEnabled(),true,'new item can be issued from HQ');
   await add.click();
   assert.deepEqual(await page.evaluate(item=>window.loadoutPrepSmoke.utility('rook',item),item),{stock:1,carried:1});
   await remove.click();
   assert.deepEqual(await page.evaluate(item=>window.loadoutPrepSmoke.utility('rook',item),item),{stock:2,carried:0});
  }
  await panel.getByRole('button',{name:'AUTO PACK'}).click();
  assert.match(await panel.getByRole('status').innerText(),/ALREADY PACKED/);
  assert.equal(Number(await rigMeter.getAttribute('aria-valuenow')),before,
   'no-op auto pack preserves the true physical carrying report');
  const pickOne=panel.getByRole('button',{name:'Select one Flashbang from RIG'});
  const dragGrip=pickOne.locator('.fw-field-inventory-drag-grip');
  const gripBox=await dragGrip.boundingBox();
  assert.ok(gripBox&&gripBox.width>=36&&gripBox.height>=38,
   'drag grip remains thumb-sized');
  if(device==='phone'){
   const gestures=await pickOne.evaluate(el=>{
    const grip=el.querySelector('.fw-field-inventory-drag-grip');
    return {tile:getComputedStyle(el).touchAction,
     grip:grip?getComputedStyle(grip).touchAction:null};
   });
   assert.deepEqual(gestures,{tile:'pan-y',grip:'none'},
    'mobile scroll over item text remains separate from grip dragging');
  }
  const preview=panel.locator('.fw-pre-go-preview');
  const previewHasWebGL=await preview.locator('canvas').count()>0;
  await pickOne.click();
  if(previewHasWebGL)
   assert.equal(await preview.getAttribute('data-inspected-item'),'flashbang',
    'selecting a stored item inspects the actual issued model');
  assert.equal(await pickOne.getAttribute('aria-pressed'),'true',
   'physical item selection is visible and keyboard accessible');
  const pocket=panel.getByRole('button',{name:'Move selected item to POCKET'});
  assert.equal(await pocket.isDisabled(),true,
   'illegal pocket destination stays disabled');
  assert.match(await panel.locator('.fw-field-inventory-move-blockers').innerText(),
   /INVALID CARRY LOCATION FOR FLASHBANG/,
   'the reason for a blocked placement is legible on phone without hover');
  const placeOne=panel.getByRole('button',{name:'Move selected item to BACKPACK'});
  assert.equal(await placeOne.isEnabled(),true,'real inventory fit is verified before placement');
  await placeOne.click();
  assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from BACKPACK'}).evaluate(el=>el===document.activeElement),true,
   'placement restores focus on the new physical item tile');
  if(previewHasWebGL){
   assert.equal(await preview.getAttribute('data-carry-highlight'),'backpack',
    'successful placement retargets the same preview carry marker');
   assert.equal(await preview.locator('canvas').count(),1,
    'physical item transfer does not recreate the 3D renderer');
  }
  assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from RIG'}).count(),0,
   'one flash leaves its source carrier');
  assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from BACKPACK'}).count(),1,
   'the exact issued flash reaches the destination carrier');
  await panel.getByRole('button',{name:'Undo last gadget change'}).click();
  await panel.locator('.fw-field-inventory-zone-jump[data-location="rig"]').click();
  assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from RIG'}).count(),1,
   'undo restores the original carrying position');
  await panel.getByRole('button',{name:'Select one Flashbang from RIG'}).click();
  assert.equal(await panel.getByRole('button',{name:'Cancel selected item placement'}).isVisible(),true,
   'touch selection exposes an explicit cancel action');
  await panel.getByRole('button',{name:'Cancel selected item placement'}).click();
  assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from RIG'}).getAttribute('aria-pressed'),'false',
   'cancel clears the selection without inventory changes');
  if(device==='desktop'){
   const sourceControl=panel.getByRole('button',{name:'Select one Flashbang from RIG'});
   await sourceControl.scrollIntoViewIfNeeded();
   const source=await sourceControl.boundingBox();
   const targetControl=panel.locator('.fw-field-inventory-zone-jump[data-location="backpack"]');
   const target=await targetControl.boundingBox();
   const hit=el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
   assert.ok(source&&target&&await sourceControl.evaluate(hit)&&await targetControl.evaluate(hit),'Physical source and sticky destination must be simultaneously hit-testable');
   await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
   await page.mouse.down();
   await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:6});
   await page.mouse.up();
   assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from BACKPACK'}).count(),1,
    'pointer drag transfers exactly one physical flash');
   await panel.getByRole('button',{name:'Undo last gadget change'}).click();
   assert.equal(await panel.getByRole('button',{name:'Select one Flashbang from RIG'}).count(),1,
    'pointer drag transaction can be undone');
  }
  await panel.getByText('SQUAD COPY · GADGETS & CARRY LAYOUT',{exact:true}).click();
  await panel.getByLabel('Operator to copy gadgets to').selectOption('moss');
  await panel.getByRole('button',{name:'Copy carried gadgets to selected operator'}).click();
  assert.match(await panel.locator('.fw-pre-go-note').innerText(),/copied/i);
  await assertStage();
  const dimensions=await page.evaluate(()=>{
   const panel=document.querySelector('.fw-pre-go-panel');
   const editor=document.querySelector('.fw-field-inventory');
   return {viewport:innerWidth,document:document.documentElement.scrollWidth,
    panel:Math.round(panel.getBoundingClientRect().width),
    panelScrollWidth:panel.scrollWidth,
    editor:Math.round(editor.getBoundingClientRect().width),
    editorScrollWidth:editor.scrollWidth,
    canisters:document.querySelectorAll('.fw-pre-go-preview canvas').length};
  });
  assert.ok(dimensions.document<=width+2,'page horizontal overflow');
  assert.ok(dimensions.editorScrollWidth<=dimensions.editor+3,
   'equipment editor horizontal overflow');
  await page.screenshot({path:'reports/loadout-prep-'+device+'.png',
   animations:'disabled'});
  await panel.getByRole('button',{name:'BACK TO BRIEFING'}).click();
  assert.equal(await panel.isVisible(),false);
  const magazineDemo=page.locator('#magazinePlacementSmoke');
  const magTile=magazineDemo.locator(
   '.fw-field-inventory-slot[data-location="rig"] .fw-field-inventory-carry-tile[data-kind="magazine"]').first();
  const magId=await magTile.getAttribute('data-magazine-id');
  const originalLabel=await magTile.locator('.fw-field-inventory-item-name').innerText();
  assert.ok(magId&&originalLabel.includes('rounds'),'magazine ID and rounds are visible');
  await magazineDemo.getByRole('button',{name:'Select magazine '+magId+' from RIG'}).click();
  const backpackPlace=magazineDemo.getByRole('button',{name:'Move selected item to BACKPACK'});
  assert.equal(await backpackPlace.isEnabled(),true);
  await backpackPlace.click();
  const moved=magazineDemo.locator(
   '.fw-field-inventory-slot[data-location="backpack"] [data-magazine-id="'+magId+'"]');
  assert.equal(await moved.count(),1,'one actual magazine moved without duplication');
  assert.equal(await moved.locator('.fw-field-inventory-item-name').innerText(),
   originalLabel,'magazine identity and rounds survive placement');
  assert.equal(await magazineDemo.locator(
   '.fw-field-inventory-slot[data-location="rig"] [data-magazine-id="'+magId+'"]').count(),0);

  await magazineDemo.locator('.fw-field-inventory-zone-jump[data-location="backpack"]').click();

  const magSelect=magazineDemo.getByRole('button',{
   name:'Select magazine '+magId+' from BACKPACK'});
  const magazineGrip=magSelect.locator('.fw-field-inventory-drag-grip');
  const gripRect=await magazineGrip.boundingBox();
  assert.ok(gripRect&&gripRect.width>=36&&gripRect.height>=38,
   'magazine drag grip matches field item thumb target');
  if(device==='phone'){
   const swipe=await magSelect.evaluate(el=>({
    tile:getComputedStyle(el).touchAction,
    grip:getComputedStyle(el.querySelector('.fw-field-inventory-drag-grip')).touchAction
   }));
   assert.deepEqual(swipe,{tile:'pan-y',grip:'none'},
    'magazine can scroll normally except on the deliberate drag grip');
  }else{
   await magSelect.scrollIntoViewIfNeeded();
   const srcRect=await magSelect.boundingBox();
   const dstRect=await magazineDemo.locator(
    '.fw-field-inventory-slot[data-location="rig"]').boundingBox();
   assert.ok(srcRect&&dstRect);
   await page.mouse.move(srcRect.x+srcRect.width/2,srcRect.y+srcRect.height/2);
   await page.mouse.down();
   await page.mouse.move(dstRect.x+dstRect.width/2,dstRect.y+dstRect.height/2,{steps:7});
   await page.mouse.up();
   const back=magazineDemo.locator(
    '.fw-field-inventory-slot[data-location="rig"] [data-magazine-id="'+magId+'"]');
   assert.equal(await back.count(),1,
    'desktop drag moves one identified magazine back to its rig');
   assert.equal(await back.locator('.fw-field-inventory-item-name').innerText(),
    originalLabel,'drag retains the exact magazine rounds');
  }

  const gear=page.locator('#carryGearSwapSmoke');
  const rigSelect=gear.getByRole('combobox',{name:'Rig change preview witness'});
  assert.equal(await gear.locator('[data-role="current-rig"]').innerText(),'rig-light');
  await rigSelect.selectOption('rig-none');
  assert.equal(await gear.locator('[data-role="current-rig"]').innerText(),'rig-light',
   'selecting new rig only previews; no premature save');
  assert.equal(await rigSelect.inputValue(),'rig-light',
   'native selector resets to committed gear until APPLY');
  const forecast=gear.getByRole('region',{name:'Carry gear change preview'});
  assert.equal(await forecast.isVisible(),true);
  assert.match(await forecast.innerText(),/CAPACITY|CARRY/i);
  await forecast.getByRole('button',{name:'KEEP CURRENT GEAR'}).click();
  assert.equal(await forecast.isVisible(),false,'cancel makes no inventory changes');
  await rigSelect.selectOption('rig-none');
  assert.equal(await forecast.getByRole('button',{name:'APPLY GEAR CHANGE'}).isEnabled(),
   true,'fitted gear change can be explicitly applied');
  await forecast.getByRole('button',{name:'APPLY GEAR CHANGE'}).click();
  assert.equal(await gear.locator('[data-role="current-rig"]').innerText(),'rig-none',
   'roster authority commits changed carrier after confirmation');
  const blocked=page.locator('#carryGearBlockedSmoke');
  await blocked.getByRole('combobox',{name:'Blocked rig change witness'}).selectOption('rig-none');
  const denied=blocked.getByRole('region',{name:'Carry gear change preview'});
  assert.equal(await denied.getByRole('button',{name:'APPLY GEAR CHANGE'}).isDisabled(),
   true,'cannot apply a rig change with no compatible carrying space');
  assert.match(await denied.innerText(),/CANNOT EQUIP/);
  await page.evaluate(()=>window.quickPlayCarrySmoke.open());
  const creator=page.getByRole('dialog',{name:'Quick Play mission setup'});
  await creator.locator('.fw-quick-config-squad-prep > summary').click();
  await creator.getByRole('button',{name:'CHEST',exact:true}).click();
  const gallery=creator.getByRole('region',{name:'Selected equipment and options'});
  const currentRig=gallery.locator('button[data-item-id="rig-light"]');
  const emptyRig=gallery.locator('button[data-item-id="rig-none"]');
  await currentRig.waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>window.quickPlayCarrySmoke.rig()),'rig-light');
  assert.equal(await currentRig.getAttribute('data-equipped'),'true');
  assert.equal(await emptyRig.isEnabled(),true,'compatible empty rig choice is available');
  await emptyRig.click();
  assert.equal(await page.evaluate(()=>window.quickPlayCarrySmoke.rig()),'rig-none',
   'mission creator gallery commits through persistent Quick Play roster authority');
  assert.equal(await emptyRig.getAttribute('data-equipped'),'true',
   'Quick Play keeps its new selection and editor in sync');
  await page.evaluate(()=>window.quickPlayCarrySmoke.close());
  const copy=page.locator('#carryLayoutCopySmoke');
  const copyTools=copy.locator('.fw-field-inventory-advanced');
  if(!await copyTools.evaluate(el=>el.open))await copyTools.locator(':scope > summary').click();
  await copy.getByText('SQUAD COPY · GADGETS & CARRY LAYOUT',{exact:true}).click();
  const oldMags=await page.evaluate(()=>window.layoutCopySmoke.target());
  await copy.getByLabel('Operator to copy gadgets to').selectOption('moss');
  await copy.getByRole('button',{name:'Preview carrying layout copy to selected operator'}).click();
  assert.equal(await copy.getByRole('button',{
   name:'Apply carrying layout copy to selected operator'}).isVisible(),true);
  assert.match(await copy.locator('.fw-field-inventory-layout-preview').innerText(),
   /POSITIONS ONLY|MAGAZINE IDENTITIES/);
  assert.deepEqual(await page.evaluate(()=>window.layoutCopySmoke.target()),oldMags,
   'copying positions is read-only until explicit apply');
  await copy.getByRole('button',{name:'Apply carrying layout copy to selected operator'}).click();
  const newMags=await page.evaluate(()=>window.layoutCopySmoke.target());
  assert.deepEqual(newMags.map(x=>[x.id,x.rounds]),oldMags.map(x=>[x.id,x.rounds]),
   'layout copy preserves every destination magazine ID and remaining round');
  assert.equal(newMags[0].location,'backpack',
   'only the magazine carrying location is copied');
  await page.evaluate(()=>window.loadoutPrepSmoke.stop());
  await launch.click();
  assert.equal(await panel.isVisible(),false,'cannot re-enter equipment prep after GO');
  assert.deepEqual(errors,[],'uncaught browser errors');
  results.push({device,...dimensions,errors});
  await page.close();
 }
 await writeFile('reports/loadout-prep-l27-acceptance.json',
  JSON.stringify(results,null,2)+'\n');
 console.log('Loadout Prep L2.7 browser acceptance PASS',JSON.stringify(results));
}finally{await browser?.close();server.kill('SIGTERM');}
