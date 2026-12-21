/** Browser acceptance through the actual saved campaign entry. */
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4198';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4198','--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i>=100)throw Error('Campaign server unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const [mode,width] of [['eastern',320],['dispatch',390],['western',1280]]){
  const context=await browser.newContext({viewport:{width,height:760},isMobile:width<500,hasTouch:width<500});
  try{
   const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   const {key,person,personId,title,region}=await page.evaluate(async mode=>{
    const d=await import('/src/campaign-state.ts');
    const {newDispatchPatrolCareer}=await import('/src/dispatch-campaign-starter.ts');
    const {commitCampaignToSlot,campaignSlotKey}=await import('/src/campaign-save-slots.ts');
    const {organizationHistoricalIntel}=await import('/src/campaign-intelligence.ts');
    const dispatch=mode==='dispatch',slot=dispatch?'dispatch':'operations';
    let c=dispatch?newDispatchPatrolCareer(812,false):d.newOperationsCampaign(813,mode);
    const job=c.contracts.find(k=>k.status==='available');
    const person=c.operators.find(o=>o.id===c.squadIds[0]);
    const evidence=mode==='eastern'?[{id:'smoke-record',kind:'communications',model:'phone',evidence:{group:'regular-force',topic:'equipment',equipment:['Recorded issue'],organizationId:'ops-east-ironwood'}}]:[];
    const events=[{id:'smoke-spot',operatorId:person.id,operationId:'records-test',day:c.day,kind:'spotted',detail:'Raw spotting entry'}];
    c=d.resolveOperation(d.acceptContract(c,job.id),{id:'records-test',contractId:job.id,day:c.day,outcome:'success',grade:'B',...(mode==='western'?{operationScore:85}:{}),elapsed:90,objective:true,participatingIds:[...c.squadIds],casualties:[],events,extractedIds:c.squadIds.filter(id=>mode!=='eastern'||id!==person.id),...(mode==='eastern'?{leftBehindIds:[person.id]}:{}),recoveredEvidence:evidence});
    if(!c.history.length)throw Error('No operation settled');
    if(evidence.length&&!organizationHistoricalIntel(c).length)throw Error('No opposition archive produced');
    if(mode==='western')c={...c,contracts:c.contracts.filter(k=>k.id!==job.id)};
    if(!commitCampaignToSlot(c,slot))throw Error('Invalid records save');
    return {key:campaignSlotKey(slot),person:person.serviceName??person.callsign,personId:person.id,title:job.title,region:job.region};
   },mode);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').click({timeout:15000});
   if(mode==='western'){
    await page.locator('#campaign-panel-overview').getByText('New authorization: Webbing flashlight',{exact:true}).waitFor();
    await page.getByText('ACU trousers',{exact:true}).waitFor();
   }
   const snapshot=()=>page.evaluate(key=>localStorage.getItem(key),key);
   const before=await snapshot();
   await page.locator('#campaign-tab-chronicle').click();
   const operations=page.getByRole('tab',{name:'Operations',exact:true});
   assert.equal(await operations.getAttribute('aria-selected'),'true');
   const list=page.locator('.cxr-operation-history'),row=list.locator('[data-report-id]').first();
   await list.getByText('Search / Filter',{exact:true}).click();
   const query=list.getByRole('searchbox');
   await query.fill('not-a-mission');await list.getByText('No matching operations.').waitFor();
   await query.fill('Day 1');
   await row.click();
   const dialog=page.getByRole('dialog',{name:'Operation report'});
   await dialog.getByText('Objective completed',{exact:true}).waitFor();
   await dialog.getByText('Squad outcome',{exact:true}).waitFor();
   if(mode==='western'){
    await dialog.getByRole('heading',{name:title,exact:true}).waitFor();
    await dialog.getByText(region,{exact:false}).waitFor();
   }
   if(mode==='eastern'){
    const participant=dialog.getByRole('button',{name:person,exact:true});
    await participant.click();
    const history=page.getByRole('dialog',{name:'Personnel history'});
    assert.equal(await history.getByLabel('Filter by operator').inputValue(),personId);
    await history.getByRole('button',{name:'‹ Operation report'}).click();
    await history.waitFor({state:'hidden'});
    await dialog.getByText('Squad outcome',{exact:true}).waitFor();
    await participant.evaluate(el=>{if(document.activeElement!==el)throw Error('Historical participant did not regain focus');});
   }
   assert.equal(await dialog.getByRole('button',{name:'Watch replay'}).count(),0);
   await dialog.getByText('Report details & event log',{exact:true}).click();
   await dialog.getByText(/Raw spotting entry/).waitFor();
   const bounds=await dialog.evaluate(el=>{const b=el.querySelector('.campaign-focused-body');return [el.getBoundingClientRect().width,innerWidth,b.scrollWidth,b.clientWidth];});
   assert.ok(bounds[0]<=bounds[1]+1&&bounds[2]<=bounds[3]+1,bounds.join(','));
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.equal(await query.inputValue(),'Day 1');
   await row.evaluate(el=>{if(document.activeElement!==el)throw Error('Records row did not regain focus');});
   await page.getByRole('tab',{name:'Command',exact:true}).click();
   await page.getByText('Next authorization',{exact:true}).waitFor();
   if(mode==='western'){
    await page.getByRole('heading',{name:'ACU trousers',exact:true}).waitFor();
    await page.getByRole('tabpanel',{name:'Command'}).getByText('New authorization: Webbing flashlight',{exact:true}).waitFor();
   }
   await page.getByText('What this unlocks',{exact:true}).click();
   await page.locator('.cxr-record-command-next details[open] li').first().waitFor();
   await page.locator('#career-workspace-progression-panel .cxr-record-archive-link').click();
   await dialog.getByRole('button',{name:'‹ Command'}).click();
   assert.equal(await page.getByRole('tab',{name:'Command',exact:true}).getAttribute('aria-selected'),'true');
   await operations.click();
   if(mode==='eastern'){
    await page.getByRole('button',{name:/Opposition records/}).click();
    const intel=page.getByRole('dialog',{name:'Opposition records'});await intel.getByText('Historical reports only',{exact:true}).waitFor();
    await intel.getByText(/Recorded issue/).waitFor();
    await intel.getByRole('button',{name:/Day 1/}).click();
    await dialog.getByText('Objective completed',{exact:true}).waitFor();
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   }
   await page.getByRole('button',{name:'Personnel history',exact:true}).click();
   const history=page.getByRole('dialog',{name:'Personnel history'});
   assert.equal(await history.getByText(/Raw spotting entry/).count(),0);
   const personOption=await history.getByLabel('Filter by operator').locator('option').filter({hasText:person}).first().getAttribute('value');
   await history.getByLabel('Filter by operator').selectOption(personOption);
   const filteredNames=await history.locator('.cxr-history-person summary strong').allTextContents();
   assert.ok(filteredNames.length>0);assert.ok(filteredNames.every(name=>name===person));
   await history.getByRole('button',{name:'‹ Records'}).click();
   await page.locator('#campaign-tab-personnel').click();
   await page.getByRole('button',{name:/^Select .* · squad slot 1$/}).click();
   await page.getByRole('button',{name:'Profile',exact:true}).click();
   await page.getByRole('tab',{name:'Profile',exact:true}).click();
   await page.getByRole('button',{name:'Personnel history',exact:true}).click();
   assert.notEqual(await history.getByLabel('Filter by operator').inputValue(),'');
   await page.keyboard.press('Escape');await history.waitFor({state:'hidden'});
   assert.equal(await snapshot(),before);
   assert.deepEqual(errors,[]);
   console.log(mode,width,'Records, Command, archive and profile passed');
  }finally{await context.close();}
 }
}finally{await browser?.close();server.kill();}
