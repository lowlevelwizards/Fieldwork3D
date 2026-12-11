import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4281,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const assert=(condition,message)=>{if(!condition)throw Error(message);};
let browser;
try{
 for(let i=0;i<120;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const {blank,lighting} of [{blank:false,lighting:'day'},{blank:false,lighting:'night'},{blank:true,lighting:'blackout'}]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  if(blank)await page.addInitScript(()=>{
   const original=WebGL2RenderingContext.prototype.readPixels;
   WebGL2RenderingContext.prototype.readPixels=function(...args){
     if(args[3]===1&&args[6] instanceof Uint8Array){args[6].fill(0);return;}
     return original.apply(this,args);
   };
  });
  await page.goto(origin+'/?quick=1&seed=23&lighting='+lighting,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#phase')?.textContent==='PLANNING'&&
   (document.querySelector('#breach3dCanvas')?.dataset.frameHealth==='readable'||
    document.documentElement.dataset.fieldworkRenderRecovery==='floor-plan'),null,{timeout:90000});
  if(!blank){
   assert(await page.locator('#breach3dCanvas').getAttribute('data-frame-health')==='readable','Normal first frame must be genuinely readable');
   // Force loss only after an actual healthy WebGL submission.
   const lost=await page.evaluate(()=>{
    const canvas=document.querySelector('#breach3dCanvas');
    const ext=canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if(!ext)return false;ext.loseContext();return true;
   });
   assert(lost,'WEBGL_lose_context unavailable in regression browser');
  }
  await page.waitForFunction(()=>document.documentElement.dataset.fieldworkRenderRecovery==='floor-plan'&&
   document.querySelector('#view2d')?.getAttribute('aria-pressed')==='true'&&
   document.querySelector('#breach3dCanvas')?.style.display==='none',null,{timeout:30000});
  await page.waitForFunction(()=>{
   const c=document.querySelector('#breachCanvas'),ctx=c?.getContext('2d');
   if(!ctx||!c.width||!c.height)return false;
   const data=ctx.getImageData(0,Math.floor(c.height/2),c.width,1).data;
   const colors=new Set();for(let i=0;i<data.length;i+=4)colors.add(data[i]+','+data[i+1]+','+data[i+2]);
   return colors.size>4;
  },null,{timeout:30000});
  if(await page.locator('#briefingPanel').isVisible())await page.locator('#briefingClose').click();
  await page.locator('#tacticalRenderRecovery').waitFor({state:'visible',timeout:15000});
  await page.getByRole('button',{name:'MISSION OPTIONS',exact:true}).click();
  await page.locator('#siteSettings:visible').waitFor();
  assert(await page.locator('#restart').isVisible(),'Recovery must expose existing mission restart');
  await page.locator('#closeSiteSettings').click();
  await page.locator('#siteSettings').waitFor({state:'hidden'});
  if(!blank){
   const before=await page.locator('#clock').textContent();
   for(let attempt=0;attempt<2;attempt++){
    await page.evaluate(()=>{window.__lepOldCanvas=document.querySelector('#breach3dCanvas');});
    await page.getByRole('button',{name:'RETRY 3D',exact:true}).click();
    await page.waitForFunction(()=>{
     const next=document.querySelector('#breach3dCanvas');
     return next&&next!==window.__lepOldCanvas&&next.dataset.frameHealth==='readable'&&
      !document.documentElement.dataset.fieldworkRenderRecovery;
    },null,{timeout:90000});
    assert(await page.locator('#breach3dCanvas').count()===1,'One tactical canvas after recovery');
    assert(await page.locator('#clock').textContent()===before,'Retry must preserve operation clock');
    assert(await page.locator('#phase').textContent()==='PLANNING','Retry must preserve planning phase');
    assert(await page.evaluate(()=>{const old=window.__lepOldCanvas;return !old.isConnected&&old.getContext('webgl2').isContextLost();}),'Retired canvas is detached and lost');
    assert(await page.locator('#breach3dCanvas').getAttribute('data-render-effects')==='recovery-budget','Recovered renderer uses bounded budget');
    if(attempt===0){
     await page.evaluate(()=>document.querySelector('#breach3dCanvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
     await page.waitForFunction(()=>document.documentElement.dataset.fieldworkRenderRecovery==='floor-plan',null,{timeout:30000});
    }
   }
   console.log('LEP replacement renderer PASS '+lighting+' twice, same operation clock');
  }
  await page.locator('#play').click();
  await page.waitForFunction(()=>document.querySelector('#phase')?.textContent==='EXECUTING'&&
   document.querySelector('#clock')?.textContent!=='00:00',null,{timeout:30000});
  console.log('Playable recovery PASS '+lighting+' '+(blank?'blank framebuffer':'context loss and reconstruction'));
  await page.close();
 }
 const baselinePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await baselinePage.route(origin+'/lep-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
 await baselinePage.goto(origin+'/lep-fixture');
 const baseline=await baselinePage.evaluate(async()=>{const mod=await import('/scripts/lep-render-baseline-fixture.mjs');return mod.renderBaseline();});
 assert(baseline.length===6,'Six fixed workload snapshots');
 assert(baseline.every(r=>r.calls>0&&r.geometries>0&&r.textures>0),'Real rendering submissions');
 await mkdir('artifacts/lep-reliability',{recursive:true});
 await writeFile('artifacts/lep-reliability/baseline.json',JSON.stringify(baseline,null,2));
 console.log('LEP_BASELINE '+JSON.stringify(baseline));
 await baselinePage.close();
}finally{await browser?.close();server.kill();}
