/** Batch A browser evidence. Real input only; no state injection, forced clicks,
 * or production hooks. Failed tasks remain in the evidence rather than passing
 * by substituting direct handler calls. */
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root='reports/ut8-presentation',port=4288,origin='http://127.0.0.1:'+port;
const views=[{name:'desktop',viewport:{width:1440,height:900}},{name:'portrait',viewport:{width:390,height:844},hasTouch:true,isMobile:true},{name:'landscape',viewport:{width:844,height:390},hasTouch:true,isMobile:true}];
await mkdir(root,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore',env:{...process.env,CI:'true'}});
const report={schema:2,commit:process.env.GITHUB_SHA??null,browser:'Chromium / SwiftShader',seed:23,fixture:'fixedSite legacy + production Quick Play seed 23',viewports:[],limitations:['Emulated viewport, not physical device.','Browser action durations include automation overhead; trusted release/click/key to next rAF samples are scheduling proxies, not physical display or simulation acceptance latency.','Only observed task contexts; no claim of exhaustive interaction coverage. rAF intervals are browser scheduling on CI, not GPU FPS; lighting URLs request modes, screenshots do not by themselves certify illumination state.']};
const check=(value,message)=>{if(!value)throw Error(message);};
const snapshot=page=>page.evaluate(()=>{
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]');};
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
 const control=e=>{const b=rect(e),x=b.x+b.w/2,y=b.y+b.h/2,hit=document.elementFromPoint(x,y);return {id:e.id||null,action:e.dataset.action??null,label:e.getAttribute('aria-label')??e.textContent.trim(),bucket:e.parentElement?.className??null,disabled:!!e.disabled,pressed:e.getAttribute('aria-pressed'),...b,inViewport:b.x>=0&&b.y>=0&&b.x+b.w<=innerWidth+1&&b.y+b.h<=innerHeight+1,centerHit:!!hit&&e.contains(hit)};};
 const palette=document.querySelector('#contextTools');
 const hud=document.querySelector('#tacticalHud');
 const actions=[...document.querySelectorAll('#contextTools button')].filter(visible).map(control);
 return {viewport:{w:innerWidth,h:innerHeight},scrollWidth:document.documentElement.scrollWidth,phase:document.querySelector('#phase')?.textContent?.trim(),seed:document.querySelector('#siteIdentity')?.dataset.siteSeed??null,planNodes:Number(document.querySelector('#breachCanvas')?.dataset.planNodes??0),layout:palette?.dataset.layout??null,siteLabel:document.querySelector('#siteIdentity')?.textContent?.trim()??null,target:document.querySelector('#cancelTarget')?.hidden?null:document.querySelector('#cancelTarget')?.textContent,selected:[...document.querySelectorAll('.unit[aria-pressed=true]')].map(e=>e.id),hud:hud&&visible(hud)?rect(hud):null,palette:palette&&visible(palette)?rect(palette):null,actions,controls:[...document.querySelectorAll('#tacticalHud button,#siteSettingsToggle,#cameraFitQuick,#cancelTarget')].filter(visible).map(control),inputCounts:{...window.__ut8InputCounts}};
});
async function runView(browser,view){
 const {name,...options}=view,ctx=await browser.newContext({...options,deviceScaleFactor:1});
 const page=await ctx.newPage(),row={name,options,tasks:[],errors:[],consoleErrors:[]};
 report.viewports.push(row);
 // CI uses software-rendered Chromium: allow the same bounded startup
 // budget as the existing canvas readiness check. Interaction assertions
 // retain their original 10-second deadline; no failed task is suppressed.
 page.setDefaultTimeout(10000);
 page.setDefaultNavigationTimeout(60000);
 page.on('pageerror',e=>row.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')row.consoleErrors.push(m.text().slice(0,300));});
 await page.addInitScript(()=>{
  window.__ut8InputCounts={pointerdown:0,click:0,keydown:0};
  window.__ui4InputTrace=[];
  for(const k of Object.keys(window.__ut8InputCounts))document.addEventListener(k,()=>window.__ut8InputCounts[k]++,true);
  const read=()=>({phase:document.querySelector('#phase')?.textContent?.trim()??null,
    planNodes:document.querySelector('#breachCanvas')?.dataset.planNodes??null,
    selection:[...document.querySelectorAll('.unit[aria-pressed=true]')].map(e=>e.id),
    targeting:document.querySelector('#cancelTarget')?.hidden===false});
  let serial=0;
  for(const type of ['pointerup','click','keydown'])document.addEventListener(type,event=>{
    if(!event.isTrusted||document.visibilityState!=='visible')return;
    const target=event.target instanceof Element?event.target.closest('button,[data-action],canvas'):null;
    const start=performance.now(),before=read();
    const sample={id:++serial,type,target:target?.id||target?.getAttribute('data-action')||null,
      dispatchAt:start,eventTimestamp:event.timeStamp,before};
    window.__ui4InputTrace.push(sample);
    if(window.__ui4InputTrace.length>256)window.__ui4InputTrace.shift();
    requestAnimationFrame(()=>{sample.nextRafMs=performance.now()-start;sample.nextRafState=read();});
  },true);
 });
 const trace=()=>page.evaluate(()=>window.__ui4InputTrace.slice());
 const click=async selector=>{const l=page.locator(selector);if(options.hasTouch)await l.tap();else await l.click();};
 const tapPoint=async p=>{if(options.hasTouch)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);};
 const task=async (id,fn)=>{
  const before=await snapshot(page),traceBefore=(await trace()).at(-1)?.id??0,start=performance.now();
  let error=null;
  try{await fn();}catch(e){error=String(e.message??e);}
  await page.waitForTimeout(250);
  const after=await snapshot(page);
  const inputs=Object.fromEntries(Object.keys(after.inputCounts).map(k=>[k,after.inputCounts[k]-(before.inputCounts[k]??0)]));
  const inputTrace=(await trace()).filter(e=>e.id>traceBefore);
  row.tasks.push({id,ok:!error,error,inputTrace,classification:id==='door-context'&&error?.startsWith('Door action unavailable after legacy fixture approach:')?'unresolved-fixture-target':'task',elapsedMs:performance.now()-start,inputs,before,after});
  await page.screenshot({path:root+'/'+name+'-'+id+'.png',timeout:20000}).catch(e=>row.errors.push('screenshot '+id+': '+e.message));
  return !error;
 };
 // Measure browser scheduling, not simulator throughput or GPU presentation.
 const frames=async(maxMs=2200)=>page.evaluate(maxMs=>new Promise(resolve=>{
  const intervals=[];let previous=null,start=null;
  const done=()=>{const sorted=[...intervals].sort((a,b)=>a-b),q=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??null;resolve({samples:sorted.length,medianMs:q(.5),p95Ms:q(.95),maxMs:sorted.at(-1)??null,over33ms:sorted.filter(x=>x>33.34).length,over50ms:sorted.filter(x=>x>50).length});};
  const next=t=>{start??=t;if(previous!==null)intervals.push(t-previous);previous=t;if(intervals.length>=120||t-start>=maxMs)return done();requestAnimationFrame(next);};
  requestAnimationFrame(next);
 }),maxMs);
 const fit=async()=>{await click('#siteSettingsToggle');await click('[data-site-tab="preferences"]');await click('#cameraFit');};
 const choose2d=async()=>{await click('#siteSettingsToggle');await click('[data-site-tab="preferences"]');await click('#view2d');await page.waitForFunction(()=>document.querySelector('#view2d')?.getAttribute('aria-pressed')==='true');};
 const point=async(x,y)=>page.evaluate(async({x,y})=>{
  const {fitBreach2DView}=await import('/src/breach-2d-world-renderer.ts');
  const {ox,oy,viewScale}=fitBreach2DView({cssW:innerWidth,cssH:innerHeight,zoom:1,panX:0,panY:0});
  return {x:ox+x*viewScale,y:oy+y*viewScale};
 },{x,y});
 try{
  await page.goto(origin+'/?fixedSite=1&seed=23',{waitUntil:'domcontentloaded'});
  await page.locator('#breach3dCanvas').waitFor({state:'visible',timeout:60000});
  if(await page.locator('#briefingClose').isVisible())await click('#briefingClose');
  await task('initial',async()=>{check(await page.locator('#play').isVisible(),'GO missing');check(await page.locator('#rook').isVisible(),'Rook missing');});
  await task('select-moss',async()=>{await click('#moss');check(await page.locator('#moss').getAttribute('aria-pressed')==='true','Moss not selected');});
  await task('select-rook',async()=>{await click('#rook');check(await page.locator('#rook').getAttribute('aria-pressed')==='true','Rook not selected');});
  await task('camera-floorplan',choose2d);
  await task('context-current',async()=>{await click('#rook');check(await page.locator('#contextTools button[data-action="ctxWatch"]').isVisible(),'Watch action unavailable');});
  await task('watch-target',async()=>{await click('#contextTools button[data-action="ctxWatch"]');check(await page.locator('#cancelTarget').isVisible(),'Targeting cancel absent');});
  await task('cancel-target',async()=>{await click('#cancelTarget');check(await page.locator('#cancelTarget').isHidden(),'Targeting did not cancel');});
  // The known fixed-site coordinates are inherited from capture-breach.
  // Only the validated portrait transform is used for world input here.
  if(name==='portrait'){
   await task('watch-author',async()=>{await click('#rook');await fit();await click('#contextTools button[data-action="ctxWatch"]');await tapPoint(await point(346,568));check(!await page.locator('#back').isDisabled(),'Watch not authored');});
   await task('back-delete',async()=>{const before=(await snapshot(page)).planNodes;await click('#back');check((await snapshot(page)).planNodes<before,'No plan node removed');row.backRedoDisabled=await page.locator('#redo').isDisabled();});
   await task('history-undo',async()=>{const before=(await snapshot(page)).planNodes;await click('#undo');check((await snapshot(page)).planNodes>before,'Touch undo of REMOVE did not restore order');});
   await task('history-redo',async()=>{const before=(await snapshot(page)).planNodes;await click('#redo');check((await snapshot(page)).planNodes<before,'Redo of BACK did not reapply removal');});
   await task('history-keyboard-parity',async()=>{const before=(await snapshot(page)).planNodes;await page.keyboard.press('Control+z');check((await snapshot(page)).planNodes>before,'Keyboard undo did not restore order');await page.keyboard.press('Control+Shift+z');check((await snapshot(page)).planNodes===before,'Keyboard redo did not reapply edit');});
   await task('history-back-cancel',async()=>{await click('#undo');const before=(await snapshot(page)).planNodes;await click('#contextTools button[data-action="ctxWatch"]');check(await page.locator('#back').getAttribute('aria-label')==='Cancel target selection','BACK did not advertise cancellation');await click('#back');check(await page.locator('#cancelTarget').isHidden(),'BACK did not cancel targeting');check((await snapshot(page)).planNodes===before,'Cancelling deleted an existing order');await click('#back');check((await snapshot(page)).planNodes<before,'Subsequent REMOVE did not remove order');});
   await task('door-context',async()=>{await click('#rook');await fit();
    // FRONT is the legacy public fixture span (282,532)-(324,532).
    // First author an approach outside the threshold, then use the actual
    // reachable-door affordance or tap the frame. Never inject door focus.
    const fixture=await page.evaluate(async()=>{
     const {initialDoors,doorCenter}=await import('/src/breach-core.ts');
     const {doorReachable,handlePoint}=await import('/src/breach-door.ts');
     const door=initialDoors(null).find(d=>d.id==='FRONT');
     if(!door)throw Error('Fixed-site FRONT missing');
     const center=doorCenter(door),handle=handlePoint(door);
     const p={x:center.x,y:center.y+36};
     return {doorId:door.id,center,handle,approach:p,reachable:doorReachable(p,door)};
    });
    check(fixture.reachable,'Fixture approach does not satisfy actual reach rule');
    const approach=await point(fixture.approach.x,fixture.approach.y),frame=await point(fixture.center.x,fixture.center.y);
    const before=(await snapshot(page)).planNodes;
    await tapPoint(approach);
    const after=await snapshot(page);
    check(after.planNodes===before+1,'Door approach must author one waypoint');
    const shortcut=page.locator('#contextTools button[data-action="ctxDoor"]');
    const open=page.locator('#contextTools button[data-action="ctxOpen"]');
    if(await shortcut.isVisible())await click('#contextTools button[data-action="ctxDoor"]');
    else if(!await open.isVisible())await tapPoint(frame);
    const selected=await snapshot(page);
    row.doorWitness={fixture,approach,frame,before,after:after.planNodes,selected:selected.actions.map(a=>a.action),scope:await page.locator('#contextTools').getAttribute('data-scope-key')};
    check(await open.isVisible(),'Door action unavailable after legacy fixture approach: '+JSON.stringify(row.doorWitness));
    check(row.doorWitness.scope?.includes(fixture.doorId)&&row.doorWitness.scope?.startsWith('door:'),'Wrong door scope: '+row.doorWitness.scope);
    const count=(await snapshot(page)).planNodes;
    await click('#contextTools button[data-action="ctxOpen"]');
    check((await snapshot(page)).planNodes===count+1,'OPEN must queue exactly one order');});
  }else row.limit='World-point journey only attempted on inherited portrait projection; other viewports cover actual HUD and target-mode controls.';
  await task('settings',async()=>{await click('#siteSettingsToggle');check(await page.locator('#siteSettings').isVisible(),'Settings did not open');check(await page.locator('#contextTools').isHidden(),'Context overlaps settings');});
  await task('return-map',async()=>{await click('#closeSiteSettings');check(await page.locator('#siteSettings').isHidden(),'Settings did not close');});
  await task('floating-layout',async()=>{await click('#siteSettingsToggle');await click('[data-site-tab="preferences"]');await click('[data-context-layout="floating"]');if(await page.locator('#siteSettings').isVisible())await click('#closeSiteSettings');await click('#rook');await page.waitForFunction(()=>document.querySelector('#contextTools')?.dataset.layout==='floating');});
  await task('floating-target',async()=>{await click('#contextTools button[data-action="ctxWatch"]');check(await page.locator('#cancelTarget').isVisible(),'Floating watch did not arm');await click('#cancelTarget');});
  await task('restore-dock',async()=>{await click('#siteSettingsToggle');await click('[data-site-tab="preferences"]');await click('[data-context-layout="dock"]');if(await page.locator('#siteSettings').isVisible())await click('#closeSiteSettings');await page.waitForFunction(()=>document.querySelector('#contextTools')?.dataset.layout==='dock');});
  await page.goto(origin+'/?quick=1&seed=23',{waitUntil:'domcontentloaded'});
  await page.locator('#breach3dCanvas').waitFor({state:'visible',timeout:60000});
  if(await page.locator('#briefingClose').isVisible())await click('#briefingClose');
  await task('production-squad',async()=>{for(const id of ['rook','moss','ash','vale'])check(await page.locator('#'+id).isVisible(),'Production squad member missing: '+id);check((await snapshot(page)).seed==='23','Production seed identity missing or unexpected');});
  await task('production-select',async()=>{await click('#vale');check(await page.locator('#vale').getAttribute('aria-pressed')==='true','Vale not selected');});
  await task('production-context',async()=>{await click('#rook');check(await page.locator('#contextTools button[data-action="ctxWatch"]').isVisible(),'Production watch unavailable');});
  await task('one-tap-camera-fit',async()=>{
   const before=await snapshot(page),fit=before.controls.find(c=>c.id==='cameraFitQuick');
   check(fit&&fit.centerHit&&fit.inViewport&&fit.w>=44&&fit.h>=44,'Fit shortcut inaccessible or undersized');
   await click('#cameraFitQuick');
   const after=await snapshot(page);
   check(JSON.stringify(after.selected)===JSON.stringify(before.selected)&&after.planNodes===before.planNodes&&after.phase===before.phase,'Fit changed command or selection state');
   check(await page.locator('#siteSettings').isHidden(),'Fit opened settings');
  });
  if(name==='portrait')await task('narrow-phone-fit',async()=>{
   try{
    await page.setViewportSize({width:320,height:568});
    await page.waitForFunction(()=>innerWidth===320&&innerHeight===568);
    const before=await snapshot(page);
    const fit=before.controls.find(c=>c.id==='cameraFitQuick');
    check(fit&&fit.inViewport&&fit.centerHit&&fit.w>=44&&fit.h>=44,'Narrow phone camera fit unreachable');
    await click('#cameraFitQuick');
    const after=await snapshot(page);
    check(after.planNodes===before.planNodes&&JSON.stringify(after.selected)===JSON.stringify(before.selected),'Narrow fit changed live plan or operator');
    check(after.scrollWidth<=320+1,'Narrow phone document overflow');
   }finally{await page.setViewportSize(options.viewport);}
  });
  if(name==='portrait')await task('compact-portrait-dock',async()=>{
   // Wait for the existing palette entry animation before measuring hits.
   await page.waitForTimeout(250);
   const s=await snapshot(page);
   check(s.hud&&s.hud.h<=235,'Portrait common HUD exceeds 235px: '+JSON.stringify(s.hud));
   check(s.scrollWidth<=s.viewport.w+1,'Portrait horizontal overflow');
   const controls=s.controls.filter(x=>['rook','moss','ash','vale','back','undo','redo','play'].includes(x.id));
   check(controls.length===8&&controls.every(x=>x.inViewport&&x.h>=44&&x.w>=44&&(x.disabled||x.centerHit)),'Portrait controls not reachable: '+JSON.stringify(controls));
   const squad=controls.filter(x=>['rook','moss','ash','vale'].includes(x.id));
   check(squad.every(x=>Math.abs(x.y-squad[0].y)<1),'Squad wraps into another row');
  });
  if(name==='landscape')await task('compact-dock',async()=>{
   const s=await snapshot(page);
   check(s.hud&&s.hud.h<=160,'Compact landscape HUD exceeds 160px: '+JSON.stringify(s.hud));
   check(s.scrollWidth<=s.viewport.w+1,'Document horizontal overflow');
   const commands=s.actions.filter(x=>!x.disabled);
   check(commands.length>=5&&commands.every(x=>x.inViewport&&x.centerHit),'Common context actions not reachable: '+JSON.stringify(commands));
   const quick=s.controls.filter(x=>['ctxFire','ctxStance','ctxPace','ctxReload'].includes(x.action));
   check(quick.length===4&&quick.every(x=>x.inViewport&&x.centerHit&&x.h>=44),'State controls must remain reachable with 44px height: '+JSON.stringify(quick));
   check(s.controls.some(x=>x.id==='play'&&x.centerHit),'GO is occluded');
  });
  row.performance={planningIso:await frames(),planningIsoExtended:await frames(8000)};
  await task('production-go-pause',async()=>{await click('#play');await page.waitForFunction(()=>document.querySelector('#play')?.dataset.mode==='pause');row.performance.executingIso=await frames();await click('#play');check((await snapshot(page)).phase==='PAUSED','GO did not return to PAUSED');});
  await task('production-floorplan',choose2d);
  row.performance.planning2d=await frames();
  row.performance.paused2dExtended=await frames(8000);
  await task('production-restart',async()=>{await click('#siteSettingsToggle');await click('#restart');await click('.fw-confirm-dialog button[data-danger]');await page.waitForFunction(()=>document.querySelector('#phase')?.textContent==='PLANNING'&&document.querySelector('#clock')?.textContent==='00:00');check(await page.locator('#briefingPanel').isVisible(),'Restart did not return to briefing');});
  await task('production-briefing',async()=>{await click('#briefingClose');check(await page.locator('#briefingPanel').isHidden(),'Briefing did not close');});
  for(const lighting of ['night','blackout']){
   await page.goto(origin+'/?quick=1&seed=23&lighting='+lighting,{waitUntil:'domcontentloaded'});
   await page.locator('#breach3dCanvas').waitFor({state:'visible',timeout:60000});
   if(await page.locator('#briefingClose').isVisible())await click('#briefingClose');
   await task('lighting-'+lighting,async()=>{check(await page.locator('#rook').isVisible(),'Operator control absent');check(await page.locator('#play').isVisible(),'Execution control absent');await click('#rook');});
  }
 }catch(e){row.errors.push(String(e.message??e));await page.screenshot({path:root+'/'+name+'-error.png'}).catch(()=>{});}
 finally{await ctx.close();}
}
let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 check(ready,'Vite unavailable');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const view of views)await runView(browser,view);
}finally{
 await browser?.close();server.kill();
 await writeFile(root+'/browser.json',JSON.stringify(report,null,2));
 for(const v of report.viewports)console.log(JSON.stringify({viewport:v.name,errors:v.errors,consoleErrors:v.consoleErrors,backRedoDisabled:v.backRedoDisabled,doorWitness:v.doorWitness,performance:v.performance,tasks:v.tasks.map(t=>({id:t.id,ok:t.ok,error:t.error,classification:t.classification,inputs:t.inputs,actions:t.after.actions.length,disabled:t.after.actions.filter(a=>a.disabled).length,occluded:t.after.actions.filter(a=>!a.disabled&&!a.centerHit).length,phase:t.after.phase}))}));
}
if(report.viewports.length!==views.length||report.viewports.some(v=>v.errors.length||v.tasks.some(t=>!t.ok&&t.classification!=='unresolved-fixture-target')))process.exitCode=1;
