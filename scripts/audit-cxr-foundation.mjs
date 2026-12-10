/** CXR0: same source-independent browser witness for baseline and candidate.
 * Uses deterministic domain-created fixtures and real persisted campaign entry.
 * No data from real player saves. Metrics are headless Chromium, not iPhone FPS. */
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const source=resolve(process.env.CXR_SOURCE_DIR??'.'),label=process.env.CXR_LABEL??'candidate';
const out=resolve(process.env.CXR_OUT??'artifacts/cxr',label);
const port=4199,origin='http://127.0.0.1:'+port;
mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,[resolve(source,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port',String(port),'--strictPort'],{cwd:source,stdio:'ignore'});
const result={label,fixtures:[]};
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/index.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true});
 for(const [name,width,height] of [['small',320,568],['phone',390,844],['large',430,932],['landscape',844,390],['tablet',768,1024],['desktop',1440,900]]){
  for(const fixture of ['start','injured','established','unavailable','accepted','depleted']){
   // Full matrix on standard phone; representative additional states elsewhere.
   if(name!=='phone'&&!['start','established'].includes(fixture))continue;
   const page=await browser.newPage({viewport:{width,height}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.addInitScript(()=>{
     const long=[];window.__cxrLong=long;
     try{new PerformanceObserver(list=>{for(const e of list.getEntries())long.push(e.duration);}).observe({entryTypes:['longtask']});}catch{}
    });
    await page.goto(origin+'/?cxrPerf=1',{waitUntil:'domcontentloaded'});
    const expected=await page.evaluate(async fixture=>{
     const starter=await import('/src/dispatch-campaign-starter.ts');
     const domain=await import('/src/campaign-state.ts');
     let c=starter.newDispatchPatrolCareer(812);
     const successes=fixture==='established'?12:fixture==='injured'?1:0;
     for(let i=0;i<successes;i++){
      const job=c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day);
      if(!job)throw Error('fixture has no assignment');
      c=domain.resolveOperation(domain.acceptContract(c,job.id),{id:'cxr-fixture-'+i,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:70,objective:true,participatingIds:[...c.squadIds],casualties:[],events:[]});
      if(c.history.length!==i+1)throw Error('fixture settlement failed');
     }
     if(fixture==='established'){
      c={...c,funds:10000};
      while(c.operators.length<8){
       const next=domain.hireRecruit(c);if(next===c||next.operators.length===c.operators.length)break;c=next;
      }
      if(c.operators.length<8)throw Error('established fixture did not recruit eight operators');
     }
     if(fixture==='injured'||fixture==='unavailable')c={...c,operators:c.operators.map((o,i)=>i===0||fixture==='unavailable'?{...o,injuries:1,recoveryDays:8,aftercare:undefined}:o)};
     if(fixture==='depleted')c={...c,supplies:{...c.supplies,ammo:0,medical:0,flash:0,wedges:0}};
     if(fixture==='accepted'){
      const job=c.contracts.find(k=>k.status==='available');c=domain.acceptContract(c,job.id);
      if(!c.activeContractId)throw Error('fixture acceptance failed');
     }
     const raw=JSON.stringify(c);
     if(!domain.readCampaign(raw))throw Error('invalid fixture '+fixture);
     localStorage.setItem('fieldwork3d.dispatch-campaign.v1',raw);
     localStorage.setItem('fieldwork3d.campaign-active-slot.v1','dispatch');
     return {operators:c.operators.length,history:c.history.length,raw};
    },fixture);
    await page.reload({waitUntil:'domcontentloaded'});
    const entry=page.getByRole('button',{name:'Continue DISPATCH CAMPAIGN'});
    await entry.waitFor({timeout:45000});
    const started=await page.evaluate(()=>performance.now());
    await entry.click();
    await page.locator('#campaign-panel-overview:visible').waitFor({timeout:45000});
    const initial=await page.evaluate(start=>({ms:performance.now()-start,nodes:document.querySelector('.campaign-shell').querySelectorAll('*').length,inspectors:document.querySelectorAll('.campaign-person').length,mounted:Array.from(document.querySelectorAll('[role=tabpanel][id^=campaign-panel-]')).filter(e=>e.childElementCount).length}),started);
    const tabs=['overview','personnel','contracts','logistics','chronicle'];
    const timings=[];
    for(let pass=0;pass<2;pass++)for(const tab of tabs){
     const t=await page.evaluate(()=>performance.now());
     await page.locator('#campaign-tab-'+tab).click();
     await page.locator('#campaign-panel-'+tab+':visible').waitFor();
     const measure=await page.evaluate(({tab,t})=>{
      const panel=document.getElementById('campaign-panel-'+tab),root=document.querySelector('.campaign-screen');
      return {tab,ms:performance.now()-t,nodes:root.querySelectorAll('*').length,panelNodes:panel.querySelectorAll('*').length,inspectors:root.querySelectorAll('.campaign-person').length,overflow:root.scrollWidth-root.clientWidth};
     },{tab,t});
     timings.push({pass,...measure});
     assert.ok(measure.overflow<=3,name+' '+fixture+' '+tab+' overflow');
     if(pass===0&&['start','injured','established'].includes(fixture))await page.screenshot({path:out+'/'+name+'-'+fixture+'-'+tab+'.png',animations:'disabled'});
    }
    const instrumentation=await page.evaluate(async()=>{
     let samples=[];try{samples=(await import('/src/ui/campaign/workspace-lifecycle.ts')).campaignPerformanceSamples();}catch{}
     return {samples,longTasks:window.__cxrLong??[],heap:performance.memory?.usedJSHeapSize??null,captures:document.querySelectorAll('.campaign-portrait-capture').length};
    });
    assert.equal(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1')),expected.raw,'Browsing changed saved state');
    assert.deepEqual(errors,[],'Browser errors');
    if(label==='candidate'){
     assert.equal(initial.mounted,1,'Initial HQ must mount only HQ');
     assert.equal(initial.inspectors,0,'Initial HQ must not mount operator inspectors');
     assert.equal(timings.find(x=>x.tab==='personnel').inspectors,1,'Only selected inspector may be mounted');
    }
    result.fixtures.push({name,fixture,operators:expected.operators,history:expected.history,initial,timings,instrumentation});
    console.log(JSON.stringify({label,name,fixture,initial,warmMs:timings.filter(x=>x.pass===1).map(x=>Math.round(x.ms))}));
   }finally{await page.close();}
  }
 }
}finally{
 writeFileSync(out+'/metrics.json',JSON.stringify(result,null,2));
 await browser?.close();server.kill();
}
