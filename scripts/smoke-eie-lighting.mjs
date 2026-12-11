/** Actual WebGL shader and powered-room pixel witness; not a real-device benchmark. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4298',out='artifacts/eie-lighting';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4298','--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready,'Vite did not start');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram|GL_INVALID/i.test(m.text()))errors.push(m.text());});
 await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
 const result=await page.evaluate(async()=>{
  const fixture=await import('/scripts/eie-lighting-browser-fixture.mjs');
  return fixture.runLightingFixture();
 });
 assert.deepEqual(errors,[]);
 assert.ok(result.before.lit>result.before.dark+25,JSON.stringify(result.before));
 assert.ok(result.before.boundaryDark<result.before.lit,JSON.stringify(result.before));
 assert.ok(result.before.outside>result.before.dark+25);
 assert.ok(result.after.lit<result.before.lit-20);
 assert.ok(Math.abs(result.before.outside-result.after.outside)<3);
 assert.ok(Number.isFinite(result.toonDark));
 assert.ok(result.outsideDark>result.insideDark+25,JSON.stringify(result));
 assert.ok(Math.abs(result.outsideDark-result.outsideLit)<3);
 assert.ok(result.insideLit>result.insideDark+20);
 assert.ok(result.daylightClosed.windowed>result.daylightClosed.adjacent+20,JSON.stringify(result.daylightClosed));
 assert.ok(result.daylightOpen.adjacent>result.daylightClosed.adjacent+5,JSON.stringify(result.daylightOpen));
 assert.ok(result.daylightCovered.windowed<result.daylightOpen.windowed-20);
 assert.ok(result.daylightCovered.adjacent<result.daylightOpen.adjacent-5);
 assert.ok(Math.abs(result.daylightOpen.outside-result.daylightCovered.outside)<3);
 assert.ok(result.nativeDisabled,'No duplicate native lights during modern flash');
 for(const kind of ['floor','mark','casing','dust']){
  assert.ok(result.flashPeak[kind]>result.flashBefore[kind]+3,kind+' '+JSON.stringify({before:result.flashBefore,peak:result.flashPeak}));
  assert.ok(result.flashFade[kind]<result.flashPeak[kind]);
  assert.ok(result.flashReduced[kind]<result.flashPeak[kind]);
 }
 assert.ok(Math.abs(result.flashPeak.blocked-result.flashBefore.blocked)<3);
 assert.equal(result.flashPeak.cue,result.flashBefore.cue,'UI-like unpatched material stays unchanged');
 assert.deepEqual(result.flashPeak,result.flashRewind);
 assert.deepEqual(result.flashBefore,result.flashExpired);
 await writeFile(out+'/flash-physical.png',Buffer.from(result.flashImage.split(',')[1],'base64'));
 delete result.flashImage;
 await writeFile(out+'/daylight-connected.png',Buffer.from(result.daylightImage.split(',')[1],'base64'));
 delete result.daylightImage;
 await writeFile(out+'/rooms.png',Buffer.from(result.initial.split(',')[1],'base64'));
 delete result.initial;
 await writeFile(out+'/results.json',JSON.stringify(result,null,2));
 console.log('EIE_LIGHTING '+JSON.stringify(result));
}finally{await browser?.close();server.kill('SIGTERM');}
