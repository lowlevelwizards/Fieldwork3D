/** WebKit phone-sized smoke; this is not physical iOS device acceptance. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
const port=4198,origin='http://127.0.0.1:'+port,output='studio-unification-captures';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;const report=[];
try{
 let ready=false;for(let i=0;i<90;i++){try{if((await fetch(origin+'/studio-preview.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,140));}
 assert.ok(ready,'Studio preview server unavailable');await mkdir(output,{recursive:true});
 browser=await webkit.launch({headless:true});
 for(const view of [{name:'portrait',width:390,height:844},{name:'landscape',width:844,height:390}]){
  const ctx=await browser.newContext({viewport:{width:view.width,height:view.height},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
  try{
   const start=Date.now();await page.goto(origin+'/studio-preview.html?operator=rook&category=head&studioDebug=1',{waitUntil:'domcontentloaded'});
   const canvas=page.locator('.fw-studio-equipment-preview canvas');await canvas.waitFor({state:'visible',timeout:45000});
   await page.waitForFunction(()=>Number(document.querySelector('.fw-studio-equipment-preview')?.dataset.studioScaleChecks??0)>0,null,{timeout:30000});
   const bounds=await canvas.boundingBox();assert.ok(bounds&&bounds.width>=150&&bounds.height>=96,'preview collapsed');
   const palette=page.getByRole('button',{name:'Operator identification color',exact:true}),menu=page.getByRole('button',{name:'Operator actions',exact:true});
   await palette.tap();await menu.tap();assert.equal(await palette.getAttribute('aria-expanded'),'false');assert.equal(await menu.getAttribute('aria-expanded'),'true');await menu.tap();
   await page.locator('[data-group="weapons"]').tap();const gallery=page.locator('.fw-studio-item-host .fw-outfitter-gallery[data-slot=primary]');await gallery.waitFor({state:'visible'});
   const cards=gallery.locator('[data-item-id]');assert.ok(await cards.count()>0);await cards.first().scrollIntoViewIfNeeded();
   await page.getByRole('button',{name:'Search',exact:true}).tap();assert.ok(await page.getByRole('searchbox',{name:'Find weapon or family'}).isVisible());await page.getByRole('button',{name:'Search',exact:true}).tap();
   const first=gallery.locator('[data-thumbnail="rendered"]').first();await first.waitFor({state:'visible',timeout:30000});
   // Verify the composited canvas, not just WebGL calls or visible DOM geometry.
   // A uniform clear-color frame previously passed this smoke despite no visible operator.
   const pixels=await canvas.screenshot();const painted=await page.evaluate(async data=>{
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
    const sample=document.createElement('canvas');sample.width=64;sample.height=64;const ctx=sample.getContext('2d');ctx.drawImage(img,0,0,64,64);
    const bytes=ctx.getImageData(0,0,64,64).data,base=[bytes[0],bytes[1],bytes[2]];let distinct=0;
    for(let i=0;i<bytes.length;i+=4)if(Math.max(...base.map((v,j)=>Math.abs(v-bytes[i+j])))>24)distinct++;
    return distinct/4096;
   },pixels.toString('base64'));assert.ok(painted>.025,'composited operator canvas blank: '+painted);
   await page.screenshot({path:output+'/webkit-'+view.name+'.png'});assert.deepEqual(errors,[]);
   report.push({view:view.name,elapsedMs:Date.now()-start,bounds,painted});
  }catch(error){await page.screenshot({path:output+'/webkit-'+view.name+'-failure.png'}).catch(()=>{});throw Error(view.name+': '+String(error)+' · '+errors.join(' / '));}
  finally{await ctx.close();}
 }
 await writeFile(output+'/webkit-metrics.json',JSON.stringify(report,null,2));console.log('Studio WebKit phone-sized acceptance',JSON.stringify(report));
}finally{await browser?.close();server.kill();}
