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
   // Serve an isolated fixture at same origin; load the actual production CSS
   // and modules, without mounting a second application or exposing live state.
   await page.route(origin+'/ui3-closure-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/src/breach-style.css"></head><body><section id="settings"></section><section id="roster"></section><div id="tacticalHud" class="tactical-hud"><div id="anchor"></div></div></body></html>'}));
   await page.goto(origin+'/ui3-closure-fixture');
   await page.evaluate(async()=>{
    const [{createBreachCampaignFlow,applyCampaignRosterToSession},game,domain,starter,replay,{renderMissionDebrief}]=await Promise.all([
     import('/src/breach-campaign-flow.ts'),import('/src/breach-game.ts'),import('/src/campaign-state.ts'),import('/src/dispatch-campaign-starter.ts'),import('/src/breach-replay.ts'),import('/src/ui/breach-mission-debrief.ts')
    ]);
    let campaign=starter.prepareDispatchOpening(starter.newDispatchPilotCampaign(8101));
    const fixtureContract=campaign.contracts.find(c=>c.kind==='clear'&&c.status==='available');
    if(!fixtureContract)throw Error('Seed has no clear opening contract');
    const markup=new DOMParser().parseFromString(await (await fetch('/index.html')).text(),'text/html');
    const debriefRoot=document.importNode(markup.querySelector('#debrief'),true);document.body.append(debriefRoot);
    const keys=['debriefIntelBlock','debriefIntelText','debriefTitle','debriefGrade','debriefSurvivors','debriefAccuracy','debriefObjective','debriefStats'];
    const ui=Object.fromEntries(keys.map(k=>[k,debriefRoot.querySelector('#'+k)]));
    let state=null,recorder=null,mode='home',intel='full-view',scale='small',saves=0,archives=0,terminalCaptures=0;
    const key='ui3-closure-fixture-save';
    const save=()=>{localStorage.setItem(key,JSON.stringify(campaign));saves++;return true;};
    const archiveIds=[];
    const noop=()=>{};
    const pt=(x,y)=>({x,y});
    const site={seed:8101,name:'UI3 uncontested closure fixture',layout:'corridor',rooms:[{id:'r',x:80,y:100,w:460,h:250,kind:'room',purpose:'floor',tone:1}],roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[],spawn:[pt(300,200),pt(300,235),pt(300,270),pt(300,305)],entrance:pt(290,200),objective:pt(330,200),extract:pt(530,200),bounds:{minX:0,minY:0,maxX:640,maxY:740}};
    let flow;
    const refresh=()=>{
     const button=document.querySelector('#campaignHandoverButton');
     if(button)button.hidden=!(mode==='mission'&&state?.manualCloseout&&state.started&&state.mission==='extract'&&['planning','running'].includes(state.phase)&&!state.withdrawalRequested);
     if(state&&['won','lost'].includes(state.phase)){
      flow.recordCompletedOperation();
      debriefRoot.hidden=false;
      renderMissionDebrief({ui,state,brief:{name:fixtureContract.title??'Controlled clear objective'},recorder,campaign,campaignMode:mode,operationsLogged:campaign.history.length});
     }
    };
    const reset=job=>{
     // Scope: a real clear objective in an explicitly empty site. The selected
     // career contract still goes through the genuine accept/deploy adapter.
     if(job.kind!=='clear')throw Error('Fixture requires actual clear contract');
     state=game.newSession(0,8101,'full-view','small',job.kind,site,{enableCivilians:false});
     state.manualCloseout=true;
     applyCampaignRosterToSession(state,campaign);
     recorder=new replay.MissionRecorder();recorder.capture(state,true);
     refresh();
    };
    flow=createBreachCampaignFlow({
     getCampaign:()=>campaign,setCampaign:v=>campaign=v,saveCampaign:save,
     getCampaignSlot:()=> 'dispatch',getCampaignInSlot:slot=>slot==='dispatch'?campaign:null,switchCampaignSlot:()=>true,replaceCampaignSlot:()=>false,
     getMode:()=>mode,setMode:v=>mode=v,getIntel:()=>intel,setIntel:v=>intel=v,getScale:()=>scale,setScale:v=>scale=v,
     getSession:()=>state,getSelected:()=> 'rook',isReplaying:()=>false,
     siteSize:document.createElement('button'),siteSettings:document.querySelector('#settings'),briefingRoster:document.querySelector('#roster'),handoverAnchor:document.querySelector('#anchor'),
     refreshHud:refresh,captureTerminalHandover:s=>{terminalCaptures++;recorder.capture(s,true);},
     randomSeed:()=>8101,resetContract:reset,launchQuickPlay:noop,launchTraining:noop,openReplayLibrary:noop,openMenuStudio:noop,openStudio:noop,openArsenal:noop,showBriefing:noop,
     archiveCampaignReplay:id=>{archives++;archiveIds.push(id);}
    });
    const snapshot=()=>({
     fixtureContract:fixtureContract.id,active:campaign.activeContractId,day:campaign.day,history:campaign.history.length,report:campaign.history.at(-1)??null,
     saved:domain.readCampaign(localStorage.getItem(key))?.history.length??null,
     saves,archives,archiveIds:[...archiveIds],terminalCaptures,mode,
     phase:state?.phase??null,mission:state?.mission??null,seconds:state?.seconds??0,
     events:state?.battleEvents.map(e=>e.text)??[],frames:recorder?.frames.length??0,
     stats:state?game.debrief(state).operationOutcome:null,
     available:campaign.contracts.filter(c=>c.status==='available'&&c.deadline>=campaign.day).length
    });
    window.ui3Closure={snapshot,
     // Authored plans and fixed simulation steps are deliberately driven by
     // fixture methods. Handover and continuation use actual rendered UI.
     runObjective(){
      const a=game.team(state)[0];if(!game.planMove(state,a.id,pt(330,200)))throw Error('Objective movement refused');
      game.toggling(state);
      for(let i=0;i<600&&state.phase==='running'&&state.mission!=='extract';i++){game.stepSession(state,1/60);recorder.capture(state);}
      if(state.phase==='running')game.toggling(state);
      refresh();return snapshot();
     },
     repeatSettlement(){flow.recordCompletedOperation();flow.recordCompletedOperation();return snapshot();},
     returnHome(){debriefRoot.hidden=true;return flow.returnAfterMission();},
     reloadSavedCareer(){const persisted=domain.readCampaign(localStorage.getItem(key));if(!persisted)throw Error('Persisted campaign cannot be read');campaign=persisted;flow.showHome();return snapshot();}
    };
    debriefRoot.querySelector('#next').addEventListener('click',()=>window.ui3Closure.returnHome());
    save();flow.showHome();
   });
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
   await page.screenshot({path:root+'/'+name+'-returned-hq.png'});
   const restored=await page.evaluate(()=>window.ui3Closure.reloadSavedCareer());result.restored=restored;
   check(restored.history===1&&restored.report?.id===terminal.report.id&&restored.active==null,'Persisted career lost settlement on reload');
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
