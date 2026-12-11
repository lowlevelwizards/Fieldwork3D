/** EIE1: real career reward projection, native dialog, production thumbnail queue.
 * The operation result is a deterministic settlement fixture, not a live mission. */
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4299',out='artifacts/operations-room/eie-return';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4299','--strictPort'],{stdio:'ignore'});
let browser;const results=[];
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready,'Vite did not start');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [name,width,height] of [['compact',320,568],['portrait',390,844],['landscape',844,390],['desktop',1280,800]]){
  const mobile=name!=='desktop',context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const result={name,errors};results.push(result);
  const tap=locator=>mobile?locator.tap():locator.click();
  try{
   await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').waitFor({timeout:60000});
   await page.evaluate(async()=>{
    const {newDispatchPatrolCareer}=await import('/src/dispatch-campaign-starter.ts');
    const {acceptContract,resolveOperation,readCampaign}=await import('/src/campaign-state.ts');
    const {projectCareerReturn}=await import('/src/ui/campaign/career-return-summary.ts');
    const {createOperationReturn}=await import('/src/ui/campaign/headquarters-details.ts');
    const {createCampaignPortraits}=await import('/src/ui/campaign/operator-portraits.ts');
    const start=newDispatchPatrolCareer(812);
    const c={...start,dispatchDepartment:{...start.dispatchDepartment,successful:2,responses:2}};
    const job=c.contracts.find(k=>k.status==='available');
    const report={id:'eie-third',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[]};
    const settled=resolveOperation(acceptContract(c,job.id),report);
    if(settled.dispatchDepartment.successful!==3||!readCampaign(JSON.stringify(settled)))throw Error('Invalid settled career fixture');
    const original=JSON.stringify(settled),host=document.createElement('section');host.className='campaign-release-c';host.id='eie-fixture';
    document.body.append(host);const portraits=createCampaignPortraits();
    let supply=0;
    const paint=()=>portraits.paint(host,settled);
    const detail=createOperationReturn(settled,projectCareerReturn(settled),settled.contracts,{review(){},personnel(){},record(){},rewards(){supply++;},paint},true);
    host.append(detail);detail.open=true;
    window.eie={detail,paint,unchanged:()=>JSON.stringify(settled)===original,supply:()=>supply,dispose:()=>{portraits.cancel();host.remove();}};
   });
   const dialog=page.getByRole('dialog',{name:'Career developments',exact:true});
   await dialog.waitFor({state:'visible'});
   const tiles=dialog.locator('.campaign-cp-unlock');
   assert.ok(await tiles.count()>=6,'Third-operation unlocks missing');
   for(const id of ['rig-light','top-uniform','feet-boots','feet-hiking-boots']){
    const preview=dialog.locator('[data-campaign-asset="gear:'+id+'"]');
    await preview.locator('img').waitFor({state:'visible',timeout:60000});
    const geometry=await preview.evaluate(el=>{
     const a=el.getBoundingClientRect(),img=el.querySelector('img'),b=img.getBoundingClientRect();
     return {bounded:b.left>=a.left-1&&b.top>=a.top-1&&b.right<=a.right+1&&b.bottom<=a.bottom+1,passive:getComputedStyle(img).pointerEvents==='none',loaded:img.complete&&img.naturalWidth>0};
    });
    assert.deepEqual(geometry,{bounded:true,passive:true,loaded:true},id+' preview');
   }
   const broken=await dialog.locator('.campaign-cp-unlocks').first().evaluate(el=>{
    const host=document.createElement('div');host.className='campaign-catalog-preview';host.dataset.campaignAsset='invalid-eie-id';el.append(host);window.eie.paint();return true;
   });
   assert.ok(broken);
   await dialog.locator('[data-campaign-asset="invalid-eie-id"][data-portrait-state="unavailable"]').waitFor();
   const next=dialog.getByRole('button',{name:'CONTINUE TO HQ',exact:true});
   await next.waitFor({state:'visible'});
   assert.ok(await next.evaluate(el=>{const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight+1&&b.height>=44&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')===el;}),'Continue is offscreen or obscured');
   await page.screenshot({path:out+'/'+name+'.png'});
   await tap(next);await dialog.waitFor({state:'hidden'});
   await page.evaluate(()=>{window.eie.detail.open=true;});
   await dialog.waitFor({state:'visible'});
   await tap(dialog.getByRole('button',{name:'BACK',exact:true}));await dialog.waitFor({state:'hidden'});
   await page.evaluate(()=>{window.eie.detail.open=true;});
   await dialog.waitFor({state:'visible'});
   await tap(dialog.getByRole('button',{name:'OPEN SUPPLY',exact:true}));await dialog.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>window.eie.supply()),1);
   assert.ok(await page.evaluate(()=>window.eie.unchanged()),'UI changed settled career');
   await page.evaluate(()=>window.eie.dispose());
   await page.waitForFunction(()=>!document.querySelector('.campaign-portrait-capture'),null,{timeout:30000});
   assert.deepEqual(errors,[]);result.ok=true;
  }catch(e){result.ok=false;result.error=String(e);await page.screenshot({path:out+'/'+name+'-FAILED.png'}).catch(()=>{});}
  finally{await context.close();}
  console.log('EIE_RETURN '+JSON.stringify(result));
 }
}finally{await browser?.close();server.kill('SIGTERM');await writeFile(out+'/results.json',JSON.stringify(results,null,2));}
assert.ok(results.length===4&&results.every(r=>r.ok),'EIE return browser regression failed');
