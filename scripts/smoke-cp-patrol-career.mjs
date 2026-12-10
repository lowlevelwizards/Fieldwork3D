/** Real default creator and saved patrol HQ smoke, isolated from legacy fixtures. */
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const port=4198,origin='http://127.0.0.1:'+port,out=process.env.OPERATIONS_ACCEPTANCE_DIR??'artifacts/operations-room';
mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/index.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true});
 for(const [name,width,height] of [['phone',390,844],['desktop',1440,900],['landscape',844,390]]){
  const page=await browser.newPage({viewport:{width,height}});
  try{
   await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').click({timeout:45000});
   await page.getByRole('button',{name:/^DISPATCH —/}).click();
   await page.getByText('Begin with small, low-risk assignments.',{exact:false}).waitFor();
   await page.getByRole('button',{name:'CREATE DISPATCH',exact:true}).click();
   await page.getByRole('heading',{name:'MEET YOUR TEAM',exact:true}).waitFor();
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fieldwork3d.dispatch-campaign.v1')));
   assert.equal(saved.dispatchCareerProfile.id,'patrol-career');
   assert.equal(saved.operators.length,2);assert.equal(saved.squadIds.length,2);assert.equal(saved.inventory.serializedWeapons.length,0);
   assert.ok(saved.operators.every(o=>o.loadout.slots.primary==='primary-none'&&o.loadout.secondary.weapon==='glock-g19-gen3'));
   assert.ok(saved.contracts.every(k=>k.scale==='small'&&k.dispatchCase.careerBand===0));
   await page.getByRole('button',{name:'OPEN HEADQUARTERS',exact:true}).click();
   const progression=page.getByRole('region',{name:'Department career progression'});
   await progression.waitFor({timeout:45000});
   assert.match(await progression.innerText(),/Patrol/);
   assert.match(await progression.innerText(),/NEXT UNLOCK/);
   await page.screenshot({path:out+'/cp-patrol-'+name+'.png',animations:'disabled'});
   await page.locator('#campaign-tab-personnel').click();
   await page.locator('.campaign-quick-kit').first().waitFor();
   assert.match(await page.locator('.campaign-quick-kit').first().innerText(),/No long gun/);
   assert.match(await page.locator('.campaign-quick-kit').first().innerText(),/SERVICE PISTOL/);
   const fit=await page.locator('.campaign-screen').evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth}));
   assert.ok(fit.scroll<=fit.width+3,name+' horizontal overflow');
  }finally{await page.close();}
 }
}finally{await browser?.close();server.kill();}
