/** Real tactical UI, with an injected fixture for reproducible extraction.
 * CHROMIUM_PATH can point to a system Chromium instead of Playwright's bundle. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

const port=4196,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;;i++){
  try{if((await fetch(origin)).ok)break;}catch{}
  if(i===99)throw Error('Vite did not start');
  await new Promise(r=>setTimeout(r,200));
 }
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--disable-gpu']});
 const page=await browser.newPage({viewport:{width:320,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await page.route('**/src/breach-main.ts',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text())+`
import {configureDeploymentStrength as r4Strength} from '/src/breach-game.ts';
import {requestIndividualExtraction as r4Queue,commitIndividualExtractions as r4Commit} from '/src/breach-operation-outcomes.ts';
import {applyReplayFrame as r4Frame,MissionRecorder as R4Recorder} from '/src/breach-replay.ts';
const r4rec=new R4Recorder();
window.r4Fixture={
 grow(){const result=r4Strength(state,8);ui.briefingClose.click();cameraMode('plan2d');refreshTacticalUi();return result;},
 sample(){r4rec.capture(state,true);return r4rec.frames.length;},
 extract(ids){
  state.started=true;state.phase='planning';
  for(const id of ids){const a=state.operators.find(x=>x.id===id);a.p={...state.scenario.extract};if(!r4Queue(state,id))throw Error(id+' cannot be extracted');}
  state.phase='running';const count=r4Commit(state).length;
  state.phase='planning';state.seconds+=1;refreshTacticalUi();return count;
 },
 seek(index,id){if(!replaying)state=missionController.createReplaySession(r4rec,state);replaying=true;selected=id;r4Frame(state,r4rec.frames[index]);updateHud();return selected;}
};`});
 });
 await page.goto(origin+'/?quick&seed=78220&coldPrewarm=0',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.r4Fixture,{},{timeout:30000});
 assert.equal(await page.evaluate(()=>r4Fixture.grow()),true);
 const active=()=>page.evaluate(()=>[...document.querySelectorAll('.units .unit:not([hidden])')].map(e=>e.id));
 const selected=()=>page.evaluate(()=>[...document.querySelectorAll('.units [aria-pressed=true]')].map(e=>e.id));
 async function fits(count){
  assert.equal((await active()).length,count);
  const layout=await page.evaluate(()=>{
   const rail=document.querySelector('.units'),nav=rail.closest('.bar');
   const r=rail.getBoundingClientRect();
   const rects=[...rail.querySelectorAll('.unit:not([hidden])')].map(e=>e.getBoundingClientRect());
   const actions=[...nav.querySelectorAll('.actions button:not([hidden])')].map(e=>e.getBoundingClientRect());
   return {clipped:rail.scrollWidth>rail.clientWidth+1||rail.scrollHeight>rail.clientHeight+1,
    columns:getComputedStyle(rail).gridTemplateColumns.split(' ').length,
    rows:new Set(rects.map(p=>p.top)).size,
    allOnscreen:[...rects,...actions].every(p=>p.width>=43&&p.height>=43&&p.right<=innerWidth+1&&p.left>=-1&&p.bottom<=innerHeight+1),
    contained:rects.every(p=>p.left>=r.left-1&&p.right<=r.right+1&&p.top>=r.top-1&&p.bottom<=r.bottom+1)};
  });
  assert.ok(!layout.clipped&&layout.allOnscreen&&layout.contained,JSON.stringify(layout));
  assert.equal(layout.columns,count>4?Math.ceil(count/2):count);
  assert.equal(layout.rows,count>4?2:1);
 }
 for(const [width,height] of [[320,740],[390,844],[740,420]]){
  await page.setViewportSize({width,height});await fits(8);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('.units #ember').tap();
 assert.deepEqual(await selected(),['ember']);
 assert.equal(await page.evaluate(()=>r4Fixture.sample()),1);
 // The old layout keyed off exactly this callsign, despite seven remaining.
 assert.equal(await page.evaluate(()=>r4Fixture.extract(['kite'])),1);
 await fits(7);assert.deepEqual(await selected(),['ember']);
 assert.equal(await page.evaluate(()=>r4Fixture.extract(['ash','vale','ember'])),3);
 await fits(4);assert.deepEqual(await selected(),['rook']);
 assert.deepEqual(await active(),['rook','moss','piper','juno']);
 assert.equal(await page.evaluate(()=>r4Fixture.sample()),2);
 assert.equal(await page.evaluate(()=>r4Fixture.seek(1,'ember')),'ember');
 assert.ok(!(await active()).includes('ember'));
 assert.equal(await page.evaluate(()=>r4Fixture.seek(0,'ember')),'ember');
 assert.ok((await active()).includes('ember'));assert.deepEqual(await selected(),['ember']);
 assert.equal(await page.evaluate(()=>r4Fixture.seek(1,'ember')),'ember','preserve replay camera identity');
 assert.ok(!(await active()).includes('ember'));assert.deepEqual(await selected(),[]);
 console.log('R4: 320/390px portrait and landscape; live 8→7→4, selection, forward/rewind membership passed');
}finally{await browser?.close();server.kill();}
