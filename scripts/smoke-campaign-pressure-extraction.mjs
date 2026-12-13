/** Controlled browser acceptance for the production arrival prompt.
 * Real campaign adapter, path authoring, GO tick and DOM click/tap.
 * Not a contested playthrough or native iOS test. */
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4299,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
let browser;
try{
 let ready=false;
 for(let i=0;i<120;i++){try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 check(ready,'Vite unavailable');browser=await chromium.launch({headless:true});
 for(const [name,width,height] of [['desktop',1280,800],['portrait',390,844],['landscape',844,390]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:name!=='desktop',hasTouch:name!=='desktop'});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const tap=loc=>name==='desktop'?loc.click():loc.tap();
   await page.goto(origin+'/ui3-campaign-closure-smoke.html',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.dataset.ui3ClosureReady==='1'||!!document.documentElement.dataset.ui3ClosureError,null,{timeout:60000});
   check(!(await page.locator('html').getAttribute('data-ui3-closure-error')),'Fixture mount error');
   const start=await page.evaluate(()=>window.ui3Closure.snapshot());
   await tap(page.locator('#campaign-tab-contracts'));
   await tap(page.locator('.campaign-contract').filter({has:page.locator('[data-campaign-detail="case:'+start.fixtureContract+'"]')}).locator('.campaign-contract-review'));
   await tap(page.getByRole('button',{name:'ACCEPT & DEPLOY',exact:true}));
   const prompt=page.locator('#campaignExtractionPrompt');
   check(await prompt.isHidden(),'Insertion displayed an extraction prompt');
   await page.evaluate(()=>window.ui3Closure.runObjective());
   check(await prompt.isHidden(),'Objective movement incorrectly prompted extraction');
   const arrive=await page.evaluate(()=>window.ui3Closure.runExtractionArrival(true));
   check(arrive.phase==='planning'&&arrive.active.includes('rook'),'Fixture arrival failed '+JSON.stringify(arrive));
   await prompt.waitFor({state:'visible'});
   await tap(prompt.getByRole('button',{name:/Keep .* deployed/}));
   check(await prompt.isHidden(),'Decline did not hide prompt');
   await page.evaluate(()=>window.ui3Closure.runExtractionArrival(false));
   check(await prompt.isHidden(),'Outside zone prompted extraction');
   await page.evaluate(()=>window.ui3Closure.runExtractionArrival(true));
   await prompt.waitFor({state:'visible'});
   await tap(prompt.getByRole('button',{name:/Extract /}));
   check(await prompt.isHidden(),'Confirmation did not dismiss prompt');
   const result=await page.evaluate(()=>window.ui3Closure.commitExtractionTick());
   check(!result.active.includes('rook')&&result.extracted.includes('rook')&&result.history===0,'Individual GO exit or remaining operation failed '+JSON.stringify(result));
   check(!errors.length,'Browser errors: '+errors.join(' | '));
   console.log('Pressure extraction browser acceptance PASS '+name);
  }finally{await context.close();}
 }
}finally{await browser?.close();server.kill('SIGTERM');}
