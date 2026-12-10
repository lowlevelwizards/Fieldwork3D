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
  for(const fixture of ['start','injured','established','unavailable','accepted','depleted',...(label==='candidate'?['wide-team']:[])]){
   // Full matrix on standard phone; representative additional states elsewhere.
   if(fixture==='wide-team'&&!['small','phone','landscape','desktop'].includes(name))continue;
   if(name!=='phone'&&!['start','established','wide-team'].includes(fixture))continue;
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
     const successes=fixture==='wide-team'?20:fixture==='established'?12:fixture==='injured'?1:0;
     for(let i=0;i<successes;i++){
      const job=c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day);
      if(!job)throw Error('fixture has no assignment');
      c=domain.resolveOperation(domain.acceptContract(c,job.id),{id:'cxr-fixture-'+i,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:70,objective:true,participatingIds:[...c.squadIds],casualties:[],events:[]});
      if(c.history.length!==i+1)throw Error('fixture settlement failed');
     }
     if(fixture==='established'||fixture==='wide-team'){
      c={...c,funds:10000};
      while(c.operators.length<8){
       const next=domain.hireRecruit(c);if(next===c||next.operators.length===c.operators.length)break;c=next;
      }
      if(c.operators.length<8)throw Error('established fixture did not recruit eight operators');
      if(fixture==='wide-team'){
       for(const o of c.operators.filter(o=>!c.squadIds.includes(o.id)))c=domain.assignOperatorToSlot(c,c.squadIds.length,o.id);
       if(c.squadIds.length!==8)throw Error('wide-team fixture not fully assigned');
      }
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
    if(label==='candidate'&&await page.locator('.cxr-hq').count()){
     const hq=page.locator('.cxr-hq');
     const decision=await hq.getAttribute('data-decision');
     assert.equal(await hq.locator('.campaign-overview-primary-action').count(),1,'One main HQ action');
     assert.equal(await hq.locator('.campaign-duty-banner,.campaign-next-action,.campaign-readiness-warning,.campaign-milestone-receipt').count(),0,'Retired duplicate HQ panels');
     const expectedDecision=fixture==='accepted'?'resume':fixture==='injured'||fixture==='unavailable'?'prepare':'assignment';
     assert.equal(decision,expectedDecision,name+' '+fixture+' primary decision');
     const fit=await hq.locator('.campaign-overview-primary-action').evaluate(el=>{const r=el.getBoundingClientRect(),g=el.closest('.campaign-grid').getBoundingClientRect();return {bottom:r.bottom,limit:g.bottom,top:r.top,start:g.top};});
     // In short landscape, scrolling is allowed rather than truncating controls.
     if(name==='phone'||name==='large')assert.ok(fit.bottom<=fit.limit+3&&fit.top>=fit.start-3,name+' main decision below fold');
     const receipt=hq.locator('.campaign-duty-return');
     if(fixture==='injured'){
      assert.equal(await receipt.count(),1);
      assert.equal(await receipt.locator('.campaign-focused-body').evaluate(el=>el.childElementCount),0,'Receipt lazy construction');
      const meter=await hq.locator('progress').evaluate(el=>({value:el.value,max:el.max}));
      assert.deepEqual(meter,{value:1,max:3});
      await receipt.locator(':scope > summary').click();
      await receipt.locator('dialog[open]').waitFor();
      assert.match(await receipt.locator('dialog').innerText(),/ASSIGNMENT COMPLETED/i);
      await receipt.getByRole('button',{name:'BACK',exact:true}).click();
      await receipt.locator('dialog').waitFor({state:'hidden'});
      await hq.getByRole('button',{name:'Prepare team',exact:true}).click();
      assert.equal(await page.locator('#campaign-panel-personnel').isVisible(),true);
      await page.locator('#campaign-tab-overview').click();
     }
     if(fixture==='unavailable'){
      const recovery=hq.getByRole('button',{name:'Review recovery break',exact:true});
      assert.equal(await recovery.count(),1);
      await recovery.click();
      const confirm=page.getByRole('alertdialog');
      await confirm.waitFor();
      await confirm.getByRole('button',{name:'CANCEL',exact:true}).click();
     }
     if(fixture==='depleted')assert.equal(await hq.getByRole('button',{name:/Supply needs attention/}).count(),1);
    }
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
     if(pass===0&&label==='candidate'&&tab==='logistics'&&await page.locator('.cxr-supply').count()){
      const supply=page.locator('.cxr-supply');
      assert.equal(await supply.locator('.campaign-visual-catalog').count(),0);
      assert.equal(await supply.locator('.campaign-focused-body').evaluateAll(els=>els.reduce((n,el)=>n+el.childElementCount,0)),0);
     }
     if(pass===0&&label==='candidate'&&tab==='contracts'&&await page.locator('.cxr-cases').count()){
      const cases=page.locator('.cxr-cases');
      assert.equal(await cases.locator('.campaign-uxr-case-prev,.campaign-uxr-case-index,.campaign-contract-intelligence').count(),0);
      if(fixture==='accepted')assert.equal(await cases.getByRole('button',{name:'Continue deployment',exact:true}).count(),1);
      else assert.ok(await cases.locator('.cxr-case-card').count()>0);
     }
     if(pass===0&&label==='candidate'&&tab==='personnel'&&await page.locator('.cxr-team').count()){
      const team=page.locator('.cxr-team');
      assert.equal(await team.locator('.campaign-person').count(),1);
      assert.equal(await team.locator('.campaign-person-expand,.campaign-person-visual-detail,.campaign-continuity').count(),0);
      assert.equal(await team.locator('.cxr-team-identity .campaign-selected-model').count(),1);
      const slots=await team.locator('.cxr-team-tiles .campaign-uxr-slot-main').evaluateAll(els=>els.map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));
      assert.ok(slots.every(s=>s.width>=44&&s.height>=44),name+' roster touch targets');
      if(fixture==='wide-team')assert.equal(slots.length,8);
      if(fixture==='injured'||fixture==='unavailable'){
       assert.equal(await team.locator('.campaign-inspector-personnel').count(),1);
       assert.equal(await team.locator('.campaign-inspector-loadout').count(),0,'Unavailable operator starts with recovery, no eager gear');
       assert.equal(await team.locator('.cxr-team-timeline').count(),1);
      }
      if(fixture==='accepted')assert.equal(await team.locator('.cxr-team-change:not(:disabled)').count(),0);
     }
     if(pass===0&&label==='candidate'&&tab==='chronicle'&&await page.locator('.cxr-career').count()){
      const career=page.locator('.cxr-career');
      assert.equal(await career.locator('.campaign-career-records-pane,.campaign-career-department-pane').count(),0,'Inactive Career sections not mounted');
      assert.equal(await career.locator('.cxr-milestone-detail .campaign-cp-unlocks').count(),0,'Milestone equipment lazy');
      await career.getByRole('tab',{name:'Operations',exact:true}).click();
      assert.ok(await career.locator('.cxr-operation-index button[data-report-id]').count()<=8);
      if(expected.history>8){
       await career.locator('.campaign-catalog-pager').getByRole('button',{name:'Next',exact:true}).click();
       const old=career.locator('.cxr-operation-index button[data-report-id]').first();
       const id=await old.getAttribute('data-report-id');await old.click();
       const report=career.locator('.cxr-operation-route dialog[open]');
       await report.waitFor();assert.equal(await report.locator('.cxr-operation-report').getAttribute('data-report-id'),id);
       await report.getByRole('button',{name:'BACK',exact:true}).click();await report.waitFor({state:'hidden'});
      }
      await career.getByRole('tab',{name:'Department',exact:true}).click();
      assert.equal(await career.locator('.cxr-department-standing progress').count(),1);
      assert.equal(await career.locator('.campaign-career-archive-route .campaign-focused-body').evaluate(el=>el.childElementCount),0);
      await career.getByRole('tab',{name:'Progression',exact:true}).click();
     }
     if(pass===0&&['start','injured','established','wide-team'].includes(fixture))await page.screenshot({path:out+'/'+name+'-'+fixture+'-'+tab+'.png',animations:'disabled'});
    }
    if(label==='candidate'&&name==='phone'&&fixture==='start'&&await page.locator('.cxr-career').count()){
     const witness=await page.evaluate(async()=>{
      const {createCampaignPortraits}=await import('/src/ui/campaign/operator-portraits.ts');
      const c=JSON.parse(localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
      let created=0,disposed=0,reads=0,hold=false,release=null;
      const service=createCampaignPortraits(()=>{created++;return {isReady:()=>true,dispose:()=>disposed++,renderModelThumbnailAsync:async(_target,valid)=>{reads++;if(hold)await new Promise(r=>{release=r;});else await new Promise(r=>setTimeout(r,20));return valid()?'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7':null;}};});
      const make=asset=>{const root=document.createElement('div'),host=document.createElement('span');root.style.cssText='position:fixed;top:0;left:0;width:40px;height:40px;pointer-events:none';host.style.cssText='display:block;width:20px;height:20px';host.dataset.campaignAsset=asset;root.append(host);document.body.append(root);return {root,host};};
      const a=make('ammo'),b=make('ammo'),d=make('medical');
      try{
       service.paint(a.root,c);service.paint(b.root,c);service.paint(d.root,c);
       for(let i=0;i<120&&!([a,b,d].every(x=>x.host.dataset.portraitState==='ready')&&disposed===1);i++)await new Promise(r=>setTimeout(r,16));
       const initial={created,disposed,reads,ready:[a,b,d].every(x=>x.host.dataset.portraitState==='ready')};
       service.paint(a.root,c);service.paint(b.root,c);await new Promise(r=>setTimeout(r,100));
       const warm=reads;
       const stale=make('sidearm:glock-g19-gen3');hold=true;
       service.paint(stale.root,c);for(let i=0;i<120&&!release;i++)await new Promise(r=>setTimeout(r,16));
       if(!release)throw Error('Cancelled capture witness did not start');
       service.cancel();stale.root.remove();release();await new Promise(r=>setTimeout(r,100));
       return {initial,warm,staleWrites:stale.host.querySelectorAll('img').length};
      }finally{service.cancel();a.root.remove();b.root.remove();d.root.remove();}
     });
     assert.deepEqual(witness.initial,{created:1,disposed:1,reads:2,ready:true},'Concurrent visible scopes share one batch and duplicate capture');
     assert.equal(witness.warm,2,'Retained previews must not recapture');
     assert.equal(witness.staleWrites,0,'Cancelled or detached preview must not receive stale image');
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
