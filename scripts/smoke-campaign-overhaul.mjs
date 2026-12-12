/** Actual creator/HQ and read-only procurement across two viewport sizes. */
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4299',out='artifacts/campaign-overhaul';
mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4299','--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [name,width,height] of [['phone',390,844],['desktop',1280,800]]){
  const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').click({timeout:60000});
   await page.getByRole('button',{name:/^DISPATCH —/}).click();
   await page.getByRole('button',{name:'CREATE DISPATCH',exact:true}).click();
   await page.getByRole('heading',{name:'MEET YOUR TEAM',exact:true}).waitFor({timeout:45000});
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork3d.dispatch-campaign.v1')));
   assert.equal(saved.funds,150);assert.equal(saved.dispatchAuthorizations.earned.length,0);assert.equal(saved.operators.length,2);
   await page.getByRole('button',{name:'OPEN HEADQUARTERS',exact:true}).click();
   const hq=page.locator('.cxr-hq');await hq.waitFor();assert.match(await hq.innerText(),/NEXT AUTHORIZATION/);assert.match(await hq.innerText(),/Expanded medical care/);
   await page.screenshot({path:out+'/'+name+'-hq.png'});
   await page.locator('#campaign-tab-contracts').click();
   const cards=page.locator('.cxr-case-card');assert.ok(await cards.count()>=1&&await cards.count()<=3);
   assert.match(await cards.first().innerText(),/assigned \/ .* ready/);
   await page.screenshot({path:out+'/'+name+'-cases.png'});
   await page.locator('#campaign-tab-logistics').click();
   await page.locator('details[data-campaign-detail="weapon-procurement"] > summary').click();
   const armory=page.locator('details[data-campaign-detail="weapon-procurement"] dialog');await armory.waitFor();
   const catalog=armory.getByRole('region',{name:'Equipment catalog'});
   await catalog.getByRole('button',{name:'Upcoming',exact:true}).click();
   await catalog.getByRole('searchbox',{name:'Search armory'}).fill('Plate Carrier');
   const detail=catalog.locator('.campaign-catalog-detail');await detail.waitFor();
   assert.match(await detail.innerText(),/authorization through operational conduct/);assert.match(await detail.innerText(),/Tradeoff/);
   assert.equal(await detail.getByRole('button',{name:/Purchase/}).count(),0);
   const fit=await armory.evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth}));assert.ok(fit.scroll<=fit.width+3,name+' armory overflow');
   await page.screenshot({path:out+'/'+name+'-armory.png'});
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork3d.dispatch-campaign.v1'))),saved);assert.deepEqual(errors,[]);
   console.log('CAREER BROWSER PASS '+name);
  }catch(e){await page.screenshot({path:out+'/'+name+'-FAILED.png'}).catch(()=>{});throw e;}finally{await page.close();}
 }
}finally{await browser?.close();server.kill('SIGTERM');}
