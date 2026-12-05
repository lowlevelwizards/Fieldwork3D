/** Real browser check of UT7 prep readiness and quantity re-render. */
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4281,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;
 for(let i=0;i<120;i++){try{if((await fetch(origin+'/loadout-prep-visual-smoke.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready,'test page available');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 await mkdir('reports',{recursive:true});
 const results=[];
 for(const [device,width,height] of [['phone',390,844],['landscape',844,390],['desktop',1280,850]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:device!=='desktop',isMobile:device!=='desktop'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/loadout-prep-visual-smoke.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.loadoutPrepReady==='1');
  await page.getByRole('button',{name:'Prepare Campaign squad field equipment before GO'}).click();
  const panel=page.getByRole('dialog',{name:'Campaign squad preparation'});
  await panel.waitFor({state:'visible'});
  const readiness=panel.getByRole('region',{name:'Squad equipment readiness'});
  await readiness.waitFor({state:'visible'});
  assert.equal(await readiness.count(),1,'single readiness panel');
  assert.match(await readiness.innerText(),/with illumination.*with medical supplies/s);
  assert.match(await readiness.innerText(),/Reported low-light or uncertain power conditions|with illumination/);
  const initial=await readiness.innerText();
  await panel.getByText('ISSUE / RETURN CONSUMABLES',{exact:true}).click();
  const row=panel.locator('.fw-field-inventory-item').filter({hasText:'Flashbang'});
  const remove=row.getByRole('button',{name:'Remove one Flashbang'});
  await remove.click();
  assert.equal(await page.evaluate(()=>window.loadoutPrepSmoke.flash('rook')),0);
  assert.notEqual(await readiness.innerText(),initial,'readiness refreshes on actual issue');
  await row.getByRole('button',{name:'Add one Flashbang'}).click();
  assert.equal(await page.evaluate(()=>window.loadoutPrepSmoke.flash('rook')),1);
  assert.equal(await readiness.innerText(),initial);
  const sizes=await panel.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth,document:document.documentElement.scrollWidth}));
  assert.ok(sizes.scroll<=sizes.client+3,'no preparation horizontal overflow');
  assert.ok(sizes.document<=width+3,'no document horizontal overflow');
  await panel.screenshot({path:'reports/ut7-preparation-'+device+'.png'});
  await panel.getByRole('button',{name:'BACK TO BRIEFING'}).click();
  await page.evaluate(()=>window.quickPlayCarrySmoke.open());
  const creator=page.getByRole('dialog',{name:'Quick Play mission setup'});
  await creator.locator('.fw-quick-config-squad-prep > summary').click();
  const quick=creator.getByRole('region',{name:'Squad equipment readiness'});
  await quick.waitFor({state:'visible'});
  assert.match(await quick.innerText(),/with illumination/);
  assert.equal(await quick.count(),1);
  assert.deepEqual(errors,[]);
  results.push({device,width,height,sizes,errors});
  await page.close();
 }
 await writeFile('reports/ut7-browser.json',JSON.stringify(results,null,2));
 console.log('UT7_BROWSER_PASS',JSON.stringify(results));
}finally{await browser?.close();server.kill('SIGTERM');}
