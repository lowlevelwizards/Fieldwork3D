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
   await page.goto(origin+'/studio-preview.html?operator=rook&category=head',{waitUntil:'domcontentloaded'});
   const preview=page.locator('.fw-studio-equipment-preview canvas');
   await preview.waitFor({state:'visible',timeout:45000});
   await page.waitForFunction(()=>window.__studioAcceptance.draws>0,null,{timeout:30000});
   const box=await preview.boundingBox();assert.ok(box&&box.width>=90&&box.height>=80,view.name+' viewport collapsed');
   const coldMs=Date.now()-started,initial=await page.evaluate(()=>({...window.__studioAcceptance}));
   await page.screenshot({path:output+'/'+view.name+'-items.png'});
   if(view.name==='desktop'){
    const equipped=page.locator('.fw-studio-item-host [data-item-id][data-equipped="true"]');
    const before=await equipped.first().getAttribute('data-item-id');
    const other=page.locator('[data-item-id="look:pasgt"][data-available="true"]').first();
    const alternative=before==='look:pasgt'?page.locator('[data-item-id="look:ach"][data-available="true"]').first():other;
    const wanted=await alternative.getAttribute('data-item-id');
    assert.ok(wanted&&wanted!==before,'No distinct validated helmet choice');
    await alternative.click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    await page.getByRole('button',{name:'UNDO ROOK',exact:true}).click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),before);
    await page.getByRole('button',{name:'REDO ROOK',exact:true}).click();
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    const warmStart=Date.now();
    await page.getByLabel('Select operator',{exact:true}).selectOption('moss');
    await page.getByLabel('Select operator',{exact:true}).selectOption('rook');
    const warmMs=Date.now()-warmStart;
    await page.getByRole('button',{name:'REFERENCES',exact:true}).click();
    await page.locator('.fw-studio-reference-host .reference-list').waitFor({state:'visible'});
    await page.screenshot({path:output+'/desktop-references.png'});
    await page.getByRole('button',{name:'BACK TO CUSTOMIZE',exact:true}).click();
    await page.getByRole('button',{name:'CARRY',exact:true}).click();
    await page.locator('.fw-field-inventory[data-carry-mode="unified"]').waitFor({state:'visible'});
    await page.getByRole('button',{name:'BACK TO ITEMS',exact:true}).click();
    await page.getByRole('button',{name:'PRESETS',exact:true}).click();
    await page.getByLabel('Preset name',{exact:true}).fill('Studio acceptance');
    await page.getByRole('button',{name:'SAVE CURRENT',exact:true}).click();
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork3d.operator-studio-presets.v1')??'{}').presets?.some(x=>x.name==='Studio acceptance')));
    await page.getByRole('button',{name:'BACK TO ITEMS',exact:true}).click();
    await page.getByRole('button',{name:'Arsenal',exact:true}).click();
    await page.locator('.fw-studio-arsenal-gallery .arsenal-shell').waitFor({state:'visible'});
    await page.getByRole('button',{name:'OPEN WORKBENCH',exact:true}).first().click();
    await page.locator('.fw-studio-arsenal-editor .arsenal-wb-embedded canvas').waitFor({state:'visible',timeout:45000});
    await page.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true}).click();
    await page.locator('.fw-studio-arsenal-gallery').waitFor({state:'visible'});
    await page.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true}).click();
    await preview.waitFor({state:'visible',timeout:30000});
    await page.waitForFunction(id=>document.querySelector('[data-item-id="'+id+'"][data-equipped="true"]'),wanted);
    report.push({view:view.name,coldMs,warmMs,initial,final:await page.evaluate(()=>({...window.__studioAcceptance}))});
   }else report.push({view:view.name,coldMs,initial,final:await page.evaluate(()=>({...window.__studioAcceptance}))});
   assert.deepEqual(errors,[],view.name+' page errors');
  }catch(error){await page.screenshot({path:output+'/'+view.name+'-failure.png'}).catch(()=>{});throw Error(view.name+': '+String(error)+' · page errors: '+errors.join(' / '));}
  finally{await context.close();}
 }
}finally{
 await mkdir(output,{recursive:true});
 await writeFile(output+'/metrics.json',JSON.stringify(report,null,2));
 await browser?.close();server.kill();
}
console.log('Studio unified browser acceptance',JSON.stringify(report));
