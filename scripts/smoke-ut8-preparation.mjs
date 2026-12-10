/** Production Quick Play preparation UX witness. No save/DOM mutation. */
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root='reports/ut8-preparation',port=4289,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const report={schema:1,commit:process.env.GITHUB_SHA??null,views:[],limitations:['Emulated Chromium, not physical Safari.','Visual equipment choices use actual browser clicks/taps; native scenario selects are not physical-device picker measurements.','Task wall time includes browser automation and readiness waits.']};
const check=(x,msg)=>{if(!x)throw Error(msg);};
await mkdir(root,{recursive:true});
let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 check(ready,'Vite unavailable');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [name,width,height] of [['desktop',1440,900],['portrait',390,844],['landscape',844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:name!=='desktop',isMobile:name!=='desktop'});
  const page=await ctx.newPage(),row={name,width,height,tasks:[],errors:[]};report.views.push(row);
  page.setDefaultTimeout(15000);page.on('pageerror',e=>row.errors.push(e.message));
  await page.addInitScript(()=>{window.__ut8Prep={pointerdown:0,click:0,change:0};for(const k of Object.keys(window.__ut8Prep))document.addEventListener(k,()=>window.__ut8Prep[k]++,true);});
  const snapshot=()=>page.evaluate(()=>{
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]');};
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
   const prep=document.querySelector('.fw-quick-config-squad-prep'),ready=document.querySelector('.fw-quick-config-squad-prep .fw-equipment-readiness');
   const controls=prep?[...prep.querySelectorAll('button,select,summary')].filter(visible).map(e=>({tag:e.tagName,label:e.getAttribute('aria-label')??e.textContent.trim().slice(0,120),disabled:!!e.disabled,...rect(e)})):[];
   const viewer=prep?.querySelector('.fw-quick-config-operator-preview');
   return {inputs:{...window.__ut8Prep},open:prep?.open??false,readiness:ready?.innerText??null,selected:prep?.querySelector('.fw-prep-squad-tab[aria-current=true]')?.getAttribute('aria-label')??null,controls,selects:controls.filter(c=>c.tag==='SELECT').length,preview:viewer?rect(viewer):null,canvases:viewer?.querySelectorAll('canvas').length??0,documentOverflow:document.documentElement.scrollWidth>innerWidth+2,scrollContainers:prep?[...prep.querySelectorAll('*')].filter(e=>visible(e)&&e.scrollHeight>e.clientHeight+3&&['auto','scroll'].includes(getComputedStyle(e).overflowY)).length:0};
  });
  const tap=async l=>name==='desktop'?l.click():l.tap();
  const task=async(id,fn)=>{
   const before=await snapshot(),start=performance.now();let error=null;
   try{await fn();}catch(e){error=String(e.message??e);}
   const after=await snapshot();row.tasks.push({id,ok:!error,error,before,after,elapsedMs:performance.now()-start,inputs:Object.fromEntries(Object.keys(after.inputs).map(k=>[k,after.inputs[k]-before.inputs[k]]))});
   await page.screenshot({path:root+'/'+name+'-'+id+'.png',timeout:20000}).catch(e=>row.errors.push(e.message));
   return !error;
  };
  try{
   await page.goto(origin+'/?quick=1&seed=23',{waitUntil:'domcontentloaded'});
   await page.locator('#breach3dCanvas').waitFor({state:'visible',timeout:60000});
   if(await page.locator('#briefingClose').isVisible())await tap(page.locator('#briefingClose'));
   const setup=page.getByRole('dialog',{name:'Quick Play mission setup'});
   const prep=setup.locator('.fw-quick-config-squad-prep');
   const opened=await task('open-setup',async()=>{await tap(page.locator('#siteSettingsToggle'));await tap(page.locator('#quickPlaySetup'));await setup.waitFor({state:'visible'});});
   if(!opened)continue;
   const prepared=await task('open-squad',async()=>{await tap(prep.locator('summary').first());await prep.locator('.fw-prep-squad-rail').waitFor({state:'visible'});check(await prep.locator('.fw-prep-squad-tab').count()===4,'Expected four squad choices');await prep.locator('.fw-quick-config-operator-preview canvas').waitFor({state:'visible',timeout:30000});});
   if(!prepared)continue;
   await task('select-second',async()=>{await tap(prep.locator('.fw-prep-squad-tab').nth(1));check(await prep.locator('.fw-prep-squad-tab').nth(1).getAttribute('aria-current')==='true','Second operator not selected');});
   await task('select-first',async()=>{await tap(prep.locator('.fw-prep-squad-tab').first());check(await prep.locator('.fw-prep-squad-tab').first().getAttribute('aria-current')==='true','First operator not selected');});
   const previewVisible=async()=>{
    const s=await snapshot(),p=s.preview;
    check(p&&p.h>=120&&p.w>=140&&p.x>=0&&p.y>=0&&p.x+p.w<=width+1&&p.y+p.h<=height+1,'Operator stage not entirely in view: '+JSON.stringify(p));
    check(s.canvases===1&&!s.documentOverflow,'Preview canvas count or document overflow invalid');
    check(await page.evaluate(()=>{const e=document.querySelector('.fw-quick-config-operator-preview canvas');if(!e)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'Operator preview is occluded');
   };
   await task('visible-operator-stage',previewVisible);
   await task('shield-choice-layout',async()=>{
    const cards=prep.locator('[aria-label="Protective equipment · shields"] button[data-shield-model]');
    check(await cards.count()===3,'Shield choices missing');
    const bounds=await cards.evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
    check(bounds.every(r=>r.w>=44&&r.h>=44&&Math.abs(r.y-bounds[0].y)<2),'Shield choices must share a touchable row: '+JSON.stringify(bounds));
   });
   const field=label=>prep.locator('.fw-illumination-choices[data-choice-group="'+label+'"]');
   const choice=(label,value)=>field(label).locator('button[data-choice-value="'+value+'"]');
   const current=label=>field(label).locator('button[aria-pressed="true"]').getAttribute('data-choice-value');
   for(const [id,label,value] of [['weapon-light','WEAPON LIGHT','light-compact'],['portable-light','PORTABLE LIGHT','on'],['night-vision','NIGHT VISION','monocular']]){
    await task(id,async()=>{
     check(await choice(label,value).count()===1,'Option not offered');
     if(await choice(label,value).isDisabled()){row[id+'Unavailable']=true;return;}
     const initial=await current(label);
     if(initial!==value)await tap(choice(label,value));
     check(await current(label)===value,'Issue not reflected');await previewVisible();
     if(initial!==value)await tap(choice(label,initial));
     check(await current(label)===initial,'Return not reflected');
    });
   }
   await task('readiness',async()=>{check(await prep.locator('.fw-equipment-readiness').isVisible(),'Readiness missing');await previewVisible();});
   const issued=await task('issue-illumination',async()=>{
    await tap(choice('PORTABLE LIGHT','on'));
    await tap(choice('NIGHT VISION','monocular'));
    check(await current('PORTABLE LIGHT')==='on','Portable light issue lost');
    check(await current('NIGHT VISION')==='monocular','NVG issue lost');
    row.issuedReadiness=(await snapshot()).readiness;
    check(row.issuedReadiness?.includes('1 / 4 with illumination'),'Readiness did not reflect equipped operator');
    const members=prep.locator('.fw-readiness-member');
    check(await members.count()===4,'Individual readiness missing');
    const rook=members.first();
    for(const capability of ['light','nvg','med'])check(await rook.locator('[data-capability="'+capability+'"]').getAttribute('data-present')==='true','Rook readiness missing '+capability);
    check(await members.nth(1).locator('[data-capability="nvg"]').getAttribute('data-present')==='false','Unequipped member incorrectly marked as fitted');
    await previewVisible();
   });
   if(issued){
    await task('issue-optional-context',async()=>{
     await tap(prep.getByRole('button',{name:'ARRANGE MAGAZINES & TOOLS',exact:true}));
     const carry=prep.locator('.fw-quick-outfitter-carry');
     await previewVisible();
     const issue=carry.locator('.fw-field-inventory-issue');
     const openIssue=async()=>{if(!await issue.evaluate(el=>el.open))await tap(issue.locator(':scope > summary'));};
     await openIssue();
     const smoke=carry.locator('.fw-field-inventory-item').filter({hasText:'Smoke grenade'});
     const quantity=smoke.locator('.fw-field-inventory-quantity');
     if((await quantity.innerText())==='×0'){
      await tap(smoke.getByRole('button',{name:'Add one Smoke grenade',exact:true}));
      check(await issue.evaluate(el=>el.open),'Consumables disclosure closed after successful edit');
      const committed=await quantity.innerText();
      check(committed.trim()==='×1'&&await smoke.getByRole('button',{name:'Remove one Smoke grenade',exact:true}).isEnabled(),'Optional smoke issue did not commit: '+JSON.stringify({quantity:committed,feedback:await carry.locator('.fw-field-inventory-feedback').allTextContents()}));
     }
     await previewVisible();
    });
    await task('deploy-issued-kit',async()=>{
     await tap(setup.getByRole('button',{name:'GENERATE MISSION',exact:true}));
     await setup.waitFor({state:'hidden',timeout:60000});
     await page.locator('#briefingClose').waitFor({state:'visible',timeout:60000});
     await tap(page.locator('#briefingClose'));
     await tap(page.locator('#rook'));
     await page.locator('.field-light-control').waitFor({state:'visible',timeout:30000});
     await page.locator('.field-nvg-control').waitFor({state:'visible',timeout:30000});
     const group=page.locator('.field-group-orders');
     check(await group.locator('.field-group-menu').evaluate(el=>el.getClientRects().length===0),'Collapsed group menu still owns layout geometry');
     if(name==='portrait'){
      const bounds=await page.evaluate(()=>[...document.querySelectorAll('#tacticalHud .bar button:not([hidden])')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:e.id||e.className,w:r.width,h:r.height,inside:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1,hit:e.disabled||e.contains(hit)};}));
      check(bounds.every(e=>e.w>=44&&e.h>=44&&e.inside&&e.hit),'Equipped portrait controls overlap or undersized: '+JSON.stringify(bounds));
     }
    });
    await task('optional-context-disclosure',async()=>{
     const palette=page.locator('#contextTools'),toggle=palette.locator('.context-more-toggle'),smoke=palette.locator('button[data-action="ctxSmoke"]');
     check(await toggle.isVisible(),'Additional actions control missing');
     check(await smoke.isHidden(),'Optional smoke is not collapsed initially');
     await tap(toggle);check(await toggle.getAttribute('aria-expanded')==='true','Disclosure did not open');
     check(await smoke.isVisible(),'Issued smoke unavailable in disclosure');
     await tap(toggle);check(await smoke.isHidden(),'Disclosure did not collapse');
     await tap(toggle);await tap(page.locator('#moss'));await tap(page.locator('#rook'));
     check(await smoke.isHidden(),'Disclosure did not reset on actor scope change');
     await tap(toggle);await tap(smoke);
     check(await page.locator('#cancelTarget').isVisible(),'Existing target authoring did not arm');
     await tap(page.locator('#cancelTarget'));check(await smoke.isHidden(),'Disclosure did not reset after cancellation');
    });
    for(const [id,selector] of [['light-toggle','.field-light-control'],['nvg-toggle','.field-nvg-control']]){
     await task(id,async()=>{
      const control=page.locator(selector);check(await control.isEnabled(),'Issued device disabled');
      const start=await control.getAttribute('aria-pressed');
      await tap(control);check(await control.getAttribute('aria-pressed')!==start,'Activation state did not change');
      if(id==='nvg-toggle'){
        const optic=()=>page.evaluate(()=>({active:document.body.classList.contains('nvg-selected-view'),filters:[...document.querySelectorAll('#breachCanvas,#breach3dCanvas')].map(e=>getComputedStyle(e).filter)}));
        const on=await optic();
        check(on.active&&on.filters.some(f=>f!=='none'),'NVG optical filter absent');
        await tap(page.locator('#moss'));
        check(!(await optic()).active,'NVG grading leaked to unequipped operator');
        await tap(page.locator('#rook'));
        check((await optic()).active,'Selected NVG grading did not return');
       }
      await page.screenshot({path:root+'/'+name+'-'+id+'-active.png',timeout:20000});
      await tap(control);check(await control.getAttribute('aria-pressed')===start,'Device did not return to prior state');
       if(id==='nvg-toggle')check(!(await page.locator('body').evaluate(el=>el.classList.contains('nvg-selected-view'))),'NVG treatment retained after deactivation');
     });
    }
   }
  }catch(e){row.errors.push(String(e.message??e));}
  finally{await ctx.close();}
 }
}finally{
 await browser?.close();server.kill();await writeFile(root+'/preparation.json',JSON.stringify(report,null,2));
 for(const v of report.views)console.log(JSON.stringify({view:v.name,errors:v.errors,issuedReadiness:v.issuedReadiness,unavailable:{portable:v['portable-lightUnavailable'],nvg:v['night-visionUnavailable']},tasks:v.tasks.map(t=>({id:t.id,ok:t.ok,error:t.error,inputs:t.inputs,controls:t.after.controls.length,selects:t.after.selects,preview:t.after.preview,canvases:t.after.canvases,readiness:t.after.readiness}))}));
}
if(report.views.length!==3||report.views.some(v=>v.errors.length||v.tasks.some(t=>!t.ok)))process.exitCode=1;
