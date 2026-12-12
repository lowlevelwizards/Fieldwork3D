/** B0/B1 real tactical RAF witness. The observer counts actual scheduled
 * callbacks from the runtime module, including callbacks which submit no 3D.
 * Same script on exact baseline and candidate; host Chromium, not iPhone. */
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {chromium} from 'playwright';
const out=process.argv[2]??'artifacts/core-b/runtime.json';
const port=4421,base='http://127.0.0.1:'+port;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<150;i++){try{if((await fetch(base+'/breach.html')).ok){ready=true;break;}}catch{}await wait(150);}
 if(!ready)throw Error('CORE B Vite unavailable');
 const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome'].find(existsSync);
 browser=await chromium.launch({headless:true,...(process.env.FIELDWORK_CI_CHROME&&chrome?{executablePath:chrome}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window);
  let count=0,previous=null,gaps=[];
  window.__coreBRaf={reset(){count=0;previous=null;gaps=[];},read(){return {count,gaps:[...gaps]};}};
  window.requestAnimationFrame=cb=>{
   // The Vite source stack names the actual tactical runtime scheduler;
   // unrelated loading/Studio/Playwright RAF work is not counted.
   const tactical=String(new Error().stack).includes('breach-runtime-loop.ts');
   if(!tactical)return raf(cb);
   return raf(now=>{count++;if(previous!==null)gaps.push(now-previous);previous=now;cb(now);});
  };
 });
 const rows=[];
 async function sample(name){
  await page.waitForTimeout(1500);
  const start=await page.evaluate(()=>{window.__coreBRaf.reset();return performance.now();});
  await page.waitForTimeout(2200);
  const r=await page.evaluate(start=>({...window.__coreBRaf.read(),elapsedMs:performance.now()-start}),start);
  const gaps=[...r.gaps].sort((a,b)=>a-b),q=p=>gaps.length?gaps[Math.min(gaps.length-1,Math.ceil(gaps.length*p)-1)]:null;
  rows.push({name,callbacks:r.count,elapsedMs:r.elapsedMs,callbacksPerSecond:r.count*1000/r.elapsedMs,p50GapMs:q(.5),p95GapMs:q(.95),p99GapMs:q(.99)});
 }
 await page.goto(base+'/breach.html',{waitUntil:'domcontentloaded'});
 const quick=page.getByRole('button',{name:'QUICK PLAY',exact:true});
 await quick.waitFor({state:'visible',timeout:60000});await sample('menu');
 await quick.click();const setup=page.getByRole('dialog',{name:'Quick Play mission setup'});
 await setup.waitFor({state:'visible',timeout:60000});await sample('creator');
 const advanced=setup.locator('details.fw-quick-config-advanced');
 if(!(await advanced.evaluate(el=>el.open)))await advanced.locator(':scope > summary').click();
 await setup.getByRole('spinbutton',{name:'Seed, blank for random'}).fill('23');
 await setup.getByRole('button',{name:'GENERATE MISSION'}).click();
 await page.locator('#briefingClose').waitFor({state:'visible',timeout:180000});
 await sample('briefing');await page.locator('#briefingClose').click();
 await sample('planning');
 await page.locator('#play').click();
 await page.waitForFunction(()=>document.getElementById('phase')?.textContent==='EXECUTING',null,{timeout:30000});
 await sample('execution');
 if(errors.length)throw Error('Runtime browser errors: '+errors.join(' | '));
 if(rows.find(r=>r.name==='execution').callbacks<2)throw Error('No real live runtime callbacks observed');
 const result={schema:1,seed:23,viewport:[390,844],browser:browser.version(),note:'RAF counts and host wall gaps only; no native GPU claim.',rows};
 mkdirSync(dirname(out),{recursive:true});
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log('CORE_B_RUNTIME '+JSON.stringify(result));
}finally{await browser?.close();server.kill('SIGTERM');}
