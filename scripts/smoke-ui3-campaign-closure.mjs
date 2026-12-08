/** Controlled, uncontested browser integration. Real campaign adapter, GO ticks,
 * confirm UI, recorder and settlement. Fixture host replaces world generation,
 * not mission completion. This is not a contested production-app playthrough. */
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4298,origin='http://127.0.0.1:'+port,root='reports/ut8-continuity/ui3-closure';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const check=(ok,message)=>{if(!ok)throw Error(message);};
const results=[];let browser;
await mkdir(root,{recursive:true});
try{
 let ready=false;
 for(let i=0;i<120;i++){try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 check(ready,'Vite unavailable');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [name,width,height] of [['desktop',1280,800],['portrait',390,844]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:name==='portrait',hasTouch:name==='portrait'});
  const page=await context.newPage(),errors=[],result={name,errors};results.push(result);
  page.on('pageerror',e=>errors.push(e.message));
  const tap=async locator=>name==='portrait'?locator.tap():locator.click();
  try{
   // Static entry allows Vite dependency discovery before interaction; wait
   // for readiness across development-server dependency reloads.
   await page.goto(origin+'/ui3-campaign-closure-smoke.html',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.dataset.ui3ClosureReady==='1'||!!document.documentElement.dataset.ui3ClosureError,null,{timeout:60000});
   const mountError=await page.locator('html').getAttribute('data-ui3-closure-error');
   check(!mountError,'Fixture mount failed: '+mountError);
   const snapshot=()=>page.evaluate(()=>window.ui3Closure.snapshot());
   const start=await snapshot();result.start=start;
   check(start.history===0&&start.available>0,'Fresh campaign fixture unavailable');
   await tap(page.locator('#campaign-tab-contracts'));
   await tap(page.locator('.campaign-contract').filter({has:page.locator('[data-campaign-detail="case:'+start.fixtureContract+'"]')}).locator('.campaign-contract-review'));
   await tap(page.getByRole('button',{name:'ACCEPT & DEPLOY',exact:true}));
   const accepted=await snapshot();result.accepted=accepted;
   check(accepted.active&&accepted.mode==='mission'&&accepted.history===0,'Real contract deployment failed');
   check(await page.locator('#campaignHandoverButton').isHidden(),'Handover available before physical objective');
   const secured=await page.evaluate(()=>window.ui3Closure.runObjective());result.secured=secured;
   check(secured.phase==='planning'&&secured.mission==='extract'&&secured.seconds>0,'Physical objective never secured: '+JSON.stringify(secured));
   const manual=await page.evaluate(()=>window.ui3Closure.saveManualBeforeHandover());result.manual=manual;
   check(manual.phase!=='won'&&manual.frames>1,'Manual preterminal snapshot must not be terminal');
   const handover=page.locator('#campaignHandoverButton');
   await tap(handover);
   const confirm=page.getByRole('alertdialog');
   await tap(confirm.getByRole('button',{name:'CANCEL',exact:true}));
   check((await snapshot()).history===0&&(await snapshot()).phase==='planning','Cancelled handover settled career');
   await tap(handover);
   await tap(confirm.getByRole('button',{name:'HAND OVER SCENE',exact:true}));
   await page.waitForFunction(()=>window.ui3Closure.snapshot().history===1);
   const terminal=await snapshot();result.terminal=terminal;
   check(terminal.phase==='won'&&terminal.mission==='done'&&terminal.stats.objectiveSecured,'Handover did not commit terminal objective');
   check(terminal.stats.extractedOperatorIds.length===0&&terminal.stats.leftBehindOperatorIds.length===0,'Invented extraction or abandonment');
   check(terminal.active==null&&terminal.saved===1&&terminal.day>start.day,'Career settlement not persisted');
   check(terminal.archives===1&&terminal.terminalCaptures===1&&terminal.frames>1,'Replay terminal capture/archive callback mismatch');
   check(terminal.report?.id==='operation-'+accepted.active,'Wrong career operation identity');
   const archive=await page.evaluate(()=>window.ui3Closure.verifyArchive());result.archive=archive;
   check(archive.id===terminal.report.replayId&&archive.phase==='won'&&archive.mission==='done'&&archive.frames===terminal.frames&&archive.complete,'Archived replay did not preserve terminal film: '+JSON.stringify(archive));
   check((await snapshot()).history===1,'Replay rehydration changed career history');
   const playback=await page.evaluate(()=>window.ui3Closure.verifyControllerReplay());result.playback=playback;
   check(playback.opened&&playback.originalRestored&&playback.historyUnchanged&&playback.secondsUnchanged,'Replay controller failed to restore original recording: '+JSON.stringify(playback));
   const repeated=await page.evaluate(()=>window.ui3Closure.repeatSettlement());result.repeated=repeated;
   check(repeated.history===1&&repeated.saves===terminal.saves&&repeated.archives===1,'Repeated settlement duplicated career result');
   check(await page.locator('#debrief').isVisible(),'Authoritative debrief did not render');
   check((await page.locator('#debriefObjective').textContent())==='OBJECTIVE SECURED','Debrief objective disagrees with settlement');
   check((await page.locator('#afterActionOutcome').textContent())==='MISSION COMPLETE','Debrief result disagrees with terminal state');
   await page.screenshot({path:root+'/'+name+'-debrief.png'});
   await tap(page.locator('#debrief #next'));
   await page.locator('#campaign-tab-overview').waitFor({state:'visible'});
   const home=await snapshot();result.home=home;
   check(home.mode==='home'&&home.history===1&&home.available>0,'Career did not return to available assignments');
   // The intended first return opens a native modal containing the career
   // consequences. Dismiss through the actual BACK control before continuing.
   const developments=page.getByRole('dialog',{name:'CAREER DEVELOPMENTS',exact:true});
   await developments.waitFor({state:'visible'});
   await page.screenshot({path:root+'/'+name+'-career-developments.png'});
   await tap(developments.getByRole('button',{name:'BACK',exact:true}));
   await developments.waitFor({state:'hidden'});
   check((await snapshot()).history===1,'Dismissing career developments changed settlement');
   await page.screenshot({path:root+'/'+name+'-returned-hq.png'});
   const restored=await page.evaluate(()=>window.ui3Closure.reloadSavedCareer());result.restored=restored;
   check(restored.history===1&&restored.report?.id===terminal.report.id&&restored.active==null,'Persisted career lost settlement on reload');
   check(await developments.isHidden(),'Career developments reopened during saved career rehydration');
   await tap(page.locator('#campaign-tab-contracts'));
   check(await page.locator('.campaign-contract-review').count()>0,'Next assignment not reviewable');
   await tap(page.locator('.campaign-contract-review').first());
   check(await page.locator('.campaign-preflight[role="dialog"]').isVisible(),'Next assignment briefing unavailable');
   check((await snapshot()).history===1,'Reviewing next assignment changed career history');
   check(!errors.length,'Browser errors: '+errors.join(' | '));
   result.ok=true;
  }catch(e){result.ok=false;result.error=String(e.message??e);await page.screenshot({path:root+'/'+name+'-FAILED.png'}).catch(()=>{});}
  finally{await context.close();}
  console.log('UI3_CAMPAIGN_CLOSURE '+JSON.stringify(result));
 }
}finally{await browser?.close();server.kill('SIGTERM');await writeFile(root+'/results.json',JSON.stringify(results,null,2));}
check(results.length===2&&results.every(r=>r.ok),'Controlled campaign adapter closure failed');
