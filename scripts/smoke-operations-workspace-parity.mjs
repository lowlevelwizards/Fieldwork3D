/** Phone coverage for the four shared workspaces using actual Operations saves. */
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
 for(const force of ['western','eastern']){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
   const page=await context.newPage();
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   const key=await page.evaluate(async force=>{
    const {newOperationsCampaign}=await import('/src/campaign-state.ts');
    const {commitCampaignToSlot,campaignSlotKey}=await import('/src/campaign-save-slots.ts');
    if(!commitCampaignToSlot(newOperationsCampaign(503,force),'operations'))throw Error('Invalid Operations fixture');
    return campaignSlotKey('operations');
   },force);
   async function resume(){
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('.campaign-landing-primary').click({timeout:15000});
    await page.locator('.cxr-hq .campaign-command-progress').waitFor({timeout:15000});
   }
   const snapshot=()=>page.evaluate(key=>localStorage.getItem(key),key);
   await resume();
   const before=await snapshot();
   const step=async(tab,selector,label)=>{
    await page.locator('#campaign-tab-'+tab).click();
    await page.locator(selector).first().waitFor({timeout:12000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),force+' '+label+' overflows the phone');
    await page.screenshot({path:out+'/'+force+'-parity-'+label+'.png',animations:'disabled'});
   };
   await step('overview','.cxr-hq .campaign-command-progress','hq');
   await step('contracts','.cxr-case-card','orders');
   await page.locator('.cxr-case-card').first().click();
   await page.locator('.campaign-preflight-extra').filter({has:page.getByText('Recon & research',{exact:true})}).locator('summary').first().click();
   await page.getByRole('heading',{name:'Recon & research',exact:true}).waitFor({timeout:12000});
   await resume();
   await step('logistics','.cxr-supply','supply');
   await step('chronicle','[aria-label="Search operation records"]','records');
   await page.getByRole('tab',{name:'Command',exact:true}).click();
   await page.locator('#career-workspace-progression-panel .campaign-command-progress').waitFor({timeout:12000});
   assert.equal(await snapshot(),before,force+' browse-only actions changed its campaign save');
  } finally {await context.close();}
 }
} finally {await browser?.close();server.kill();}
