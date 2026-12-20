/** Shared campaign home across real Dispatch and Operations saves. */
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const port=4197, origin='http://127.0.0.1:'+port;
const out=process.env.OPERATIONS_ACCEPTANCE_DIR??'artifacts/operations-room';
mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try {
 for(let attempt=0;;attempt++){
  try { if((await fetch(origin)).ok)break; } catch {}
  if(attempt===119)throw Error('Vite never became ready');
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 browser=await chromium.launch({headless:true});
 for(const [mode,width,height] of [['eastern',390,844],['western',320,640],['dispatch',390,844],['eastern',1280,800]]){
  const mobile=width<700;
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  try {
   const page=await context.newPage();
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   async function seed(accepted){
    return page.evaluate(async ({mode,accepted})=>{
     const {newOperationsCampaign,acceptContract}=await import('/src/campaign-state.ts');
     const {newDispatchPatrolCareer}=await import('/src/dispatch-campaign-starter.ts');
     const {commitCampaignToSlot,campaignSlotKey}=await import('/src/campaign-save-slots.ts');
     const slot=mode==='dispatch'?'dispatch':'operations';
     let c=slot==='dispatch'?newDispatchPatrolCareer(812):newOperationsCampaign(503,mode);
     if(mode==='eastern')c={...c,operators:c.operators.map(o=>o.id===c.squadIds[0]?{...o,recoveryDays:1,
      medicalSupplies:Object.fromEntries(Object.keys(o.medicalSupplies).map(k=>[k,0]))}:o)};
     if(accepted){
      const job=c.contracts.find(k=>k.status==='available'&&!k.deferredUntil);
      c=acceptContract(c,job.id);
      if(c.activeContractId!==job.id)throw Error('Unable to commit fixture order');
     }
     if(!commitCampaignToSlot(c,slot))throw Error('Invalid campaign fixture');
     return campaignSlotKey(slot);
    },{mode,accepted});
   }
   const resume=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('.campaign-landing-primary').click({timeout:15000});
    await page.locator('.campaign-compact-home').waitFor({timeout:15000});
   };
   let key=await seed(false);
   const snapshot=()=>page.evaluate(key=>localStorage.getItem(key),key);
   await resume();
   const before=await snapshot();
   const nav=page.getByRole('tablist',{name:'Operations Room sections'});
   assert.deepEqual(await nav.getByRole('tab').allTextContents(),['HQ','Team','Orders','Supply','Records']);
   const checkLayout=async()=>{
    const layout=await page.evaluate(()=>{
     const grid=document.querySelector('.campaign-compact-home>.campaign-grid');
     const nav=document.querySelector('.campaign-compact-home>.campaign-tabs');
     return {sharedTheme:!!getComputedStyle(nav).getPropertyValue('--cx-body').trim(),scrollWidth:grid.scrollWidth,clientWidth:grid.clientWidth,gridBottom:grid.getBoundingClientRect().bottom,navTop:nav.getBoundingClientRect().top,navBottom:nav.getBoundingClientRect().bottom,height:innerHeight};
    });
    assert.ok(layout.sharedTheme&&layout.scrollWidth<=layout.clientWidth+1&&layout.gridBottom<=layout.navTop+1&&layout.navBottom<=layout.height+1,JSON.stringify(layout));
   };
   const clickTab=async(name)=>{await nav.getByRole('tab',{name,exact:true}).click();await checkLayout();};
   await checkLayout();
   await page.locator('.cxr-next-unlock').waitFor();
   if(mode==='eastern')assert.match(await page.getByRole('button',{name:/Squad readiness/}).innerText(),/restricted/);
   await page.getByLabel('Open campaign menu').click();
   const menu=page.getByRole('dialog',{name:/saves/i});
   await menu.getByRole('button',{name:'Export campaign save'}).waitFor();
   await menu.getByRole('button',{name:'Back'}).click();
   await clickTab('Orders');
   await page.locator('.cxr-case-card').first().waitFor();
   await page.locator('.cxr-case-card').first().click();
   await page.locator('.campaign-preflight').waitFor();
   await resume();
   await clickTab('Supply');
   if(mode==='eastern'){
    await page.getByText('Manage issued supplies',{exact:true}).click();
    const issue=page.getByRole('dialog',{name:'Issued supplies',exact:true});
    await issue.getByRole('button',{name:/Refill squad using/}).waitFor();
    await issue.getByRole('button',{name:'Back'}).click();
   }
   const ammo=page.getByLabel(/Select AMMUNITION/i);
   const row=await ammo.evaluate(el=>{
    const style=getComputedStyle(el),box=el.getBoundingClientRect();
    return {display:style.display,height:box.height};
   });
   assert.ok(row.display==='flex'&&row.height>=44&&row.height<=68,JSON.stringify(row));
   await ammo.click();
   const stock=page.getByRole('dialog',{name:'Ammunition',exact:true});
   await stock.getByRole('button',{name:/Buy /}).waitFor();
   await stock.getByRole('button',{name:'Back'}).click();
   await clickTab('Records');
   await page.locator('.cxr-career').waitFor();
   if(mode!=='dispatch'){
    await page.getByRole('tab',{name:'Command',exact:true}).click();
    await page.locator('#career-workspace-progression-panel .campaign-command-progress').waitFor();
   }
   assert.equal(await snapshot(),before,mode+' browse-only actions changed the save');
   key=await seed(true);
   await resume();
   const committed=await snapshot();
   const card=page.locator('.cxr-case-committed:visible');
   const title=await card.locator('h2').innerText();
   await page.screenshot({path:out+'/'+mode+'-'+width+'-hq.png',animations:'disabled'});
   await clickTab('Orders');
   assert.equal(await card.locator('h2').innerText(),title);
   assert.equal(await page.locator('.cxr-case-card:visible,.campaign-tab-count').count(),0);
   await page.screenshot({path:out+'/'+mode+'-'+width+'-orders.png',animations:'disabled'});
   await clickTab('Supply');
   await page.getByText('Supply issue reopens after deployment.',{exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:/Service squad · 0/}).count(),0);
   await page.screenshot({path:out+'/'+mode+'-'+width+'-supply.png',animations:'disabled'});
   assert.equal(await snapshot(),committed,mode+' continued browsing changed the save');
   await clickTab('Orders');
   await card.getByRole('button',{name:'Resume planning'}).click();
   await page.locator('#briefingPanel').waitFor({state:'visible',timeout:15000});
   await page.locator('.campaign-compact-home').waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);
   console.log('Campaign workspace passed:',mode,width);
  } finally {await context.close();}
 }
} finally {await browser?.close();server.kill();}
