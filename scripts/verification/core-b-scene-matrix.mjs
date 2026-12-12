/** Same browser/scene driver for exact base and candidate. */
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {chromium} from 'playwright';
const out=process.argv[2]??'artifacts/core-b/matrix.json';
const port=4422,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<150;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 if(!ready)throw Error('CORE B matrix Vite unavailable');
 const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome'].find(existsSync);
 browser=await chromium.launch({headless:true,...(process.env.FIELDWORK_CI_CHROME&&chrome?{executablePath:chrome}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const url=origin+'/core-b-fixture?coldBench=1';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
 await page.goto(url);
 const soak=process.argv.includes('--soak');
 const result=await page.evaluate(async soak=>{const mod=await import('/scripts/verification/core-b-scene-matrix-fixture.mjs');return soak?mod.renderCoreResourceSoak():mod.renderCoreMatrix();},soak);
 result.browser=browser.version();result.viewport=[390,844];
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 if(soak)console.log('CORE_B_SOAK '+JSON.stringify({loads:result.rows.length,initialCanvases:result.initialCanvases,finalCanvases:result.finalCanvases,last:result.rows.slice(-3)}));
 else console.log('CORE_B_MATRIX '+JSON.stringify({maxDeployment:result.maxDeployment,unsupported:result.unsupported,rows:result.rows.map(r=>({id:r.id,seed:r.seed,friendly:r.friendly,hostiles:r.hostiles,civilians:r.civilians,mainDraws:r.samples.at(-1).mainDraws,sceneCpu:r.sceneCpu})),siteSwaps:result.siteSwaps.length}));
}finally{await browser?.close();server.kill('SIGTERM');}
