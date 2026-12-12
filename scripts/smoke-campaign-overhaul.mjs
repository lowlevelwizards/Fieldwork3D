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
 for(const [name,width,height] of [['phone',390,844],['landscape',844,390],['desktop',1280,800]]){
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
   assert.equal(await page.locator('.cxr-cases .campaign-catalog-filters,.cxr-case-story,.cxr-cases-count').count(),0);
   const cardGeometry=await cards.evaluateAll(els=>els.map(e=>({h:e.getBoundingClientRect().height,w:e.getBoundingClientRect().width})));assert.ok(cardGeometry.every(r=>r.h>=44&&r.w>=44));console.log('Case geometry '+name+' '+JSON.stringify(cardGeometry));
   await page.screenshot({path:out+'/'+name+'-cases.png'});
   const title=await cards.first().locator('.cxr-case-title').innerText();
   await cards.first().click();const brief=page.locator('.cxr-briefing');await brief.waitFor();
   assert.equal(await brief.locator('#campaign-preflight-title').innerText(),title);
   assert.equal(await brief.locator('.campaign-preflight-keyfacts').count(),0);
   assert.equal(await brief.locator('.campaign-preflight-roster > button').count(),2);
   assert.equal(await brief.locator('.campaign-preflight-roster > label').count(),0);
   const posture=brief.locator('.cxr-opening-readiness');
   assert.equal(await posture.locator('select').count(),3);
   assert.equal(await brief.locator('select[aria-label*="starting readiness"]').count(),3);
   await page.screenshot({path:out+'/'+name+'-briefing.png'});
   await posture.locator('summary').click();
   await posture.getByLabel('Team starting readiness',{exact:true}).selectOption('ready');
   const override=posture.locator('select').nth(1);await override.selectOption('low');
   await brief.getByRole('button',{name:'Review supplies',exact:true}).click();
   await page.locator('.campaign-preparation-return:visible .campaign-primary').click();
   await brief.waitFor();assert.equal(await brief.locator('#campaign-preflight-title').innerText(),title);
   assert.equal(await posture.getByLabel('Team starting readiness',{exact:true}).inputValue(),'ready');
   assert.equal(await posture.locator('select').nth(1).inputValue(),'low');
   await brief.getByRole('button',{name:'Edit team',exact:true}).click();
   await page.locator('.campaign-preparation-return:visible .campaign-primary').click();await brief.waitFor();
   assert.equal(await posture.getByLabel('Team starting readiness',{exact:true}).inputValue(),'ready');
   assert.equal(await posture.locator('select').nth(1).inputValue(),'low');
   const geometry=await brief.locator('.campaign-preflight-body').evaluate(e=>({height:e.clientHeight,content:e.scrollHeight,width:e.clientWidth,scrollWidth:e.scrollWidth}));console.log('Briefing geometry '+name+' '+JSON.stringify(geometry));assert.ok(geometry.scrollWidth<=geometry.width+3);
   await brief.getByRole('button',{name:'Back to Cases',exact:true}).click();
   assert.equal(await page.locator('#campaign-tab-contracts').getAttribute('aria-selected'),'true');
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork3d.dispatch-campaign.v1'))),saved,'briefing browsing mutated campaign');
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
