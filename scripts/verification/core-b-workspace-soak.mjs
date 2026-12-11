/** CORE B8: real unified Studio/Arsenal workspace lifecycle, separate from
 * the 30-site tactical/replay soak. Same script runs on exact base and head.
 * Context records are weak; Chromium GC is explicit at checkpoint, so the
 * probe itself never retains retired canvases or GL objects.
 */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {chromium} from 'playwright';
const out=process.argv[2]??'artifacts/core-b/workspace-soak.json';
const port=4423,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser,context;
try{
 let ready=false;
 for(let i=0;i<150;i++){try{if((await fetch(origin+'/studio-preview.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready,'CORE B Studio server unavailable');
 const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome'].find(existsSync);
 browser=await chromium.launch({headless:true,...(process.env.FIELDWORK_CI_CHROME&&chrome?{executablePath:chrome}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|INVALID_OPERATION|linker/i.test(m.text()))errors.push(m.text());});
 await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext,seen=new WeakSet(),refs=[];
  let draws=0,created=0,lost=0;
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
   const ctx=get.call(this,kind,...args);
   if(ctx&&/^(webgl2?|experimental-webgl)$/.test(kind)&&!seen.has(ctx)){
    seen.add(ctx);refs.push(new WeakRef(ctx));created++;
    this.addEventListener('webglcontextlost',()=>lost++);
    for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
     const original=ctx[name];if(typeof original==='function')ctx[name]=function(...a){draws++;return original.apply(this,a);};
    }
   }
   return ctx;
  };
  window.__coreBWorkspace=()=>{
   let connected=0,detached=0,retired=0,collected=0;
   for(const ref of refs){
    const ctx=ref.deref();
    if(!ctx){collected++;continue;}
    if(ctx.isContextLost()){retired++;continue;}
    if(ctx.canvas.isConnected)connected++;else detached++;
   }
   return {draws,created,lost,connected,detached,retired,collected,
    canvases:document.querySelectorAll('canvas').length};
  };
 });
 await page.goto(origin+'/studio-preview.html?operator=rook&category=head&studioDebug=1',{waitUntil:'domcontentloaded'});
 const preview=page.locator('.fw-studio-equipment-preview canvas'),gallery=page.locator('.fw-studio-arsenal-gallery .arsenal-shell'),editor=page.locator('.fw-studio-arsenal-editor .arsenal-wb-embedded canvas');
 const back=page.locator('.fw-studio-header').getByRole('button',{name:'Back',exact:true});
 const measure=()=>page.evaluate(()=>window.__coreBWorkspace());
 const waitDraw=before=>page.waitForFunction(n=>window.__coreBWorkspace().draws>n,before,{timeout:45000});
 await preview.waitFor({state:'visible',timeout:60000});await waitDraw(0);
 const cdp=await context.newCDPSession(page);
 const checkpoint=async()=>{
  await cdp.send('HeapProfiler.collectGarbage');
  return measure();
 };
 const initial=await checkpoint(),rows=[];
 for(let cycle=0;cycle<30;cycle++){
  const before=await measure();
  await page.getByRole('button',{name:'Arsenal',exact:true}).click();
  await gallery.waitFor({state:'visible',timeout:45000});
  const galleryStats=await measure();
  let editorStats=null;
  if(cycle%3===0){
   await page.getByRole('button',{name:'OPEN WORKBENCH',exact:true}).first().click();
   await editor.waitFor({state:'visible',timeout:60000});
   await waitDraw(galleryStats.draws);
   editorStats=await measure();
   await back.click();await gallery.waitFor({state:'visible',timeout:45000});
  }
  const beforeReturn=await measure();
  await back.click();await preview.waitFor({state:'visible',timeout:45000});
  await waitDraw(beforeReturn.draws);
  assert.equal(await preview.count(),1,'duplicate preview canvas at '+cycle);
  assert.equal(await editor.count(),0,'editor retained at '+cycle);
  const returned=await checkpoint();
  assert.ok(returned.connected>=1,'no live WebGL preview at '+cycle);
  assert.ok(returned.draws>before.draws,'no real GL draw at '+cycle);
  assert.deepEqual(errors,[],'workspace runtime errors');
  rows.push({cycle,workbench:cycle%3===0,before,gallery:galleryStats,editor:editorStats,returned});
 }
 const report={schema:1,browser:browser.version(),viewport:[390,844],initial,rows,errors,
  note:'30 real Studio/Arsenal round trips, 10 include workbench. Weak context witness after Chromium GC. Not native iPhone or GPU memory bytes.'};
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 console.log('CORE_B_WORKSPACE '+JSON.stringify({cycles:rows.length,initial,last:rows.at(-1).returned,errors}));
}finally{await context?.close();await browser?.close();server.kill('SIGTERM');}
