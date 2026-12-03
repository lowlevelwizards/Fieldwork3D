/** Integrated Studio acceptance, existing Chromium lane; no production writes. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4197,origin='http://127.0.0.1:'+port,output='studio-unification-captures';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
const report=[];
try{
 let ready=false;
 for(let i=0;i<90;i++){try{if((await fetch(origin+'/studio-preview.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,140));}
 assert.ok(ready,'Studio preview server unavailable');
 await mkdir(output,{recursive:true});
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});
 for(const view of [{name:'desktop',width:1280,height:800},{name:'portrait',width:390,height:844},{name:'landscape',width:844,height:390}]){
  const context=await browser.newContext({viewport:{width:view.width,height:view.height},deviceScaleFactor:1});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.addInitScript(()=>{
   const metrics={contexts:0,draws:0,lost:0};window.__studioAcceptance=metrics;
   const get=HTMLCanvasElement.prototype.getContext,seen=new WeakSet();
   HTMLCanvasElement.prototype.getContext=function(kind,...args){
    const ctx=get.call(this,kind,...args);
    if(ctx&&/^(webgl2?|experimental-webgl)$/.test(kind)&&!seen.has(ctx)){
     seen.add(ctx);metrics.contexts++;
     this.addEventListener('webglcontextlost',()=>metrics.lost++);
     for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const original=ctx[name];if(typeof original==='function')ctx[name]=function(...a){metrics.draws++;return original.apply(this,a);};
     }
    }
    return ctx;
   };
  });
  const started=Date.now();
  try{
   await page.goto(origin+'/studio-preview.html?operator=rook&category=head&studioDebug=1',{waitUntil:'domcontentloaded'});
   const preview=page.locator('.fw-studio-equipment-preview canvas');
   assert.equal(await page.locator('.fw-studio-equipment-identity select,select.fw-studio-appearance-picker,.fw-studio-appearance-picker select,.fw-studio-view-menu select').count(),0,'native customization select returned');
   await preview.waitFor({state:'visible',timeout:45000});
   await page.waitForFunction(()=>window.__studioAcceptance.draws>0,null,{timeout:30000});
   const box=await preview.boundingBox();assert.ok(box&&box.width>=150&&box.height>=110,view.name+' viewport collapsed');
   if(view.name==='portrait'){
    const grip=page.locator('.fw-studio-drawer-grip');
    const drawer=page.locator('.fw-studio-equipment-drawer');
    await grip.click();assert.equal(await page.locator('.fw-studio-equipment').getAttribute('data-drawer-expanded'),'true');
    const expanded=await preview.boundingBox(),panel=await drawer.boundingBox();
    assert.ok(expanded&&panel&&expanded.height>=110&&expanded.y+expanded.height<=panel.y,'expanded drawer obscured stage');
    await grip.click();assert.equal(await page.locator('.fw-studio-equipment').getAttribute('data-drawer-size'),'expanded');
    await grip.click();assert.equal(await page.locator('.fw-studio-equipment').getAttribute('data-drawer-expanded'),'false');
    const scrollBody=drawer.locator('.fw-studio-drawer-body');assert.equal(await scrollBody.count(),1);
    assert.equal(await scrollBody.evaluate(el=>getComputedStyle(el).overflowY),'auto');
    const header=drawer.locator('.fw-studio-drawer-header');assert.equal(await header.count(),1);const beforeGrip=await grip.boundingBox(),beforeHeader=await header.boundingBox();await scrollBody.evaluate(el=>{el.scrollTop=el.scrollHeight});const afterGrip=await grip.boundingBox(),afterHeader=await header.boundingBox();assert.ok(beforeGrip&&afterGrip&&Math.abs(beforeGrip.y-afterGrip.y)<1,'drawer handle scrolled with content');assert.ok(beforeHeader&&afterHeader&&Math.abs(beforeHeader.y-afterHeader.y)<1,'drawer navigation scrolled with content');await scrollBody.evaluate(el=>{el.scrollTop=0});
    const palette=page.getByRole('button',{name:'Operator identification color',exact:true}),roster=page.getByLabel('Select operator',{exact:true}),actions=page.getByRole('button',{name:'Operator actions',exact:true});
    await palette.click();await roster.click();assert.equal(await palette.getAttribute('aria-expanded'),'false');assert.equal(await roster.getAttribute('aria-expanded'),'true');
    await actions.click();assert.equal(await roster.getAttribute('aria-expanded'),'false');assert.equal(await actions.getAttribute('aria-expanded'),'true');
    await palette.click();assert.equal(await actions.getAttribute('aria-expanded'),'false');await page.keyboard.press('Escape');assert.equal(await palette.getAttribute('aria-expanded'),'false');assert.ok(await palette.evaluate(el=>el===document.activeElement));
    for(const size of [{width:320,height:568},{width:430,height:932}]){await page.setViewportSize(size);await page.waitForFunction(()=>document.querySelector('.fw-studio-equipment-preview canvas')?.clientHeight>=96);const stage=await preview.boundingBox();const content=await scrollBody.boundingBox();assert.ok(stage&&stage.width>=150&&stage.height>=96,'narrow portrait collapsed stage');assert.ok(content&&content.height>0,'fixed navigation hid drawer content');}await page.setViewportSize({width:view.width,height:view.height});
   }
   assert.equal(await page.locator('.fw-studio-equipment-zones button').count(),6);
   const facewear=page.locator('[data-item-group="facewear"]');
   if(await facewear.isVisible()){
    await facewear.click();
    const faceMaterials=page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'MATERIALS',exact:true});
    if(await faceMaterials.isVisible()){
     await faceMaterials.click();
     assert.equal(await facewear.getAttribute('aria-pressed'),'true','facewear context lost');
     assert.equal(await page.locator('[data-appearance-group="head-solid"],[data-appearance-group="eye-frame"]').count(),0,'unrelated materials leaked');
    }
    await page.locator('[data-item-group="equipment"]').click();
   }
   if(view.name==='landscape'){
    const zones=await page.locator('.fw-studio-equipment-zones').evaluate(el=>({w:el.clientWidth,sw:el.scrollWidth,h:el.clientHeight,sh:el.scrollHeight}));
    assert.ok(zones.sh<=zones.h+2&&zones.sw<=zones.w+2,'landscape category targets clipped '+JSON.stringify(zones));
   }
   assert.equal(await page.locator('.fw-outfitter-gallery[data-slot=head]').getAttribute('data-optional-empty'),'true','head removal identity missing');
   assert.equal(await page.locator('.fw-outfitter-gallery[data-slot=head] [data-item-id="head-none"],.fw-outfitter-gallery[data-slot=head] [data-item-id="look:bare"]').count(),0,'empty head card still visible');
   assert.equal(await page.locator('.fw-studio-equipment-preview .campaign-kit-zoom,.fw-studio-equipment-preview .campaign-kit-preview-pose-toggle').count(),0,'duplicate renderer controls');
   const coldMs=Date.now()-started,initial=await page.evaluate(()=>({...window.__studioAcceptance}));
   const coldPhases=await page.evaluate(()=>Object.fromEntries(performance.getEntriesByType('measure').filter(e=>e.name.startsWith('studio-preview:')).map(e=>[e.name.slice('studio-preview:'.length),Math.round(e.duration)])));
   for(const phase of ['renderer-and-lighting','rig-construction','first-pose-and-draw'])assert.ok(Number.isFinite(coldPhases[phase]),'missing preview timing '+phase);
   await page.screenshot({path:output+'/'+view.name+'-items.png'});
   if(view.name!=='desktop'){
    await page.locator('[data-group="head"]').click();
    await page.locator('.fw-studio-equipment-drawer').waitFor({state:'hidden'});
    const overview=await preview.boundingBox();
    assert.ok(overview&&overview.height>=box.height,view.name+' overview did not recover stage space');
    await page.screenshot({path:output+'/'+view.name+'-overview.png'});
    await page.locator('[data-group="head"]').click();
    await page.locator('.fw-studio-equipment-drawer').waitFor({state:'visible'});
   }
   if(view.name==='desktop'){
    const stage=page.locator('.fw-studio-equipment-preview');
    await stage.focus();const initialZoom=Number(await stage.getAttribute('data-studio-zoom'));
    await stage.press('+');assert.ok(Number(await stage.getAttribute('data-studio-zoom'))<initialZoom,'keyboard zoom unavailable');
    await stage.hover();await page.mouse.wheel(0,140);
    await page.waitForFunction(z=>Number(document.querySelector('.fw-studio-equipment-preview')?.dataset.studioZoom)>z,initialZoom*.88);
    await stage.press('Home');assert.equal(Number(await stage.getAttribute('data-studio-zoom')),1);
    assert.match(await stage.getAttribute('data-studio-component-focus'),/^head:/);
    await stage.press('ArrowUp');const pitch=Number(await stage.getAttribute('data-studio-pitch'));assert.ok(Number.isFinite(pitch));const distance=Number(await stage.getAttribute('data-studio-manual-distance'));assert.ok(distance>0);await stage.press('ArrowRight');assert.equal(Number(await stage.getAttribute('data-studio-manual-distance')),distance,'manual orbit distance drifted');
    const equipped=page.locator('.fw-studio-item-host [data-item-id][data-equipped="true"]');
    const before=await equipped.first().getAttribute('data-item-id');
    const other=page.locator('[data-item-id="look:pasgt"][data-available="true"]').first();
    const alternative=before==='look:pasgt'?page.locator('[data-item-id="look:ach"][data-available="true"]').first():other;
    const wanted=await alternative.getAttribute('data-item-id');
    assert.ok(wanted&&wanted!==before,'No distinct validated helmet choice');
    await alternative.click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    await page.waitForFunction(()=>Number(document.querySelector('.fw-studio-equipment-preview')?.dataset.studioFeedbackCount??0)>0);
    await page.waitForFunction(()=>document.querySelector('.fw-studio-equipment-preview')?.dataset.studioEquipFeedback==='settled');
    await page.getByRole('button',{name:'Operator actions',exact:true}).click();
    await page.getByRole('button',{name:'UNDO ROOK',exact:true}).click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),before);
    await page.getByRole('button',{name:'REDO ROOK',exact:true}).click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    if(await page.getByRole('button',{name:'Operator actions',exact:true}).getAttribute('aria-expanded')!=='true')await page.getByRole('button',{name:'Operator actions',exact:true}).click();
    await page.getByRole('button',{name:'Compare saved look',exact:true}).click();
    await page.locator('.fw-studio-equipment[data-comparing=true]').waitFor({state:'visible'});
    assert.ok(await page.locator('.fw-studio-equipment-drawer').isHidden(),'comparison exposed draft editor');
    await page.screenshot({path:output+'/desktop-saved-comparison.png'});
    await page.getByRole('button',{name:'Return to editing',exact:true}).click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    const warmStart=Date.now();
    await page.getByLabel('Select operator',{exact:true}).click();await page.locator('[data-operator-id="moss"]').click();
    await page.getByLabel('Select operator',{exact:true}).click();await page.locator('[data-operator-id="rook"]').click();
    const warmMs=Date.now()-warmStart;
    await page.getByRole('button',{name:'Operator actions',exact:true}).click();
    await page.getByRole('button',{name:'LIBRARY',exact:true}).click();
    await page.getByRole('button',{name:'Historical references',exact:true}).click();
    await page.locator('.fw-studio-reference-host .reference-list').waitFor({state:'visible'});
    const references=page.locator('.fw-studio-reference-host');assert.ok(await references.locator('.reference-historical-panel').isHidden(),'research crowded the default look gallery');await references.getByRole('button',{name:'Research & compare',exact:true}).click();assert.ok(await references.locator('.reference-historical-panel').isVisible());assert.ok(await references.locator('.reference-list').isHidden());await references.getByRole('button',{name:'Browse looks',exact:true}).click();assert.ok(await references.locator('.reference-list').isVisible());assert.ok(await references.locator('.reference-historical-panel').isHidden());
    const faction=references.locator('[data-reference-selector="Faction"]');await faction.click();const factionChoices=references.getByRole('group',{name:'Faction choices'});await factionChoices.getByRole('searchbox').fill('zzzz-no-faction');assert.equal(await factionChoices.locator('[data-reference-value]:visible').count(),0);await factionChoices.getByRole('searchbox').fill('');await factionChoices.locator('[aria-pressed="true"]').click();assert.equal(await faction.getAttribute('aria-expanded'),'false');
    const role=references.locator('[data-reference-selector="Role"]');await role.click();await references.getByRole('group',{name:'Role choices'}).locator('[aria-pressed="true"]').click();
    const years=references.locator('[data-reference-year]');assert.ok(await years.count()>0);const year=await years.first().getAttribute('data-reference-year');await years.first().click();assert.equal(await references.getByLabel('Reference year',{exact:true}).inputValue(),year);assert.equal(await references.locator('[data-reference-year="'+year+'"]').getAttribute('aria-pressed'),'true');
    const inspection=references.locator('.reference-inspection-disclosure');assert.equal(await inspection.getAttribute('open'),null);await inspection.locator('summary').click();assert.ok(await inspection.locator('.reference-inspection').isVisible());
    await references.getByRole('button',{name:'Research & compare',exact:true}).click();const compare=references.locator('.reference-evolution-compare');if(await compare.count()){await compare.locator('summary').click();const portraits=compare.locator('.reference-compare-portrait');await portraits.nth(1).waitFor({state:'visible'});assert.equal(await portraits.count(),2);for(let i=0;i<2;i++){const frame=portraits.nth(i).locator('.reference-operator-thumbnail');await frame.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await frame.elementHandle(),{timeout:30000});assert.equal(await frame.getAttribute('data-thumbnail'),'rendered');}await compare.getByRole('button',{name:'Preview first',exact:true}).click();await compare.getByRole('button',{name:'Preview second',exact:true}).click();await compare.getByRole('button',{name:'Return to selected look',exact:true}).click();}await references.getByRole('button',{name:'Browse looks',exact:true}).click();
    const lookFrame=references.locator('.reference-operator-thumbnail').first();await lookFrame.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await lookFrame.elementHandle(),{timeout:30000});assert.equal(await lookFrame.getAttribute('data-thumbnail'),'rendered','historical full body thumbnail unavailable');assert.equal(await lookFrame.locator('img').count(),1);
    await page.screenshot({path:output+'/desktop-references.png'});
    await page.getByRole('button',{name:'BACK TO CUSTOMIZE',exact:true}).click();
    await page.getByRole('button',{name:'Operator actions',exact:true}).click();
    await page.getByRole('button',{name:'Carried Equipment',exact:true}).click();
    await page.locator('.fw-field-inventory[data-carry-mode="unified"]').waitFor({state:'visible'});
    assert.equal(await page.locator('.fw-studio-carry-heading strong').textContent(),'Carried Equipment');
    assert.ok(await page.locator('.fw-carry-zone-summary').count()>0,'missing storage contents summary');
    const carriers=page.locator('.fw-field-inventory-zones [data-carrier]');assert.equal(await carriers.locator('xpath=self::*[@aria-pressed="true"]').count(),1);
    if(await carriers.count()>1){const carrierId=await carriers.locator('xpath=self::*[@aria-pressed="false"]').first().getAttribute('data-carrier');assert.ok(carrierId);const target=carriers.locator('xpath=self::*[@data-carrier="'+carrierId+'"]');await target.click();assert.equal(await target.getAttribute('aria-pressed'),'true','clicked carrier was not selected');assert.equal(await page.locator('.fw-studio-equipment-preview').getAttribute('data-carry-highlight'),carrierId);assert.equal(await carriers.locator('xpath=self::*[@aria-pressed="true"]').count(),1);assert.ok((await page.locator('.fw-field-inventory-carrier-contents strong').textContent()).endsWith(' contents'));}
    assert.equal(await page.locator('.fw-field-inventory-automatic-details').count(),0,'duplicated inventory disclosure');assert.ok(await page.locator('.fw-studio-carry-ammo').getByText('Primary reserve',{exact:true}).isVisible());
    await page.screenshot({path:output+'/desktop-carry.png'});
    await page.getByRole('button',{name:'BACK TO ITEMS',exact:true}).click();
    await page.getByRole('button',{name:'Operator actions',exact:true}).click();
    await page.getByRole('button',{name:'LIBRARY',exact:true}).click();
    await page.getByRole('button',{name:'Saved presets',exact:true}).click();
    await page.screenshot({path:output+'/desktop-presets.png'});
    await page.getByLabel('Preset name',{exact:true}).fill('Studio acceptance');
    await page.getByRole('button',{name:'SAVE CURRENT',exact:true}).click();
    const preset=page.locator('[data-preset-name="Studio acceptance"]');assert.equal(await preset.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.fw-studio-library-content select[aria-label="Saved configuration"]').count(),0);await page.getByRole('button',{name:'New preset',exact:true}).click();assert.equal(await preset.getAttribute('aria-pressed'),'false');await preset.click();assert.equal(await page.getByLabel('Preset name',{exact:true}).inputValue(),'Studio acceptance');
    assert.equal(await page.locator('.fw-studio-preset-preview-label').textContent(),'Preview only · not applied');
    const stored=await page.evaluate(()=>localStorage.getItem('fieldwork3d.operator-studio-presets.v1'));await page.getByRole('button',{name:'DELETE',exact:true}).click();const deletion=page.getByRole('dialog',{name:'Delete preset'});await deletion.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('fieldwork3d.operator-studio-presets.v1')),stored,'cancel mutated preset library');
    await page.getByRole('button',{name:'SAVE CURRENT',exact:true}).click();const replace=page.getByRole('dialog',{name:'Replace preset'});await replace.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('fieldwork3d.operator-studio-presets.v1')),stored);
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork3d.operator-studio-presets.v1')??'{}').presets?.some(x=>x.name==='Studio acceptance')));
    await page.getByRole('button',{name:'BACK TO ITEMS',exact:true}).click();
    await page.locator('[data-group="weapons"]').click();
    const findToggle=page.getByRole('button',{name:'Search',exact:true}),weaponSearch=page.getByRole('searchbox',{name:'Find weapon or family'});
    assert.ok(await weaponSearch.isHidden(),'default browser wastes space on search input');await findToggle.click();await weaponSearch.waitFor({state:'visible'});await findToggle.click();assert.ok(await weaponSearch.isHidden());
    await page.getByRole('button',{name:'Saved builds',exact:true}).click();
    await page.locator('.fw-studio-arsenal-gallery .arsenal-shell').waitFor({state:'visible'});
    assert.equal(await page.locator('.fw-studio-arsenal-editor').isHidden(),true,'saved library entry opened editor prematurely');
    assert.ok(await page.locator('.fw-studio-arsenal-gallery').getByRole('button',{name:/Saved ·/}).count()>0,'saved build filter missing');
    await page.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true}).click();
    await preview.waitFor({state:'visible',timeout:30000});
    assert.equal(await page.locator('[data-group="weapons"]').getAttribute('aria-pressed'),'true','saved builds return lost weapon category');
    await page.locator('[data-group="head"]').click();
    await page.getByRole('button',{name:'Arsenal',exact:true}).click();
    await page.locator('.fw-studio-arsenal-gallery .arsenal-shell').waitFor({state:'visible'});
    await page.screenshot({path:output+'/desktop-arsenal.png'});
    await page.getByRole('button',{name:'OPEN WORKBENCH',exact:true}).first().click();
    await page.locator('.fw-studio-arsenal-editor .arsenal-wb-embedded canvas').waitFor({state:'visible',timeout:45000});
    await page.screenshot({path:output+'/desktop-workbench.png'});
    await page.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true}).click();
    await page.locator('.fw-studio-arsenal-gallery').waitFor({state:'visible'});
    await page.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true}).click();
    await preview.waitFor({state:'visible',timeout:30000});
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    await page.getByRole('button',{name:'View',exact:true}).click();
    await page.getByRole('button',{name:'Clothes only',exact:true}).click();
    assert.equal(await page.locator('.fw-studio-equipment-preview').getAttribute('data-clothes-only'),'true');
    await page.getByRole('button',{name:'Show full kit',exact:true}).click();
    assert.equal(await page.locator('.fw-studio-equipment-preview').getAttribute('data-clothes-only'),'false');
    await page.locator('[data-pose="crouch"]').click();
    const debugOpened=context.waitForEvent('page');
    await page.getByRole('button',{name:'DEBUG',exact:true}).click();
    const debug=await debugOpened,debugErrors=[];
    debug.on('pageerror',e=>debugErrors.push(e.message));
    await debug.waitForFunction(()=>document.querySelector('#preview')?.dataset.ready==='true',null,{timeout:45000});
    assert.equal(await debug.evaluate(()=>document.body.dataset.diagnosticOnly),'true');
    assert.equal(await debug.evaluate(()=>location.hash),'');
    assert.equal(await debug.locator('#poseAnimation').inputValue(),'crouch');
    assert.deepEqual(debugErrors,[]);
    await debug.screenshot({path:output+'/diagnostic-fixture.png'});
    await debug.close();
    report.push({view:view.name,coldMs,coldPhases,warmMs,initial,final:await page.evaluate(()=>({...window.__studioAcceptance}))});
    if(process.env.STUDIO_CATALOG_AUDIT==='1'){
     // Burst equips on the same rig, before previous feedback has settled.
     if(await page.locator('[data-group="head"]').getAttribute('aria-pressed')!=='true')await page.locator('[data-group="head"]').click();
     const items=page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'ITEMS',exact:true});if(await items.isVisible()&&await items.getAttribute('aria-pressed')!=='true')await items.click();
     const base=page.locator('[data-item-group="equipment"]');if(await base.isVisible()&&await base.getAttribute('aria-pressed')!=='true')await base.click();
     const headCards=page.locator('.fw-studio-item-host');
     for(let i=0;i<8;i++){
      const option=headCards.locator('[data-item-id="look:'+(i%2?'ach':'pasgt')+'"][data-available="true"]');
      if(await option.getAttribute('data-equipped')!=='true')await option.click();
     }
     await page.waitForFunction(()=>document.querySelector('.fw-studio-equipment-preview')?.dataset.studioEquipFeedback==='settled');
     const stability=await page.locator('.fw-studio-equipment-preview').evaluate(el=>({checks:Number(el.dataset.studioScaleChecks??0),failures:Number(el.dataset.studioScaleFailures??0)}));
     assert.ok(stability.checks>0);assert.equal(stability.failures,0,'operator body scale changed during rapid equipment selections');report.push({view:'rapid-equip-scale',...stability});
     const viewButton=page.getByRole('button',{name:'View',exact:true});
     if(await viewButton.getAttribute('aria-expanded')==='true')await viewButton.click();
     if(await page.locator('[data-group="weapons"]').getAttribute('aria-pressed')!=='true')await page.locator('[data-group="weapons"]').click();
     if(await page.locator('[data-secondary-tab]').isVisible()){
      await page.locator('[data-secondary-tab]').click();
      const secondary=page.locator('[data-secondary-gallery]');
      await secondary.waitFor({state:'visible'});
      assert.equal(await secondary.locator('[data-secondary-model]').count(),4,'secondary model choices missing');
      const sidearmFrames=secondary.locator('[data-thumbnail]');for(let i=0;i<await sidearmFrames.count();i++){const frame=sidearmFrames.nth(i);await frame.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await frame.elementHandle(),{timeout:30000});}
      assert.equal(await secondary.locator('[data-thumbnail="unavailable"]').count(),0,'secondary preview missing');
      const favorite=secondary.locator('.fw-studio-card-favorite').first();const oldFav=await favorite.getAttribute('aria-pressed');await favorite.click();assert.notEqual(await favorite.getAttribute('aria-pressed'),oldFav);await favorite.click();assert.equal(await favorite.getAttribute('aria-pressed'),oldFav);
      await secondary.getByRole('button',{name:'Search sidearms',exact:true}).click();await secondary.getByRole('searchbox',{name:'Find sidearm'}).fill('Glock 26');await secondary.getByRole('button',{name:'Find',exact:true}).click();assert.equal(await secondary.locator('[data-secondary-model="glock-g26"]').count(),1);assert.equal(await secondary.locator('[data-secondary-model]').count(),1);await secondary.getByRole('button',{name:'Clear filters',exact:true}).click();assert.equal(await secondary.locator('[data-secondary-model]').count(),4);
      await secondary.getByRole('button',{name:'Expand catalog',exact:true}).click();assert.equal(await secondary.getAttribute('data-expanded-catalog'),'true');await secondary.getByRole('button',{name:'Carousel',exact:true}).click();assert.equal(await secondary.getAttribute('data-expanded-catalog'),null);
      await secondary.getByRole('button',{name:'Other families',exact:true}).click();const referencesOnly=secondary.locator('[data-sidearm-reference]');assert.ok(await referencesOnly.count()>0);assert.equal(await secondary.locator('[data-secondary-model]').count(),0);const otherFrame=referencesOnly.first().locator('[data-thumbnail]');await otherFrame.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await otherFrame.elementHandle(),{timeout:30000});assert.equal(await otherFrame.getAttribute('data-thumbnail'),'rendered');assert.match(await referencesOnly.first().textContent(),/not issuable/);await secondary.getByRole('button',{name:'Models',exact:true}).click();
      const available=secondary.locator('[data-secondary-model]:not([data-secondary-model="none"]):not(:disabled)');
      if(await available.count()){
       await available.first().click();const beltDialog=page.getByRole('dialog',{name:'Fit Duty Belt'});if(await beltDialog.isVisible())await beltDialog.getByRole('button',{name:'Confirm',exact:true}).click();
       const finish=secondary.locator('[data-secondary-group="finish"]');await finish.click();
       assert.equal(await secondary.locator('[data-secondary-option]').count(),3,'missing inline sidearm finishes');
       await secondary.locator('[data-secondary-option="coyote"]:not(:disabled)').click();
       assert.equal(await secondary.locator('[data-secondary-option="coyote"]').getAttribute('data-equipped'),'true');
       await secondary.locator('[data-secondary-group="models"]').click();
       assert.equal(await secondary.locator('[data-secondary-model]').count(),4);
      }
      const carry=page.locator('.fw-studio-subcategories').getByRole('button',{name:'Carry',exact:true});await carry.click();const add=page.getByRole('button',{name:'Add one sidearm spare magazine',exact:true});if(await add.count()&&await add.isEnabled()){const row=page.locator('.fw-studio-carry-ammo .fw-field-inventory-automatic-row').filter({hasText:'Sidearm spare magazines'});const before=Number(await row.locator('span').textContent());await add.click();assert.equal(Number(await row.locator('span').textContent()),before+1);await page.getByRole('button',{name:'Remove one sidearm spare magazine',exact:true}).click();assert.equal(Number(await row.locator('span').textContent()),before);}await page.getByRole('button',{name:'BACK TO ITEMS',exact:true}).click();
      await page.locator('.fw-studio-subcategories [data-slot="primary"]').click();
     }
     const slots=[['weapons','primary'],['head','head'],['clothing','top'],['clothing','legs'],['clothing','hands'],['clothing','feet'],['armor','armor'],['gear','rig'],['gear','belt'],['gear','backpack'],['equipment','medical'],['equipment','utility']]; // Tactical consumables are intentionally routed through Carry, not catalogOutfitterSources.
     const audit=[];
     for(const [group,slot] of slots){
      const category=page.locator('[data-group="'+group+'"]');
      if(await category.getAttribute('aria-pressed')!=='true')await category.click();
      const sub=page.locator('.fw-studio-subcategories [data-slot="'+slot+'"]');
      if(await sub.count()&&await sub.getAttribute('aria-pressed')!=='true')await sub.click();
      const gallery=page.locator('.fw-studio-item-host .fw-outfitter-gallery[data-slot="'+slot+'"]');
      await gallery.waitFor({state:'visible'});
      const cards=gallery.locator('[data-item-id]');
      if(slot==='primary'){
       const allCount=await cards.count();await page.locator('[data-weapon-class="smg"]').click();
       assert.ok(await cards.count()>1&&await cards.count()<allCount,'weapon class filter did not narrow catalog');
       if(!await gallery.locator('[data-item-id][data-equipped="true"]').count())assert.equal(await page.locator('[data-equipped-shortcut]').count(),1,'missing equipped shortcut');
       await page.locator('[data-weapon-class="all"]').click();assert.equal(await cards.count(),allCount);
       await page.locator('[data-weapon-browse="family"]').click();
       await page.locator('[data-weapon-family="hk"]').click();
       assert.ok(await cards.count()<allCount&&await cards.count()>1,'family filter failed');
       assert.equal(await cards.filter({hasText:'G3A3'}).count(),1);
       assert.equal(await cards.filter({hasText:'MP5A3'}).count(),1);
       await page.locator('[data-weapon-browse="class"]').click();
       await page.locator('[data-weapon-class="smg"]').click();
       assert.equal(await cards.filter({hasText:'G3A3'}).count(),0);
       assert.equal(await cards.filter({hasText:'MP5A3'}).count(),1);
       await page.getByRole('button',{name:'Clear filters',exact:true}).click();
       assert.equal(await cards.count(),allCount);
       const equippedId=await gallery.locator('[data-item-id][data-equipped="true"]').getAttribute('data-item-id');
       const model=gallery.locator('.fw-studio-weapon-card').filter({has:page.locator('[data-item-id][data-equipped="false"]')}).first();
       const modelId=await model.locator('[data-item-id]').getAttribute('data-item-id');
       const favorite=model.locator('.fw-studio-card-favorite');assert.equal(await favorite.getAttribute('aria-pressed'),'false');
       await favorite.click();assert.equal(await favorite.getAttribute('aria-pressed'),'true');
       assert.equal(await gallery.locator('[data-item-id][data-equipped="true"]').getAttribute('data-item-id'),equippedId,'favorite equipped an alternative');
       await page.locator('[data-weapon-browse="favorites"]').click();assert.equal(await cards.count(),1);assert.equal(await page.locator('[data-equipped-shortcut]').count(),1);
       assert.equal(await gallery.locator('[data-item-id="'+modelId+'"]').count(),1);
       await page.getByRole('button',{name:'Clear filters',exact:true}).click();await model.locator('.fw-studio-card-favorite').click();
       await page.getByRole('button',{name:'Expand catalog',exact:true}).click();assert.equal(await gallery.getAttribute('data-expanded-catalog'),'true');assert.equal(await cards.count(),allCount);
       await page.getByRole('button',{name:'Carousel',exact:true}).click();assert.equal(await gallery.getAttribute('data-expanded-catalog'),null);
      }
      for(let i=0;i<await cards.count();i++){
       const card=cards.nth(i);await card.scrollIntoViewIfNeeded();
       const frame=card.locator('[data-thumbnail]');
       await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await frame.elementHandle(),{timeout:20000});
       audit.push({slot,id:await card.getAttribute('data-item-id'),state:await frame.getAttribute('data-thumbnail')});
      }
      await gallery.locator('.fw-outfitter-gallery-scroll').evaluate(el=>{el.scrollLeft=0;});
      await page.screenshot({path:output+'/catalog-'+slot+'.png'});
     }
     await writeFile(output+'/catalog-audit.json',JSON.stringify(audit,null,2));
     const missing=audit.filter(x=>x.state==='unavailable');
     report.push({view:'catalog',total:audit.length,missing,states:audit.reduce((acc,x)=>(acc[x.state]=(acc[x.state]??0)+1,acc),{})});
     assert.ok(audit.length>=122,'catalog coverage regressed after optional empty cards removed');
     assert.deepEqual(missing,[],'equipment thumbnail coverage regressed');
     const isolation=await page.locator('.fw-studio-equipment-preview').evaluate(el=>({checks:Number(el.dataset.thumbnailIsolationChecks??0),failures:Number(el.dataset.thumbnailIsolationFailures??0)}));
     assert.ok(isolation.checks>0,'no live-pose isolation witnesses');
     assert.equal(isolation.failures,0,'catalog capture changed live pose or idle baseline');
     assert.equal(await page.locator('.fw-studio-equipment-preview').evaluate(el=>Number(el.dataset.studioScaleFailures??0)),0,'body scale changed during catalog browsing');
     report.push({view:'thumbnail-isolation',...isolation});
     assert.ok(audit.every(x=>['rendered','empty','restricted','unavailable'].includes(x.state)),'unresolved catalog state');
     await page.locator('[data-group="equipment"]').waitFor({state:'visible'});
     await page.locator('.fw-studio-subcategories').getByRole('button',{name:'Carry',exact:true}).click();
     await page.locator('.fw-field-inventory[data-carry-mode="unified"]').waitFor({state:'visible'});
     await page.screenshot({path:output+'/catalog-carry.png'});
     await page.getByRole('button',{name:'BACK TO ITEMS',exact:true}).click();
     const accessories=[];
     for(const [group,slot,kind] of [['head','head','facewear'],['head','head','eyewear'],['head','head','headset'],['clothing','legs','knees'],['clothing','hands','wrist']]){
      const groupButton=page.locator('[data-group="'+group+'"]');
      if(await groupButton.getAttribute('aria-pressed')!=='true')await groupButton.click();
      const sub=page.locator('.fw-studio-subcategories [data-slot="'+slot+'"]');
      if(await sub.count()&&await sub.getAttribute('aria-pressed')!=='true')await sub.click();
      const items=page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'ITEMS',exact:true});
      if(await items.isVisible()&&await items.getAttribute('aria-pressed')!=='true')await items.click();
      await page.locator('[data-item-group="'+kind+'"]').click();
      const rail=page.locator('.fw-studio-appearance-host .fw-studio-appearance-choices').first();
      await rail.waitFor({state:'visible'});
      const cards=rail.locator('[data-choice-id]');
      assert.ok(await cards.count()>0,kind+' accessory coverage absent');
      for(let i=0;i<await cards.count();i++){
       const card=cards.nth(i);await card.scrollIntoViewIfNeeded();
       const frame=card.locator('[data-thumbnail]');
       await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await frame.elementHandle(),{timeout:20000});
       accessories.push({kind,id:await card.getAttribute('data-choice-id'),state:await frame.getAttribute('data-thumbnail')});
      }
      await rail.evaluate(el=>{el.scrollLeft=0;});
      await page.screenshot({path:output+'/accessories-'+kind+'.png'});
     }
     await page.locator('[data-group="head"]').click();
     await page.locator('[data-item-group="equipment"]').click();
     await page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'DETAILS',exact:true}).click();
     const shellSection=page.locator('[data-detail-section="Shell & fit"]');if(await shellSection.count())await shellSection.click();
     const helmetCut=page.locator('[data-appearance-group="helmet-cut"]');
     if(await helmetCut.count()){
      await helmetCut.click();
      const frames=page.locator('.fw-studio-appearance-host [data-thumbnail]');
      assert.ok(await frames.count()>=3,'helmet cuts lack visual cards');
      for(let i=0;i<await frames.count();i++){const frame=frames.nth(i);await frame.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await frame.elementHandle(),{timeout:20000});assert.equal(await frame.getAttribute('data-thumbnail'),'rendered');}
     }
     assert.equal(await page.locator('.fw-studio-detail-index').count(),0,'redundant helmet section rail');const structure=page.locator('[data-appearance-group="helmet-structure"]');if(await structure.count()){await structure.click();const controls=page.locator('.fw-studio-appearance-choices[data-compact-toggles="true"]');assert.equal(await controls.count(),1);assert.ok(await controls.locator('[data-compact-toggle="true"]').count()>=3);assert.equal(await controls.locator('[data-thumbnail]').count(),0);}
     await page.getByRole('button',{name:'Identity',exact:true}).click();
     await page.locator('[data-appearance-group="identity-skin"]').click();
     assert.equal(await page.locator('.fw-studio-equipment-preview').getAttribute('data-visible-face'),'true');
     await page.getByRole('button',{name:'View',exact:true}).click();
     await page.getByRole('button',{name:'Front',exact:true}).click();
     await page.getByRole('button',{name:'View',exact:true}).click();
     await page.screenshot({path:output+'/identity-inspection.png'});
     const skinChoices=page.locator('.fw-studio-appearance-host [data-choice-id]');
     const savedSkin=await skinChoices.locator('xpath=self::*[@aria-pressed="true"]').getAttribute('data-choice-id');
     assert.ok(savedSkin,'baseline skin selection missing');
     const alternateSkin=skinChoices.locator('xpath=self::*[@aria-pressed="false" and not(@disabled)]').first();
     const chosenSkin=await alternateSkin.getAttribute('data-choice-id');
     assert.ok(chosenSkin&&chosenSkin!==savedSkin);
     await alternateSkin.click();
     await page.waitForFunction(id=>document.querySelector('.fw-studio-appearance-host [data-choice-id="'+id+'"][aria-pressed="true"]'),chosenSkin);
     const actions=page.getByRole('button',{name:'Operator actions',exact:true});
     await actions.click();
     await page.getByRole('button',{name:'Restore saved appearance',exact:true}).click();await page.getByRole('dialog',{name:'Restore saved appearance'}).getByRole('button',{name:'Confirm',exact:true}).click();
     await page.waitForFunction(id=>document.querySelector('.fw-studio-appearance-host [data-choice-id="'+id+'"][aria-pressed="true"]'),savedSkin);
     if(await actions.getAttribute('aria-expanded')!=='true')await actions.click();
     await page.getByRole('button',{name:'UNDO ROOK',exact:true}).click();
     await page.waitForFunction(id=>document.querySelector('.fw-studio-appearance-host [data-choice-id="'+id+'"][aria-pressed="true"]'),chosenSkin);
     if(await actions.getAttribute('aria-expanded')!=='true')await actions.click();
     await page.getByRole('button',{name:'REDO ROOK',exact:true}).click();
     await page.waitForFunction(id=>document.querySelector('.fw-studio-appearance-host [data-choice-id="'+id+'"][aria-pressed="true"]'),savedSkin);
     if(await actions.getAttribute('aria-expanded')==='true')await actions.click();
     report.push({view:'restore-appearance',restored:true,undoRedo:true});
     await page.getByRole('button',{name:'‹ Back to equipment',exact:true}).click();
     assert.equal(await page.locator('.fw-studio-equipment-preview').getAttribute('data-visible-face'),'false');
     await page.getByRole('button',{name:'Operator identification color',exact:true}).click();
     const color=page.locator('.fw-studio-color-menu [aria-pressed="false"]').first();const chosenColor=await color.getAttribute('data-squad-color');await color.click();
     await page.getByRole('button',{name:'Operator identification color',exact:true}).click();assert.equal(await page.locator('.fw-studio-color-menu [aria-pressed="true"]').getAttribute('data-squad-color'),chosenColor);await page.getByRole('button',{name:'Operator identification color',exact:true}).click();
     // Real material rails and physical detail cards, no platform menus.
     await page.locator('[data-group="clothing"]').click();
     const top=page.locator('.fw-studio-subcategories [data-slot="top"]');
     if(await top.getAttribute('aria-pressed')!=='true')await top.click();
     await page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'MATERIALS',exact:true}).click();
     const fabric=page.locator('[data-appearance-group="fabric"]');
     if(await fabric.count())await fabric.click();
     const camo=page.locator('[data-material-mode="camo"]');
     if(await camo.count()){
      await camo.click();
      assert.ok(await page.locator('.fw-studio-camo-library .fw-studio-print-card').count()>0,'camo mode empty');
      await page.locator('.fw-studio-material-filters summary').first().click();
      assert.equal(await page.locator('.fw-studio-camo-library select').count(),0,'native camouflage filter');
      await page.locator('[data-material-mode="favorites"]').click();
      await page.locator('[data-material-mode="solid"]').click();
      assert.ok(await page.locator('.fw-studio-camo-library').isHidden(),'camo library remained under solids');
      const materialActions=page.locator('.fw-studio-material-actions');if(await materialActions.count()){assert.ok(await materialActions.isVisible(),'material actions hidden in solid mode');const ids=await materialActions.locator('[data-choice-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.choiceId));assert.equal(new Set(ids).size,ids.length);for(const id of ids)assert.equal(await page.locator('.fw-studio-appearance-host [data-choice-id="'+id+'"]').count(),1,'duplicate material action');await camo.click();assert.ok(await materialActions.isVisible(),'material actions hidden in camo mode');await page.locator('[data-material-mode="solid"]').click();}
     }
     await page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'DETAILS',exact:true}).click();
     const sleeves=page.locator('[data-appearance-group="sleeves"]');
     if(await sleeves.count()){
      await sleeves.click();const frames=page.locator('.fw-studio-appearance-host [data-thumbnail]');
      assert.ok(await frames.count()>1,'sleeve finishes lack visual cards');
      for(let i=0;i<await frames.count();i++){const frame=frames.nth(i);await frame.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.dataset.thumbnail!=='pending',await frame.elementHandle(),{timeout:20000});assert.equal(await frame.getAttribute('data-thumbnail'),'rendered');}
     }
     await page.locator('[data-group="head"]').click();
     await page.locator('.fw-studio-drawer-tabs').getByRole('button',{name:'ITEMS',exact:true}).click();
     assert.equal(await page.locator('.fw-studio-equipment-preview').getAttribute('data-visible-face'),'false');
     await writeFile(output+'/accessory-audit.json',JSON.stringify(accessories,null,2));
     report.push({view:'accessory-catalog',total:accessories.length,missing:accessories.filter(x=>x.state==='unavailable'),states:accessories.reduce((acc,x)=>(acc[x.state]=(acc[x.state]??0)+1,acc),{})});
     assert.ok(accessories.length>=26,'accessory coverage regressed');
     assert.deepEqual(accessories.filter(x=>x.state==='unavailable'),[],'accessory thumbnail coverage regressed');
     assert.ok(accessories.every(x=>['rendered','empty','restricted'].includes(x.state)),'unresolved accessory catalog state');
     for(const id of ['medical-trauma','utility-nvg'])assert.ok(audit.some(x=>x.id===id&&x.state==='rendered'),'authored catalog preview regression: '+id);
    }
   }else report.push({view:view.name,coldMs,coldPhases,initial,final:await page.evaluate(()=>({...window.__studioAcceptance}))});
   assert.deepEqual(errors,[],view.name+' page errors');
  }catch(error){await page.screenshot({path:output+'/'+view.name+'-failure.png'}).catch(()=>{});throw Error(view.name+': '+String(error)+' · page errors: '+errors.join(' / '));}
  finally{await context.close();}
 }
 // Real authoritative entry points, not standalone draft emulation.
 for(const mode of ['quick','campaign']){
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const key=mode==='quick'?'fieldwork3d.quickplay-cosmetics.v1':'fieldwork3d.dispatch-campaign.v1';
  const saved=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const overlay=page.locator('.fw-contextual-studio-overlay');
  const open=async()=>{
   if(mode==='quick'){
    if(!await page.locator('#operationsBoard').isVisible())await page.locator('#operationsBoardToggle').click();
    const rook=page.locator('#operationsBoard details[data-squad-card="rook"]');
    if(!await rook.evaluate(el=>el.open))await rook.locator(':scope > summary').click();
    await rook.locator('.fw-squad-actions button').filter({hasText:'APPEARANCE'}).click();
   }else{
    await page.locator('#campaign-tab-personnel').click();
    const person=page.locator('.campaign-person').first();
    // Personnel exposes an accessible appearance action, distinct from the
    // Armory-only APPEARANCE · OPEN STUDIO button.
    await person.getByRole('button',{name:/^Edit .* appearance in Operator Studio$/}).click();
   }
   await overlay.locator('canvas').first().waitFor({state:'visible',timeout:45000});
  };
  try{
   await page.goto(origin+'/index.html'+(mode==='quick'?'?fixedSite=1':''),{waitUntil:'domcontentloaded'});
   if(mode==='quick')await page.locator('#operationsBoardToggle:visible').waitFor({timeout:45000});
   else{
    await page.locator('.campaign-landing-primary').click({timeout:45000});
    await page.getByRole('button',{name:/^DISPATCH —/}).click();
    await page.getByRole('button',{name:'CREATE DISPATCH',exact:true}).click();
  await page.getByRole('button',{name:'OPEN HEADQUARTERS',exact:true}).click();
    await page.locator('#campaign-tab-personnel').waitFor({timeout:45000});
   }
   await open();
   const before=await saved(),name='STUDIO TEST '+mode.toUpperCase();
   // Scope-specific removal must remain in the detached mode draft.
   const headCategory=overlay.locator('[data-group="head"]');
   if(await headCategory.isVisible()){
    if(await headCategory.getAttribute('aria-pressed')!=='true')await headCategory.click();
    const clear=overlay.locator('[data-studio-clear-category="head"]');
    await clear.waitFor({state:'visible'});
    const issued=overlay.locator('.fw-studio-item-host [data-item-id][data-equipped="true"]').first();
    if(await issued.count()){
     const originalItem=await issued.getAttribute('data-item-id');
     await clear.click();const confirm=overlay.getByRole('dialog',{name:'Clear Head'});await confirm.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await issued.getAttribute('data-item-id'),originalItem,'cancel changed equipment');await clear.click();await confirm.getByRole('button',{name:'Confirm',exact:true}).click();
     assert.equal(await saved(),before,mode+' category clear published before Apply');
     const current=overlay.locator('.fw-studio-item-host [data-item-id][data-equipped="true"]').first();
     if(!await current.count()||await current.getAttribute('data-item-id')!==originalItem){
      const menu=overlay.getByRole('button',{name:'Operator actions',exact:true});if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
      await overlay.getByRole('button',{name:/^UNDO /}).click();
      await overlay.locator('.fw-studio-item-host [data-item-id="'+originalItem+'"][data-equipped="true"]').waitFor({state:'visible'});
      assert.equal(await saved(),before,mode+' category undo published draft');
      if(await menu.getAttribute('aria-expanded')==='true')await menu.click();
     }
    }
    await headCategory.click();
   }
   assert.equal(await overlay.getByRole('button',{name:'View',exact:true}).isVisible(),false,'player-facing debug menu visible');
   const armor=overlay.locator('[data-group="armor"]');if(await armor.isVisible()){
    if(await armor.getAttribute('aria-pressed')!=='true')await armor.click();
    await page.waitForFunction(()=>document.querySelector('.fw-contextual-studio-overlay .fw-studio-equipment-preview')?.dataset.studioPose==='high');
    await armor.click();
   }
   const rename=overlay.getByRole('button',{name:'Rename operator',exact:true});
   await rename.click();
   const renameDialog=overlay.getByRole('dialog',{name:'Rename operator'});await renameDialog.getByLabel('Operator callsign').fill(name);await renameDialog.getByRole('button',{name:'Rename',exact:true}).click();
   await overlay.getByLabel('Select operator',{exact:true}).filter({hasText:name}).waitFor({state:'visible'});
   assert.equal(await saved(),before,mode+' published before Apply');
   const resetMenu=overlay.getByRole('button',{name:'Operator actions',exact:true});if(await resetMenu.getAttribute('aria-expanded')!=='true')await resetMenu.click();await overlay.getByRole('button',{name:'RESET ALL',exact:true}).click();const resetDialog=overlay.getByRole('dialog',{name:'Reset all changes'});await resetDialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.ok(await overlay.getByLabel('Select operator',{exact:true}).filter({hasText:name}).isVisible());assert.equal(await saved(),before,'reset cancellation published a draft');
   const operatorMenu=overlay.getByRole('button',{name:'Operator actions',exact:true});
   if(await operatorMenu.getAttribute('aria-expanded')==='true')await operatorMenu.click();
   const discard=overlay.getByRole('dialog',{name:'Discard unapplied changes'});const back=overlay.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true});for(let i=0;i<4&&!await discard.isVisible();i++)await back.click();await discard.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await saved(),before,'discard cancellation published a draft');assert.ok(await overlay.getByLabel('Select operator',{exact:true}).filter({hasText:name}).isVisible());
   const apply=overlay.getByRole('button',{name:'APPLY CHANGES',exact:true});
   if(mode==='campaign'){
    await page.evaluate(k=>{const original=Storage.prototype.setItem;window.__studioRestoreStorage=()=>{Storage.prototype.setItem=original;};Storage.prototype.setItem=function(key,value){if(key===k)throw Error('Acceptance save failure');return original.call(this,key,value);};},key);
    await apply.click();
    assert.equal(await saved(),before,'failed save changed campaign payload');
    assert.ok(await overlay.isVisible(),'failed save discarded draft');
    assert.match(await overlay.locator('.fw-contextual-studio-actions [role="status"]').textContent(),/Could not save/);
    await page.evaluate(()=>window.__studioRestoreStorage());
   }
   await page.screenshot({path:output+'/'+mode+'-contextual-draft.png'});
   // Capture the actual contextual host at phone dimensions, not only the
   // detached Studio preview. Keep the same authoritative draft and restore
   // desktop before the existing save assertions.
   for(const size of [{name:'portrait',width:390,height:844},{name:'landscape',width:844,height:390}]){
    await page.setViewportSize({width:size.width,height:size.height});
    const stage=overlay.locator('.fw-studio-equipment-preview canvas');
    await stage.waitFor({state:'visible'});
    const bounds=await stage.boundingBox();assert.ok(bounds&&bounds.width>=150&&bounds.height>=110,mode+' '+size.name+' collapsed stage');
    const shell=overlay.locator('.fw-studio-shell');
    const geometry=await shell.evaluate(el=>({w:el.clientWidth,sw:el.scrollWidth}));
    assert.ok(geometry.sw<=geometry.w+2,mode+' '+size.name+' horizontal overflow');
    const bodyScroll=await page.evaluate(()=>({top:window.scrollY,width:document.documentElement.clientWidth}));
    assert.equal(bodyScroll.top,0,mode+' '+size.name+' outer page scrolled');
    await page.screenshot({path:output+'/'+mode+'-contextual-'+size.name+'.png'});
    const head=overlay.locator('[data-group="head"]');
    if(await head.getAttribute('aria-pressed')!=='true')await head.click();
    await overlay.locator('.fw-studio-equipment-drawer').waitFor({state:'visible'});
    await page.screenshot({path:output+'/'+mode+'-contextual-'+size.name+'-items.png'});
    await head.click();
   }
   await page.setViewportSize({width:1280,height:800});
   await apply.click();
   await overlay.waitFor({state:'detached',timeout:30000});
   const after=await saved();assert.ok(after&&after.includes(name),mode+' callsign did not persist');
   if(mode==='campaign'){const a=JSON.parse(before),b=JSON.parse(after);assert.equal(b.funds,a.funds,'appearance rename spent funds');}
   assert.deepEqual(errors,[],mode+' contextual page errors');
   report.push({view:mode+'-contextual',explicitCommit:true,saveRollback:mode==='campaign'});
  }catch(error){await page.screenshot({path:output+'/'+mode+'-contextual-failure.png'}).catch(()=>{});throw Error(mode+' contextual: '+String(error)+' · page errors: '+errors.join(' / '));}
  finally{await context.close();}
 }
}finally{
 await mkdir(output,{recursive:true});
 await writeFile(output+'/metrics.json',JSON.stringify(report,null,2));
 await browser?.close();server.kill();
}
console.log('Studio unified browser acceptance',JSON.stringify(report));
