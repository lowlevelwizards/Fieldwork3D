import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4199,origin='http://127.0.0.1:'+port,output='ut6-shield-captures';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/studio-preview.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready,'Studio server unavailable');
 await mkdir(output,{recursive:true});
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(origin+'/studio-preview.html?operator=rook&category=armor',{waitUntil:'domcontentloaded'});
   await page.locator('.fw-studio-equipment-preview canvas').waitFor({state:'visible',timeout:45000});
   const tab=page.locator('[data-shield-tab="true"]');
   await tab.click({timeout:30000});
   const option=model=>page.locator('[data-shield-model="'+model+'"]');
   assert.equal(await option('none').getAttribute('aria-pressed'),'true');
   await option('compact').locator('[data-thumbnail="ready"]').waitFor({timeout:45000});
   await option('heavy').locator('[data-thumbnail="ready"]').waitFor({timeout:45000});
   await option('compact').click();
   assert.equal(await option('compact').getAttribute('aria-pressed'),'true');
   await page.screenshot({path:output+'/'+viewport.width+'-compact.png'});
   await option('heavy').click();
   assert.equal(await option('heavy').getAttribute('aria-pressed'),'true');
   await page.screenshot({path:output+'/'+viewport.width+'-heavy.png'});
   await option('none').click();
   assert.equal(await option('none').getAttribute('aria-pressed'),'true');
   assert.deepEqual(errors,[],'Uncaught shield workspace errors');
  }finally{await context.close();}
 }
 console.log('UT6 shield equip/remove, rendered thumbnails and three viewport checks passed');
}finally{await browser?.close();server.kill();}
