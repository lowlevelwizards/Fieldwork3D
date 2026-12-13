/** Isolated development-only fixture; no production entry or debug hook. */
import {createBreachCampaignFlow,applyCampaignRosterToSession} from '../src/breach-campaign-flow.ts';
import * as game from '../src/breach-game.ts';
import * as domain from '../src/campaign-state.ts';
import * as starter from '../src/dispatch-campaign-starter.ts';
import * as replay from '../src/breach-replay.ts';
import {restoreReplayArchive} from '../src/breach-replay-archive.ts';
import {listSavedReplays,loadSavedReplay} from '../src/breach-replay-library.ts';
import {createBreachReplayLibraryController} from '../src/ui/breach-replay-library-controller.ts';
import {renderMissionDebrief} from '../src/ui/breach-mission-debrief.ts';
import '../src/campaign-style.css';
async function mount(){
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
    let archiveWrite=null;
    const noop=()=>{};
    const replayUi={};
    for(const id of ['replayLibraryBackdrop','replayLibraryDialog','openReplayLibrary','replaySaveArchive','favoriteMissionsList','replayExportJson']){
     const el=document.importNode(markup.querySelector('#'+id),true);document.body.append(el);
    }
    for(const id of ['replayLibraryDialog','replayLibraryStatus','replayLibraryList','replayLibraryBackdrop','replayImportButton','replayImportInput','openReplayLibrary','closeReplayLibrary','saveReplayDebrief','replaySaveArchive','favoriteMission','favoriteMissionsList','replayExportJson']){
     replayUi[id]=document.getElementById(id);if(!replayUi[id])throw Error('Missing replay UI '+id);
    }
    let replaying=false;
    const replayMessages=[];
    const library=createBreachReplayLibraryController({ui:replayUi,showUiHelp:message=>replayMessages.push(message),closeMissionSettings:noop,isReplaying:()=>replaying,
     getRecorder:()=>recorder,setRecorder:v=>recorder=v,getBookmarks:()=>[],applyLoadedBookmarks:noop,
     enterReplay:()=>{replaying=true;},exitReplay:()=>{replaying=false;},refreshHud:noop,getFavoriteDraft:()=>null,playFavorite:noop,canPlayFavorite:()=>false,hideCampaignScreen:noop,returnToCampaignMenu:noop});
    const pt=(x,y)=>({x,y});
    const site={seed:8101,name:'UI3 uncontested closure fixture',layout:'corridor',rooms:[{id:'r',x:80,y:100,w:460,h:250,kind:'room',purpose:'floor',tone:1}],roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[],spawn:[pt(300,200),pt(300,235),pt(300,270),pt(300,305)],entrance:pt(290,200),objective:pt(410,200),extract:pt(530,200),bounds:{minX:0,minY:0,maxX:640,maxY:740}};
    let flow;
    const refresh=()=>{
     if(state&&flow)flow.syncExtractionPrompt();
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
     getSession:()=>state,getSelected:()=> 'rook',isReplaying:()=>replaying,
     siteSize:document.createElement('button'),siteSettings:document.querySelector('#settings'),briefingRoster:document.querySelector('#roster'),handoverAnchor:document.querySelector('#anchor'),
     refreshHud:refresh,captureTerminalHandover:s=>{terminalCaptures++;recorder.capture(s,true);},
     randomSeed:()=>8101,resetContract:reset,launchQuickPlay:noop,launchTraining:noop,openReplayLibrary:noop,openMenuStudio:noop,openStudio:noop,openArsenal:noop,showBriefing:noop,
     archiveCampaignReplay:id=>{archives++;archiveIds.push(id);archiveWrite=library.saveCurrentReplay(id);}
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
      const a=game.team(state)[0];if(!game.planMove(state,a.id,pt(410,200)))throw Error('Objective movement refused');
      game.toggling(state);
      for(let i=0;i<600&&state.phase==='running'&&state.mission!=='extract';i++){game.stepSession(state,1/60);recorder.capture(state);}
      if(state.phase==='running')game.toggling(state);
      refresh();return snapshot();
     },
     runExtractionArrival(atExit=true){
      const a=game.team(state).find(x=>x.id==='rook');
      if(!a||state.phase!=='planning')throw Error('Expected mobile rook in planning');
      const destination=atExit?pt(520,200):pt(410,200);
      if(!game.planMove(state,a.id,destination))throw Error('Fixture movement refused');
      game.toggling(state);
      for(let i=0;i<1200&&state.phase==='running';i++){
       game.stepSession(state,1/60);recorder.capture(state);refresh();
       if(Math.hypot(a.p.x-destination.x,a.p.y-destination.y)<9)break;
      }
      if(state.phase==='running')game.toggling(state);
      refresh();return {position:a.p,phase:state.phase,pending:[...state.pendingExtractionIds??[]],active:game.team(state).map(a=>a.id)};
     },
     commitExtractionTick(){
      game.toggling(state);game.stepSession(state,1/60);recorder.capture(state);
      if(state.phase==='running')game.toggling(state);
      refresh();return {active:game.team(state).map(a=>a.id),extracted:(state.extractedOperators??[]).map(a=>a.id),history:campaign.history.length,phase:state.phase};
     },
     async saveManualBeforeHandover(){
      await library.saveCurrentReplay();
      const rows=await listSavedReplays();
      const manual=rows.find(r=>r.id.startsWith('replay-'));
      if(!manual||!library.isRecorderSaved(recorder))throw Error('Manual preterminal snapshot not saved: '+replayMessages.join(' | '));
      const film=restoreReplayArchive(await loadSavedReplay(manual.id));
      return {id:manual.id,phase:film.frames.at(-1)?.phase,frames:film.frames.length};
     },
     async verifyArchive(){
      if(!archiveWrite)throw Error('Archive callback never called');
      await archiveWrite;
      const restored=restoreReplayArchive(await loadSavedReplay(archiveIds[0]));
      const last=restored.frames.at(-1);
      return {id:archiveIds[0],frames:restored.frames.length,phase:last?.phase,mission:last?.mission,time:last?.t,duration:restored.duration,events:restored.events.length,complete:restored.completeness.complete};
     },
     async verifyControllerReplay(){
      const original=recorder;
      const before=snapshot();
      await library.playSavedReplay(archiveIds[0]);
      const opened=replaying&&recorder!==original&&recorder.frames.at(-1)?.phase==='won';
      replaying=false;library.afterReplayExit();library.hide(false);
      const after=snapshot();
      return {opened,originalRestored:recorder===original,historyUnchanged:before.history===after.history,secondsUnchanged:before.seconds===after.seconds,messages:[...replayMessages]};
     },
     repeatSettlement(){flow.recordCompletedOperation();flow.recordCompletedOperation();return snapshot();},
     returnHome(){debriefRoot.hidden=true;return flow.returnAfterMission();},
     reloadSavedCareer(){const persisted=domain.readCampaign(localStorage.getItem(key));if(!persisted)throw Error('Persisted campaign cannot be read');campaign=persisted;flow.showHome();return snapshot();}
    };
    debriefRoot.querySelector('#next').addEventListener('click',()=>window.ui3Closure.returnHome());
    save();flow.showHome();

 document.documentElement.dataset.ui3ClosureReady='1';
}
mount().catch(error=>{document.documentElement.dataset.ui3ClosureError=String(error?.stack??error);console.error(error);});
