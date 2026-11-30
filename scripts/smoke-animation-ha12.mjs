import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const mode=process.argv.includes('--baseline')?'0':'1';
const out='artifacts/ha12/gallery/'+(mode==='1'?'candidate':'baseline');
const port=4296,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/casualty-transport-lab.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 if(!ready)throw Error('Transport Lab failed to start');
 await mkdir(out,{recursive:true});
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/casualty-transport-lab.html?ha12='+mode);
 await page.waitForFunction(()=>document.querySelector('#stage canvas')&&document.querySelector('#detail')?.textContent.includes('FRAME'));
 for(const transport of ['carry','drag']){
  await page.locator('#mode').selectOption(transport);
  for(const scenario of ['straight','corner','doorway']){
   await page.locator('#scenario').selectOption(scenario);
   for(const frame of [40,100,240,480]){
    await page.locator('#time').evaluate((e,n)=>{e.value=String(n);e.dispatchEvent(new Event('input',{bubbles:true}));},frame);
    await page.waitForFunction(n=>document.querySelector('#detail')?.textContent.includes('FRAME '+n+'\n'),frame);
    await page.screenshot({path:out+'/'+transport+'-'+scenario+'-'+frame+'.png'});
   }
  }
 }
 if(process.argv.includes('--ha14')){
  await page.locator('#ha14PairCompare').check();
  await page.waitForFunction(()=>document.querySelector('#detail')?.textContent.includes('RIGHT: PROCEDURAL PAIR'));
  await page.screenshot({path:out+'/ha14-paired-reference.png'});
  await page.locator('#ha14PairCompare').uncheck();
 }
 if(errors.length)throw Error(errors.join(' | '));
}finally{if(browser)await browser.close();server.kill('SIGTERM');}
