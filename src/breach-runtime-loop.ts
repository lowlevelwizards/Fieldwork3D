/** Breach runtime: fixed-step scheduling and presentation synchronization.
 * The authoritative motor, damage, AI and visibility remain in breach-game.ts.
 */
import type {BreachBootConfig} from './breach-boot-config.ts';
import type {CampaignMode} from './breach-app-mode.ts';
import {stepSession,type Session,type TeamActor} from './breach-game.ts';
import type {Pt} from './breach-core.ts';
import {fixedStepBudget} from './breach-fixed-clock.ts';
import {runtimeCadence,PRESENTATION_IDLE_MS,PRESENTATION_GRACE_MS,PRESENTATION_SETTLE_MS} from './breach-runtime-activity.ts';
import {renderSnapshot,interpolatedPoseTime,type RenderActor} from './breach-frame-interpolation.ts';
import {FrameMeter} from './breach-perf.ts';
import type {PostReadyRuntimeFrame}
 from './rendering/breach-post-ready-attribution.ts';
import {shouldSubmitIdle3D} from './rendering/breach-idle-3d-cadence.ts';
import {briefing3DDecision} from './rendering/breach-briefing-idle-policy.ts';
import {PerformanceTimeline,emptyPerformanceSceneCosts,
 type PreviousFrameWork}
 from './breach-performance-timeline.ts';
import {BreachPerfTimelinePanel} from './ui/breach-perf-timeline-panel.ts';
import {drainSightDiagnostics,setSightDiagnosticsEnabled} from './breach-sight-cost-counters.ts';
import {drainCombatCostDiagnostics,setCombatCostDiagnosticsEnabled}
 from './breach-combat-cost-counters.ts';
import {PhysicalActionRings} from './ui/physical-action-rings.ts';
import {awarenessDebugLine} from './breach-awareness-debug.ts';
import type {TacticalScene3D,ViewMode} from './breach-3d.ts';
import type {MissionRecorder} from './breach-replay.ts';
import type {ReplayPresentation} from './breach-replay-motion.ts';
import type {ReplayPresentationOptions} from './breach-replay-presentation-options.ts';
import type {ReplayPlaybackController} from './breach-replay-playback-controller.ts';
import type {ReplayCameraController} from './breach-replay-camera-controller.ts';
import type {ReplayKnowledgeController} from './breach-replay-knowledge-controller.ts';
import type {ReplayBodycamController} from './breach-replay-bodycam-controller.ts';
import type {ReplayQuickVideo} from './breach-replay-video.ts';
import type {createBreachAudioController} from './breach-audio-controller.ts';


export type RuntimeFrameMode='suspended'|'live'|'replay'|'idle';
/** Pure dispatch policy. Never advances a simulation tick. */
export function runtimeFrameMode(input:{
 mode:CampaignMode;quickPlayBusy:boolean;replaying:boolean;phase:Session['phase'];
}):RuntimeFrameMode{
 if(input.quickPlayBusy||
    ((input.mode==='menu'||input.mode==='home')&&!input.replaying))
   return 'suspended';
 if(input.replaying)return 'replay';
 return input.phase==='running'?'live':'idle';
}
export type BreachRuntimeLoopHooks={
  boot:BreachBootConfig;
 getSession:()=>Session;
 getRecorder:()=>MissionRecorder;
 getMode:()=>CampaignMode;
 isReplaying:()=>boolean;
 isQuickPlayBusy:()=>boolean;
 getSelected:()=>string;
 getSelectedActor:()=>TeamActor|undefined;
 getDoorFocusId:()=>string|null;
 getStage:()=>TacticalScene3D|null;
 getViewMode:()=>ViewMode;
 isMissionTerminal:(session:Session)=>boolean;
 isStudioVisible:()=>boolean;
 isBriefingVisible?:()=>boolean;
 hasPresentationMotion?:()=>boolean;
 getReplayPresentation:()=>ReplayPresentation|null;
 getReplayDisplay?:()=>ReplayPresentationOptions;
 setReplayPresentation:(value:ReplayPresentation|null)=>void;
 invalidateFog:()=>void;
 advanceReplayCamera:(dt:number)=>void;
 /** R7.1: post-step Session notification, never a HUD draw. */
 observeSessionLifecycle?:()=>void;
 updateHud:()=>void;
 updateReplayHud:()=>void;
 updateContext:()=>void;
 advanceContextPalette:(dt:number)=>void;
 renderFrame:(dt:number)=>void;
 onSceneFailure?:(error:unknown)=>void;
 drawTacticalFrameFeedback:(studioOccludesTactical:boolean)=>void;
 /** Optional post-round one-frame capture; no live-game GPU work. */
 captureHighlightFrame?:(scene:HTMLCanvasElement|null,
   overlay:HTMLCanvasElement,time:number,perspective:string)=>void;
 isPhotoModeActive?:()=>boolean;photoNeedsFrame?:()=>boolean;
 photoFrame?:(scene:HTMLCanvasElement|null,overlay:HTMLCanvasElement)=>void;
 worldToScreen:(point:Pt,offset:number)=>Pt;
 canvas:HTMLCanvasElement;
 playback:ReplayPlaybackController;
 camera:ReplayCameraController;
 knowledge:ReplayKnowledgeController;
 bodycam:ReplayBodycamController;
 video:ReplayQuickVideo;
 audio:ReturnType<typeof createBreachAudioController>;
 /** Read-only notification for the in-match PERF HUD control. */
 onProfilerChange?:(visible:boolean,recording:boolean)=>void;
 /** E6.12 coldBench only: real callback slices, no additional RAF draws. */
 recordColdRuntimeFrame?:(frame:PostReadyRuntimeFrame)=>void;
};
export function createBreachRuntimeLoop(config:BreachRuntimeLoopHooks){
 let last=performance.now(),accum=0,hudAt=0,running=false,frameQueued=false;
 let frameId:number|null=null,frameTimer:ReturnType<typeof setTimeout>|null=null;
 let sleeping=false,inTick=false,lastActivityAt=last;
 let lastAudioState:Session|null=null,lastAudioSeconds=-Infinity,lastAudioShot=-1,lastAudioEvent=-1;
 let ringsLive=false;
 const legacyCadence=()=>config.boot.idle3dExperiment||config.boot.idle3dDisabled||config.boot.coldBenchEnabled||!!perfOverlay;
 let previousRenderActors:Record<string,RenderActor>|null=null;
 let previousRenderDoors:Record<string,number>|null=null;
 let profiledStage:TacticalScene3D|null=null;

const awarenessParam=config.boot.awareness;
const awarenessPanel=awarenessParam!==null?
  document.createElement('output'):null;
if(awarenessPanel){
 awarenessPanel.id='awarenessDiagnostics';
 Object.assign(awarenessPanel.style,{
  position:'fixed',right:'8px',top:'70px',zIndex:'75',
  maxWidth:'260px',whiteSpace:'pre-wrap',pointerEvents:'none',
  padding:'9px',font:'11px/1.35 monospace',
  color:'#dce3c9',background:'rgba(5,10,10,.88)'
 });
 document.body.append(awarenessPanel);
}

// The 60s RAF bucket history is always collected at negligible cost during
// tactical gameplay; expensive attribution and DOM updates remain opt-in.
// ?perf=1 still opens the legacy detailed overlay immediately.
let perfPanel:BreachPerfTimelinePanel|null=config.boot.perfOverlay?
  new BreachPerfTimelinePanel(()=>{setProfilerOpen(false);}):null;
let perfOverlay=perfPanel?.root??null;
if(perfOverlay)document.body.append(perfOverlay);
setSightDiagnosticsEnabled(!!perfOverlay);
setCombatCostDiagnosticsEnabled(!!perfOverlay);
let frameMeter:FrameMeter|null=perfOverlay?new FrameMeter():null;
const perfTimeline=new PerformanceTimeline();
let perfTimelineSession:Session|null=null;
let previousCoarseJs:number|undefined;
let previousCoarseMode:RuntimeFrameMode|undefined;
// Low-cost, always-on parent CPU slices (no actor/scene instrumentation).
let previousCoarseWork:PreviousFrameWork|undefined;
let previousCoarseSim:number|undefined;
function performanceMatchContext(state:Session,mode:RuntimeFrameMode):string{
 const seed=state.site?.seed??'unknown';
 return 'FIELDWORK MATCH · seed '+seed+' · phase '+state.phase+
  ' · capture '+mode+' · detailed profiling '+(perfOverlay?'ON':'OFF');
}
function setProfilerOpen(open:boolean):boolean{
 if(open&&!perfPanel){
  perfPanel=new BreachPerfTimelinePanel(()=>{setProfilerOpen(false);});
  perfOverlay=perfPanel.root;
  document.body.append(perfOverlay);
  frameMeter=new FrameMeter();
  setSightDiagnosticsEnabled(true);
  setCombatCostDiagnosticsEnabled(true);
  // Activate full scene phase attribution immediately, even in a normal URL.
  config.getStage()?.setPerformanceProfilingEnabled?.(true);
  previousPerfJs=previousCoarseJs;
  previousPerfMode=previousCoarseMode;
  previousPerfWork=previousCoarseWork;
  previousPerfSim=previousCoarseSim;
 }
 if(!perfPanel||!perfOverlay)return false;
 perfOverlay.hidden=!open;
 if(open){
  perfPanel.update('Detailed CPU diagnostics armed. Earlier history includes RAF/JS only.',
   perfTimeline,'planning',config.getViewMode(),
   performanceMatchContext(config.getSession(),config.getSession().phase==='running'?'live':'idle'));
 }
 config.onProfilerChange?.(open,true);
 wake();return open;
}
function toggleProfiler():boolean{return setProfilerOpen(!!perfOverlay?.hidden||!perfOverlay);}
function isProfilerVisible():boolean{return !!perfOverlay&&!perfOverlay.hidden;}
function isProfilerRecording():boolean{return !!perfOverlay;}
// R1: On coarse-pointer devices, a genuinely untouched planning/terminal
// scene may submit 3D at 30Hz. Every command, camera gesture and mode change
// immediately restores full-rate 3D. RAF, UI, audio and 60Hz gameplay never
// change cadence. Desktop stays full rate unless explicitly opted in.
const idle3dAuto=!config.boot.idle3dExperiment&&
 !config.boot.idle3dDisabled&&typeof window!=='undefined'&&
 typeof window.matchMedia==='function'&&
 window.matchMedia('(pointer:coarse)').matches;
const idle3dExperiment=config.boot.idle3dExperiment||idle3dAuto;
let last3dInputAt=idle3dAuto?performance.now():-Infinity;
let last3dUpdateAt=-Infinity;
let last3dSession:Session|null=null,last3dMode:RuntimeFrameMode|null=null;
let idle3dSkipped=0;
let briefing3dWasHeld=false;
// Install presentation-only idle wake listeners only while this runtime is
// running. Otherwise a stopped/remounted game retains a closure over its
// entire session and scene graph through window event subscriptions.
const idleInputEvents=['pointerdown','pointermove','touchstart',
 'touchmove','wheel','keydown'] as const;
const wakeInputEvents=['click','input','change','focusin','resize','pointerup','pointercancel','touchend','touchcancel','pageshow'] as const;
const inputCapture=!config.boot.idle3dExperiment&&!config.boot.idle3dDisabled;
const activeInputEvents=inputCapture?[...idleInputEvents,...wakeInputEvents]:idleInputEvents;
let idleInputAttached=false;
const markIdleInput=()=>{last3dInputAt=performance.now();wake();};
const onVisibility=()=>{if(document.hidden){sleep();}else wake();};
function attachIdleInputs():void{
 if(idleInputAttached||typeof window==='undefined')return;
 for(const event of activeInputEvents)
  window.addEventListener(event,markIdleInput,{passive:true,capture:inputCapture});
 document.addEventListener?.('visibilitychange',onVisibility);
 idleInputAttached=true;
}
function detachIdleInputs():void{
 if(!idleInputAttached)return;
 // On real Window this is always present. Keep non-browser test ports that
 // only supply addEventListener idempotent rather than double-subscribing.
 if(typeof window.removeEventListener!=='function')return;
 for(const event of activeInputEvents)
  window.removeEventListener(event,markIdleInput,inputCapture);
 document.removeEventListener?.('visibilitychange',onVisibility);
 idleInputAttached=false;
}
// The RAF interval includes the *previous* callback, not the JS that
// runs after the current RAF fires. Include all preceding diagnostic work.
let previousPerfJs:number|undefined;
let previousPerfSim:number|undefined;
let previousPerfMode:RuntimeFrameMode|undefined;
let previousPerfWork:PreviousFrameWork|undefined;
let previousHotSim:string|undefined;
type SightTotal={queries:number;hits:number;misses:number;
 bypasses:number;invalidations:number};
let lastSightTotals:SightTotal|null=null;
let lastFogPaints=0,lastShadowRefreshes=0;
// Window totals prevent single-frame HUD samples from missing rare fog paints.
const intervalE6={frames:0,poseCount:0,posePrepMs:0,poseSolveMs:0,
 allyContextMs:0,allyPeerVisits:0,
 fingerprintMs:0,appearanceInvalidations:0,fogCanvasMs:0,
 uploadRequests:0,submittedUploads:0,submittedBytes:0};
let lastFogUploadTotals:{requests:number;uploads:number;bytes:number}|null=null;
const intervalSight={queries:0,hits:0,misses:0,
 bypasses:0,invalidations:0};
const physicalActionRings=new PhysicalActionRings();
/** One RAF or one bounded presentation timer, never both. */
 function scheduleFrame(delay=0):void{
  if(!running||frameQueued||frameTimer!==null||document.hidden)return;
  if(delay>0){frameTimer=setTimeout(()=>{frameTimer=null;scheduleFrame();},delay);return;}
  frameQueued=true;
  frameId=requestAnimationFrame(tick);
 }
 function cancelQueuedFrame():void{
  if(frameTimer!==null){clearTimeout(frameTimer);frameTimer=null;}
  // Minimal test/browser ports without cancellation retain their one queued
  // callback; start/stop cannot create a second one.
  if(frameQueued&&frameId!==null&&typeof cancelAnimationFrame==='function'){
   cancelAnimationFrame(frameId);frameQueued=false;frameId=null;
  }
 }
 function sleep():void{
  cancelQueuedFrame();sleeping=true;accum=0;
  previousRenderActors=null;previousRenderDoors=null;
  previousPerfJs=undefined;previousPerfSim=undefined;previousPerfMode=undefined;
  previousPerfWork=undefined;previousHotSim=undefined;
  previousCoarseJs=undefined;previousCoarseMode=undefined;
  previousCoarseWork=undefined;previousCoarseSim=undefined;
  if(ringsLive){physicalActionRings.clear();ringsLive=false;}
 }
 /** Explicit host invalidation or input. Wake is safe during a callback. */
 function wake():void{
  if(!running)return;
  const now=performance.now();lastActivityAt=now;last3dInputAt=now;
  if(document.hidden)return;
  if(sleeping){sleeping=false;last=now;hudAt=0;}
  if(frameTimer!==null){clearTimeout(frameTimer);frameTimer=null;}
  if(!inTick)scheduleFrame();
 }
function tick(now:number){
  frameQueued=false;frameId=null;
  if(!running)return;
  if(document.hidden){sleep();return;}
  inTick=true;
  const state=config.getSession(),recorder=config.getRecorder(),
    replaying=config.isReplaying(),selected=config.getSelected();
  const campaignMode=config.getMode(),stage=config.getStage(),
    doorFocusId=config.getDoorFocusId();
  let viewMode=config.getViewMode();
  const replayPlayback=config.playback,replayCamera=config.camera,
    replayDirector=replayCamera.director,replayKnowledge=config.knowledge,
    replayBodycam=config.bodycam,replayQuickVideo=config.video,
    audioController=config.audio,canvas=config.canvas;
  // A new map can install its own scene after PERF was armed. Configure
  // that scene once; never re-arm or allocate during each steady RAF.
  if(stage!==profiledStage){
   // E6.15: a newly installed scene must retain explicitly requested
   // coldBench phase instrumentation, not just the visible PERF overlay.
   // Preserve the original normal-play PERF path exactly; coldBench is
   // a separate, explicit diagnostic override for its own captured site.
   if(config.boot.coldBenchEnabled)
    stage?.setPerformanceProfilingEnabled?.(true);
   else stage?.setPerformanceProfilingEnabled?.(!!perfOverlay);
   profiledStage=stage;
   // Scene replacement resets lifetime upload counters; a new session on
   // the same persistent scene does not and must keep its first upload delta.
   lastFogUploadTotals=null;
  }
  const photoActive=config.isPhotoModeActive?.()??false;
  const frameMode=photoActive?'idle':runtimeFrameMode({mode:campaignMode,
    quickPlayBusy:config.isQuickPlayBusy(),replaying,phase:state.phase});
  if(perfTimeline&&perfTimelineSession!==state){
   perfTimeline.reset();perfTimelineSession=state;
   previousPerfJs=undefined;previousPerfSim=undefined;
   previousPerfMode=undefined;previousPerfWork=undefined;
   previousHotSim=undefined;
   previousCoarseJs=undefined;previousCoarseMode=undefined;
   previousCoarseWork=undefined;previousCoarseSim=undefined;
   lastSightTotals=null;lastFogPaints=0;lastShadowRefreshes=0;
   for(const key of Object.keys(intervalE6) as Array<keyof typeof intervalE6>)
    intervalE6[key]=0;
   // Don't carry a previous map's door IDs into the next session.
   previousRenderActors=null;previousRenderDoors=null;
   for(const k of Object.keys(intervalSight) as Array<keyof SightTotal>)
    intervalSight[k]=0;
  }
  const coarseStart=perfOverlay?0:performance.now();
  const perfStart=perfOverlay?performance.now():0;
  const frameGap=Math.max(0,now-last);
  const dt=Math.min(.08,frameGap/1000);last=now;
  if(frameMode==='suspended'){
   previousPerfJs=undefined;previousPerfSim=undefined;
   previousPerfMode=undefined;previousPerfWork=undefined;
   previousHotSim=undefined;
   previousCoarseJs=undefined;previousCoarseMode=undefined;
   previousCoarseWork=undefined;previousCoarseSim=undefined;
   accum=0;previousRenderActors=null;previousRenderDoors=null;
   if(ringsLive){physicalActionRings.clear();ringsLive=false;}
   inTick=false;
   if(legacyCadence())scheduleFrame();else sleep();return;
  }
  let simSteps=0;
  let recordingMs=0,simulationMeasuredMs=0;
  const simPhaseCosts=perfOverlay?new Map<string,number>():null;
  if(frameMode==='live'){
    const budget=fixedStepBudget(accum,dt);
    accum=budget.remaining;
    for(let i=0;i<budget.steps;i++){
      // When the browser must catch up by two/three fixed ticks, the
      // presenter only consumes the snapshot immediately before the LAST
      // simulated tick. Earlier snapshots were discarded in the same RAF.
      // Avoid rebuilding actor maps and sampling every door unnecessarily;
      // every authoritative tick and every replay event still executes.
      if(i===budget.steps-1){
        previousRenderActors=renderSnapshot(state.operators);
        if(!previousRenderDoors)previousRenderDoors={};
        for(const door of state.doors)
          previousRenderDoors[door.id]=door.openFraction??(door.open?1:0);
      }
      const simulationStart=performance.now();
      stepSession(state,1/60,simPhaseCosts?
        (name,ms)=>simPhaseCosts.set(name,
          (simPhaseCosts.get(name)??0)+ms):undefined);
      simulationMeasuredMs+=performance.now()-simulationStart;
      simSteps++;
      const beforeRecording=performance.now();
      recorder.capture(state,config.isMissionTerminal(state));
      recordingMs+=performance.now()-beforeRecording;
    }
  }else{accum=0;previousRenderActors=null;previousRenderDoors=null;}
  if(frameMode==='replay'&&replayPlayback.playing){
    const playbackStep=replayPlayback.advanceAndApply(dt,recorder,state,{
      director:replayCamera.mode==='director',
      videoActive:replayQuickVideo.active,
      tempoEdits:replayDirector.tempoEdits
    });
    if(playbackStep){
      if(playbackStep.trimmedSeconds>0){
        replayDirector.editNoticeSeconds=playbackStep.trimmedSeconds;
        replayDirector.editNoticeUntil=performance.now()+1850;
      }
      if(playbackStep.frame){
        config.setReplayPresentation(playbackStep.frame.presentation??null);
        config.invalidateFog();
      }
      if(playbackStep.resetAudio)audioController.stopReplaySounds();
      else audioController.playReplayBetween(playbackStep.previousTime,
        playbackStep.time,recorder,replayPlayback.rate);
      if(playbackStep.finishedIncident)audioController.stopReplaySounds();
    }
  }
  // Session lifecycle is notified after fixed GO/recorder and replay
   // handling, independently from the 120/180/750 ms HUD schedule.
   config.observeSessionLifecycle?.();
   const runtimeUiStart=performance.now();
  if(replaying&&!photoActive)config.advanceReplayCamera(dt);
  const uiCameraEnd=perfOverlay?performance.now():0;
  // Preserve live event consumption, including the terminal tick and
  // explicit planning events. No repeated scan of an unchanged paused film.
  const shotId=state.shots?.at(-1)?.id??0,eventId=state.semanticAudioEvents?.at(-1)?.id??0;
  if(legacyCadence()||!replaying&&(lastAudioState!==state||
    lastAudioSeconds!==state.seconds||lastAudioShot!==shotId||lastAudioEvent!==eventId)){
   audioController.consumeLiveFrame(state,recorder,selected,replaying);
   if(!replaying){lastAudioState=state;lastAudioSeconds=state.seconds;
    lastAudioShot=shotId;lastAudioEvent=eventId;}
  }
  const uiAudioEnd=perfOverlay?performance.now():0;
  // Execution's full HUD reconciliation is DOM-heavy; explicit commands
  // still call updateHud() immediately, while live status refreshes ~5.5Hz.
  // Completed missions have no live status clock to reconcile at 8 Hz.
  // Explicit selection/commands still update the HUD immediately. Keep
  // planning at 120ms and active execution at 180ms as before.
  const terminalHud=(state.phase==='won'||state.phase==='lost')&&!replaying;
  const hudPeriod=state.phase==='running'?180:terminalHud?750:120;
  // After an OS/browser suspension the completed HUD is already static.
  // Do not combine its costly DOM reconciliation with the first 3D resume
  // frame. Ordinary live/planning/replay resume paths remain untouched.
  if(terminalHud&&frameGap>1000)hudAt=now;
  if(!photoActive&&now-hudAt>hudPeriod){
    config.updateHud();if(replaying)config.updateReplayHud();hudAt=now;
  }
  const uiHudEnd=perfOverlay?performance.now():0;
  // The manager owns its DOM nodes for the lifetime of this view.
  if(frameMode==='live'||legacyCadence()){
   physicalActionRings.update(state.operators,state.doors,
    frameMode==='live',
    p=>config.worldToScreen(p,viewMode==='plan2d'?14:34));
   ringsLive=frameMode==='live';
  }else if(ringsLive){physicalActionRings.clear();ringsLive=false;}
  const perfRenderStart=performance.now();
  const runtimeUiMs=perfRenderStart-runtimeUiStart;
  // Opt-in child timings. Each is part of UI / audio, never additive to
  // previous JS or the parent UI slice. No normal-frame performance probes.
  const runtimeUiDetail=perfOverlay?{
    camera:uiCameraEnd-runtimeUiStart,
    audio:uiAudioEnd-uiCameraEnd,
    hud:uiHudEnd-uiAudioEnd,
    rings:perfRenderStart-uiHudEnd
  }:undefined;
  // The Studio is an opaque full-screen view. Skip only hidden rendering,
  // never fixed-step gameplay or authoritative replay/simulation state.
  const studioOccludesTactical=config.isStudioVisible()&&
   !replayQuickVideo.active;
  const stageAvailable=!studioOccludesTactical&&!!stage&&viewMode!=='plan2d';
  // E6.13: briefings dim/blur the map. The already prepared first scene
  // remains visible underneath, but repeating WebGL submissions here
  // wastes idle phone/SwiftShader work. Never delay the first image or the
  // first frame after dismissal; do not affect live/replay/photo/canvas.
  const briefing3d=briefing3DDecision({
   enabled:config.boot.briefingIdle3DEnabled,
   briefingVisible:config.isBriefingVisible?.()??false,
   frameMode,phase:state.phase,replaying,photoActive,
   studioOccludes:studioOccludesTactical,viewMode,
   sceneReady:last3dSession===state&&last3dMode==='idle'&&
    Number.isFinite(last3dUpdateAt),
   previouslyHeld:briefing3dWasHeld
  });
  briefing3dWasHeld=briefing3d.hold;
  // A fresh planning transition gets a full input-grace window, even
  // without a pointer event (e.g. after an automatic mission transition).
  if(idle3dAuto&&frameMode==='idle'&&
     (last3dMode!=='idle'||last3dSession!==state))last3dInputAt=now;
  // Preserve the existing idle cadence decision (and its runtime test
  // contract). The briefing hold only vetoes an otherwise normal 3D draw;
  // its dismissal overrides a pending idle cadence delay.
  const updated3d=stageAvailable&&(photoActive?!!config.photoNeedsFrame?.():shouldSubmitIdle3D({
   enabled:legacyCadence()&&idle3dExperiment,mode:frameMode,viewMode,
   studioOccludes:studioOccludesTactical,now,
   lastSceneAt:last3dUpdateAt,lastSceneMode:last3dMode,
   sameSession:last3dSession===state,lastInputAt:last3dInputAt,
   inputGraceMs:idle3dAuto?1200:undefined
  })||briefing3d.forceReveal)&&!briefing3d.hold;
  if(stageAvailable&&!updated3d)idle3dSkipped++;
  // The presentation-only idle clock must advance by actual elapsed wall
  // time since the prior 3D submission, not by one skipped RAF's dt.
  const sceneDt=photoActive?0:idle3dExperiment&&frameMode==='idle'&&
   last3dSession===state&&last3dMode==='idle'&&
   Number.isFinite(last3dUpdateAt)?
    Math.min(.08,Math.max(0,(now-last3dUpdateAt)/1000)):dt;
  if(updated3d&&stage){
    try{
    stage.setMiniatureFocusContext(replaying,sceneDt);
    stage.setReplayReviewPresentation?.(replaying,config.getReplayDisplay?.());
    const renderAlpha=frameMode==='live'&&state.phase==='running'&&previousRenderActors?Math.min(1,accum*60):undefined;
    stage.update(state,selected,sceneDt,doorFocusId,
      replaying&&replayKnowledge.omniscient&&
        !replayCamera.directorCamDisclosure(),
      replaying?config.getReplayPresentation():null,
      renderAlpha!==undefined&&previousRenderActors?
        {previous:previousRenderActors,previousDoors:previousRenderDoors??undefined,
          alpha:renderAlpha}:null,
      // Pausing the encounter must NOT switch to render-local footsteps.
      !replaying?recorder.presentation(interpolatedPoseTime(state.seconds,renderAlpha),state.operators.map(a=>a.id),false,
          config.boot.authoredTransitions,config.boot.authoredPosture):null,
      // Director CAM uses personal sight only for its rendered view.
      // The replay-wide TEAM/FULL preference is never silently mutated.
      replaying?(replayCamera.directorCamDisclosure()??
        replayKnowledge.disclosure()):null,
      replaying?replayKnowledge.doorHistory:null,
      replaying&&(replayCamera.directorCamActor??
        replayKnowledge.observerId)?
        replayKnowledge.personalGround?.at(replayPlayback.time,
          replayCamera.directorCamActor??replayKnowledge.observerId!)??null:
        null,
      replaying?replayKnowledge.windowHistory:null);
    last3dUpdateAt=now;last3dSession=state;last3dMode=frameMode;
    }catch(error){
      if(!config.onSceneFailure)throw error;
      config.onSceneFailure(error);viewMode=config.getViewMode();
      last3dUpdateAt=-Infinity;last3dSession=null;
    }
  }
  // No extra scene submission: briefings may keep presenting their held
  // frame while one empty visual pool is allocated per planning RAF.
  if(stage&&stageAvailable&&last3dSession===state&&last3dMode==='idle'&&
    frameMode==='idle'&&state.phase==='planning'&&!state.started&&!replaying&&!photoActive&&
    config.getViewMode()!=='plan2d')stage.prewarmPlanningEffects();
  const overlayBegin=perfOverlay?performance.now():0;
  const sceneUpdateEnd=performance.now();
  if(!photoActive||config.photoNeedsFrame?.()){
    if(!studioOccludesTactical)config.renderFrame(dt);
  }
  const renderEnd=performance.now();
  if(photoActive&&!studioOccludesTactical&&config.photoNeedsFrame?.())
    config.photoFrame?.(stage&&viewMode!=='plan2d'?stage.canvas:null,canvas);
  if(replaying&&!photoActive&&!studioOccludesTactical&&config.captureHighlightFrame)
    config.captureHighlightFrame(stage&&viewMode!=='plan2d'?stage.canvas:null,
      canvas,replayPlayback.time,
      replayCamera.mode==='director'&&replayCamera.lens==='cam'?
        'RECONSTRUCTED DIRECTOR CAM':viewMode==='plan2d'?
        'TACTICAL PLAN':'REPLAY '+replayCamera.mode.toUpperCase());
  if(replaying&&replayQuickVideo.active){
    replayQuickVideo.drawFrame(
      stage&&viewMode!=='plan2d'?stage.canvas:null,canvas,replayPlayback.time,
      replayBodycam.active&&replayKnowledge.observerId?
        {observerId:replayKnowledge.observerId,mount:replayBodycam.mount}:null);
    if(replayPlayback.time>=recorder.duration)replayQuickVideo.finishAtEnd();
    else if(!replayPlayback.playing)replayQuickVideo.stop();
  }
  if(!photoActive)config.drawTacticalFrameFeedback(studioOccludesTactical);
  config.updateContext();config.advanceContextPalette(dt);
  const diagnosticsStart=performance.now();
  let currentSceneCosts=emptyPerformanceSceneCosts();
  let currentActorCosts:PreviousFrameWork['actor'];
  let currentHotSim='';
  if(frameMeter&&perfOverlay){
    const end=performance.now(),stats=stage?.performanceStats();
    currentSceneCosts={
     ...(updated3d?stats?.scenePhases??emptyPerformanceSceneCosts():
      emptyPerformanceSceneCosts())
    };
    // Skipped 3D frames do not inherit stale phase timings from the last
    // submitted frame, or profiler samples would falsely claim 3D work.
    const actorCost=updated3d?stats?.actorPhaseCosts:null;
    currentActorCosts=actorCost?{...actorCost}:undefined;
    if(updated3d){
     intervalE6.frames++;
     intervalE6.poseCount+=actorCost?.poseCount??0;
     intervalE6.posePrepMs+=actorCost?.posePrepMs??0;
     intervalE6.allyContextMs+=actorCost?.allyContextMs??0;
     intervalE6.allyPeerVisits+=actorCost?.allyPeerVisits??0;
     intervalE6.poseSolveMs+=actorCost?.poseMs??0;
     intervalE6.fingerprintMs+=actorCost?.appearanceFingerprintMs??0;
     intervalE6.appearanceInvalidations+=actorCost?.appearanceInvalidations??0;
     intervalE6.fogCanvasMs+=stats?.fogComposeMs??0;
    }
    if(stats){
     const totals={requests:stats.fogTextureUpdateRequests,
      uploads:stats.fogTextureSubmittedUploads,
      bytes:stats.fogTextureSubmittedBytesEstimate};
     if(lastFogUploadTotals){
      intervalE6.uploadRequests+=Math.max(0,
       totals.requests-lastFogUploadTotals.requests);
      intervalE6.submittedUploads+=Math.max(0,
       totals.uploads-lastFogUploadTotals.uploads);
      intervalE6.submittedBytes+=Math.max(0,
       totals.bytes-lastFogUploadTotals.bytes);
     }
     lastFogUploadTotals=totals;
    }
    const sightTotal=stats?.presentationSight;
    const sightDelta={queries:0,hits:0,misses:0,
     bypasses:0,invalidations:0};
    if(sightTotal){
      for(const key of Object.keys(sightDelta) as Array<keyof SightTotal>){
        const value=sightTotal[key];
        const previous=lastSightTotals?.[key]??value;
        sightDelta[key]=value>=previous?value-previous:0;
        intervalSight[key]+=sightDelta[key];
      }
      lastSightTotals={queries:sightTotal.queries,hits:sightTotal.hits,
       misses:sightTotal.misses,bypasses:sightTotal.bypasses,
       invalidations:sightTotal.invalidations};
    }
    const fogNow=(stats?.fogSightPaints??0)+(stats?.fogMemoryPaints??0);
    const shadowNow=stats?.shadowRefreshes??0;
    const fogDelta=Math.max(0,fogNow-lastFogPaints);
    const shadowDelta=Math.max(0,shadowNow-lastShadowRefreshes);
    lastFogPaints=fogNow;lastShadowRefreshes=shadowNow;
    let hotSim='';
    if(simPhaseCosts){
      let maxMs=0;
      // A motor/LOS subphase is nested inside an operator's total CPU.
      // Prefer non-nested phases when naming the hot simulation owner;
      // otherwise the compact report can lose the actor's true total.
      for(const [name,ms] of simPhaseCosts)
       if(!name.includes('/')&&ms>maxMs){hotSim=name;maxMs=ms;}
      if(maxMs>0){
       const owner=hotSim;
       // Parent operator timing still measures the whole actor. Display
       // nested diagnostic CPU slices as additional context instead of
       // incorrectly allowing their overlapping costs to sum as work.
       let detail='';
       if((owner.startsWith('operator-')&&!owner.includes('/'))||
          owner==='civilian-motion'){
        const stages=[...simPhaseCosts].filter(([name])=>
          name.startsWith(owner+'/')).sort((a,b)=>b[1]-a[1]).slice(0,3);
        if(stages.length)detail=' ['+stages.map(([name,ms])=>
          name.slice(owner.length+1)+' '+ms.toFixed(0)).join(', ')+']';
       }
       hotSim+=' '+maxMs.toFixed(1)+'ms'+detail;
      }
    }
    currentHotSim=hotSim;
    if(perfTimeline){
      perfTimeline.add({at:now,raf:frameGap,js:end-perfStart,
       previousJs:previousPerfJs,previousSim:previousPerfSim,
       previousPhase:previousPerfMode,
       previousHotSim,
       previousWork:previousPerfWork,
       sync:sceneUpdateEnd-perfRenderStart,sim:simulationMeasuredMs,
       recording:recordingMs,ui:runtimeUiMs,overlay:end-overlayBegin,
       scene:currentSceneCosts,
       draws:updated3d?stats?.calls??0:0,steps:simSteps,phase:frameMode,
       camera:viewMode,hotSim,fogPaints:fogDelta,
       shadowRefreshes:shadowDelta,sight:sightDelta,
       // Current callback submissions/canvas CPU. Previous-frame CPU
       // attribution remains in previousWork, aligned to the RAF gap.
       scene3dSubmitted:updated3d,
       fogComposeMs:updated3d?stats?.fogComposeMs??undefined:undefined,
       fogTextureUpdateRequests:stats?.fogTextureUpdateRequests,
       fogTextureSubmittedUploads:stats?.fogTextureSubmittedUploads,
       fogTextureSubmittedBytesEstimate:stats?.fogTextureSubmittedBytesEstimate});
    }
    frameMeter.add({frame:end-perfStart,cadence:frameGap,sim:perfRenderStart-perfStart,
      scene:overlayBegin-perfRenderStart,
      sceneUpdate:sceneUpdateEnd-perfRenderStart,
      render:renderEnd-sceneUpdateEnd,overlay:end-overlayBegin,
      recording:recordingMs,steps:simSteps,
      draws:updated3d?stats?.calls??0:0,
      triangles:updated3d?stats?.triangles??0:0});
    // The optional diagnostics must not sort rolling samples every RAF:
    // that would contaminate the very hitch measurements they report.
    if(Math.floor(now/750)!==Math.floor((now-dt*1000)/750)){
      const m=frameMeter.summary();
      const sight=drainSightDiagnostics();
      const combat=drainCombatCostDiagnostics();
      const scenePhases=updated3d?stats?.scenePhases:null;
      const output='MODE '+frameMode+' (recent 120 frames)'+
        (idle3dExperiment?' · IDLE3D '+(idle3dAuto?'AUTO ':'30 ')+
          '· SKIPS '+idle3dSkipped:'')+
        '\nJS '+m.p50.toFixed(1)+'ms · P95 '+
        m.p95.toFixed(1)+' · MAX '+m.worst.toFixed(1)+
        '\nRAF GAP P50 '+m.rafP50.toFixed(1)+'ms · P95 '+
        m.rafP95.toFixed(1)+'ms'+
        '\nSIM+REC '+m.simulation.toFixed(1)+'ms / '+m.steps.toFixed(1)+
        ' ticks · REC '+m.recording.toFixed(1)+'ms · SCENE '+m.scene.toFixed(1)+'ms'+
        '\nSYNC '+m.sceneUpdate.toFixed(1)+'ms · RENDER '+m.render.toFixed(1)+'ms'+
        '\nCUM FOG M/S '+(stats?.fogMemoryPaints??0)+'/'+
          (stats?.fogSightPaints??0)+' · SHADOW REF/REUSE '+
          (stats?.shadowRefreshes??0)+'/'+(stats?.shadowReuses??0)+
          ' · MAP '+(stats?.shadowMapSize??0)+'px'+
        '\nE6 POSE PREP/SOLVE '+(actorCost?.posePrepMs??0).toFixed(2)+'/'+
          (actorCost?.poseMs??0).toFixed(2)+'ms'+
        '\nE6 FOG COMPOSE '+(stats?.fogComposeMs??0).toFixed(2)+
          'ms · TEXTURE DIRTY '+(stats?.fogTextureUpdateRequests??0)+
          ' · RGBA REQUEST '+((stats?.fogTextureBytesPerRequest??0)/
            1048576).toFixed(2)+'MiB (est)'+
        '\nE6.4 WINDOW 3D '+intervalE6.frames+' · POSES '+
          intervalE6.poseCount+' · PREP/SOLVE '+
          intervalE6.posePrepMs.toFixed(2)+'/'+
          intervalE6.poseSolveMs.toFixed(2)+'ms'+
        '\nE6.5 ALLY CONTEXT '+intervalE6.allyContextMs.toFixed(2)+
          'ms · PEERS '+intervalE6.allyPeerVisits+' (one scan/pose)'+
        '\nE6.4 APPEARANCE KEY '+intervalE6.fingerprintMs.toFixed(2)+
          'ms · REBUILDS '+intervalE6.appearanceInvalidations+
        '\nE6.4 FOG CANVAS '+intervalE6.fogCanvasMs.toFixed(2)+
          'ms · DIRTY/SUBMITTED '+intervalE6.uploadRequests+'/'+
          intervalE6.submittedUploads+' · RGBA SUBMITTED '+
          (intervalE6.submittedBytes/1048576).toFixed(2)+'MiB (est)'+
        '\nSIGHT (750ms) '+sight.liveQueries+' Q / '+
          sight.liveOcclusionProbes+' LOS / '+sight.liveHits+
          ' HIT · FULL '+sight.fullViewQueries+
        '\nPERSONAL '+sight.personalQueries+' Q / '+
          sight.personalOcclusionProbes+' LOS'+
        '\nCOMBAT WORK (750ms, sim + 3D) CLEAR '+
          combat.clearanceCalls+' / PROBES '+combat.clearanceProbes+
          ' · TARGET LANE '+combat.multiTargetLaneChecks+
          ' · RECOVERY '+combat.correctionSearches+' / '+
          combat.correctionCandidates+' CAND'+
        '\nP1 VISIBLE Q/H/M/B '+(stats?.presentationSight.queries??0)+'/'+
          (stats?.presentationSight.hits??0)+'/'+
          (stats?.presentationSight.misses??0)+'/'+
          (stats?.presentationSight.bypasses??0)+
        '\nP1 750ms Q/H/M/B '+intervalSight.queries+'/'+
          intervalSight.hits+'/'+intervalSight.misses+'/'+
          intervalSight.bypasses+' · INVALID '+intervalSight.invalidations+
          ' · POLICY '+(stats?.presentationSightPolicy??'planning')+
        ' · INV/EVI '+(stats?.presentationSight.invalidations??0)+'/'+
          (stats?.presentationSight.evictions??0)+
        '\nP1 MISS D/O/DR/I/E '+(stats?.presentationSight.decorMisses??0)+'/'+
          (stats?.presentationSight.openingMisses??0)+'/'+
          (stats?.presentationSight.doorMisses??0)+'/'+
          (stats?.presentationSight.impactMisses??0)+'/'+
          (stats?.presentationSight.effectMisses??0)+
        '\nFILM '+recorder.frames.length+' frames · '+
        recorder.motion.stepEventCount+' step events'+
        '\nDOM '+document.getElementsByTagName('*').length+
        ' · ACTION RINGS '+physicalActionRings.size+
        ' · SITE MATS '+(stats?.siteMaterialCount??0)+
        ' · RIGS A/C '+(stats?.actorRigCount??0)+'/'+
          (stats?.civilianRigCount??0)+
        ' · GEO/TEX '+(stats?.geometryCount??0)+'/'+
          (stats?.textureCount??0)+
        ' · SHADERS '+(stats?.shaderPrograms??0)+
        ' · DPR '+(stats?.renderPixelRatio??0).toFixed(2)+
        ' · '+(stats?.recoveryBudget?'RECOVERY':stats?.graphicsPreset??'2D').toUpperCase()+
        '\nP1.5 SCENE ENV/CAM/VIS '+(scenePhases?.environment??0).toFixed(1)+'/'+
          (scenePhases?.camera??0).toFixed(1)+'/'+
          (scenePhases?.disclosure??0).toFixed(1)+'ms'+
        '\nP1.5 POSE/FX/FOG '+(scenePhases?.actors??0).toFixed(1)+'/'+
          (scenePhases?.effects??0).toFixed(1)+'/'+
          (scenePhases?.fog??0).toFixed(1)+'ms'+
        '\nP1.5 SHADOW/CAM/GPU-SUBMIT '+(scenePhases?.shadows??0).toFixed(1)+'/'+
          (scenePhases?.postCamera??0).toFixed(1)+'/'+
          (scenePhases?.gpuSubmit??0).toFixed(1)+'ms (CPU)'+
        '\nOVERLAY '+m.overlay.toFixed(1)+'ms · DRAWS '+
        m.draws.toFixed(0)+' · TRI '+m.triangles.toFixed(0)+
        (simPhaseCosts&&simPhaseCosts.size?'\nHOT SIM '+
          [...simPhaseCosts].sort((a,b)=>b[1]-a[1]).slice(0,2)
            .map(([name,ms])=>name+' '+ms.toFixed(1)+'ms').join(' / '):'');
      if(perfPanel&&!perfPanel.root.hidden)perfPanel.update(output,perfTimeline,
       stats?.presentationSightPolicy??'planning',
       idle3dExperiment?viewMode+' idle3d30':viewMode,
       performanceMatchContext(state,frameMode));
      for(const k of Object.keys(intervalSight) as Array<keyof SightTotal>)
       intervalSight[k]=0;
      for(const k of Object.keys(intervalE6) as Array<keyof typeof intervalE6>)
       intervalE6[k]=0;
    }
  }
  if(awarenessPanel&&Math.floor(now/500)!==
      Math.floor((now-dt*1000)/500)){
    const inspected=state.operators.find(a=>a.id===awarenessParam)??config.getSelectedActor();
    awarenessPanel.textContent=inspected?awarenessDebugLine(inspected):
      'No selected actor';
  }
  if(!perfOverlay){
   // Idle and live RAF history remains available BEFORE opening the graph.
   // Record only one JS wall-time and bucket maxima; no phase probes or DOM.
   const js=performance.now()-coarseStart;
   perfTimeline.addCoarseFrame(now,frameGap,js,frameMode,viewMode,
    previousCoarseJs,previousCoarseMode,previousCoarseWork,previousCoarseSim);
   previousCoarseJs=js;previousCoarseMode=frameMode;
   // Archive one previous-callback breakdown only at the 250ms peak.
   // No detailed scene/pose tracing or diagnostic DOM work is activated.
   previousCoarseWork={
    beforeUi:runtimeUiStart-coarseStart,
    ui:runtimeUiMs,
    sceneSync:sceneUpdateEnd-perfRenderStart,
    render:renderEnd-sceneUpdateEnd,
    postRender:diagnosticsStart-renderEnd,
    diagnostics:0,scene:emptyPerformanceSceneCosts()
   };
   previousCoarseSim=simulationMeasuredMs;
  }
  if(perfOverlay){
   // Measure at the end, *after* optional 750ms panel reporting. Otherwise
   // diagnostic DOM/canvas work masquerades as unexplained callback wait.
   const afterDiagnostics=performance.now();
   previousPerfJs=afterDiagnostics-perfStart;
   previousPerfSim=simulationMeasuredMs;
   previousPerfMode=frameMode;
   previousHotSim=currentHotSim;
   previousPerfWork={
    beforeUi:Math.max(0,runtimeUiStart-perfStart-
     simulationMeasuredMs-recordingMs),
    ui:runtimeUiMs,
    uiDetail:runtimeUiDetail,
    sceneSync:sceneUpdateEnd-perfRenderStart,
    render:renderEnd-sceneUpdateEnd,
    postRender:diagnosticsStart-renderEnd,
    diagnostics:afterDiagnostics-diagnosticsStart,
    scene:currentSceneCosts,
    actor:currentActorCosts
   };
  }
  // Only the explicit benchmark samples these durations. A gap ending now
  // can be correlated with the PRIOR frame's work, not this frame's work.
  if(config.boot.coldBenchEnabled&&config.recordColdRuntimeFrame){
   // E6.15: borrow P1.5's actual scene/pose timings only for the local
   // diagnostic capture. Snapshot mutable stage counters now, so later
   // renders cannot rewrite the preceding callback's evidence.
   const coldStats=updated3d?stage?.performanceStats():null;
   const callbackEnd=performance.now();
   config.recordColdRuntimeFrame({
    at:now,gapMs:frameGap,
    callbackMs:Math.max(0,callbackEnd-(perfOverlay?perfStart:coarseStart)),
    simMs:simulationMeasuredMs,recordingMs,
    uiMs:runtimeUiMs,sceneMs:sceneUpdateEnd-perfRenderStart,
    canvasMs:renderEnd-sceneUpdateEnd,
    postMs:diagnosticsStart-renderEnd,
    diagnosticsMs:callbackEnd-diagnosticsStart,
    mode:frameMode,viewMode,submitted3D:updated3d,
    sceneBreakdown:coldStats?.scenePhases?{...coldStats.scenePhases}:undefined,
    actorBreakdown:coldStats?.actorPhaseCosts?{...coldStats.actorPhaseCosts}:undefined,
    fogComposeMs:coldStats?.fogComposeMs??undefined,
    shadowRefreshes:coldStats?.shadowRefreshes,
    fogTextureUploads:coldStats?.fogTextureSubmittedUploads,
    gpuDrawCalls:coldStats?.calls,
     shadowSubmission:coldStats?.shadowSubmission?
      {...coldStats.shadowSubmission}:undefined,
     mainPassSubmission:coldStats?.mainPassSubmission??undefined
   });
  }
  // Derive the next activity from the *post-step* state. A final live
  // callback still submits and records its terminal evidence before sleep.
  const activeMode=photoActive?'idle':runtimeFrameMode({mode:config.getMode(),
   quickPlayBusy:config.isQuickPlayBusy(),replaying:config.isReplaying(),phase:state.phase});
  const elapsed=now-lastActivityAt;
  if(frameMode==='live'||frameMode==='replay'&&replayPlayback.playing)lastActivityAt=now;
  const cadence=runtimeCadence({hidden:!!document.hidden,legacy:legacyCadence(),
   mode:activeMode,studio:studioOccludesTactical,briefingHeld:briefing3d.hold||
    (viewMode==='plan2d'&&config.boot.briefingIdle3DEnabled&&activeMode==='idle'&&!photoActive&&!!config.isBriefingVisible?.()),
   photo:photoActive,photoDirty:!!config.photoNeedsFrame?.(),
   replayPlaying:replaying&&replayPlayback.playing,capture:replayQuickVideo.active,
   interactive:elapsed<PRESENTATION_GRACE_MS,
   settling:elapsed<PRESENTATION_SETTLE_MS||frameMode==='live',
   terminal:!replaying&&(state.phase==='won'||state.phase==='lost'),
   freeReplay:replaying&&!replayPlayback.playing&&replayCamera.mode==='free',
   motion:config.hasPresentationMotion?.()??false});
  inTick=false;
  if(cadence==='sleep')sleep();
  else if(cadence==='bounded')scheduleFrame(Math.max(0,
   PRESENTATION_IDLE_MS-(performance.now()-now)-8));
  else scheduleFrame();
}
 /** Reset render-only leftovers across mission/replay transitions. */
 function resetPresentation():void{
  accum=0;hudAt=0;
  last3dUpdateAt=-Infinity;last3dSession=null;last3dMode=null;
  idle3dSkipped=0;briefing3dWasHeld=false;
  previousPerfJs=undefined;previousPerfSim=undefined;
  previousPerfMode=undefined;previousPerfWork=undefined;
  previousHotSim=undefined;
  previousRenderActors=null;previousRenderDoors=null;
  previousCoarseWork=undefined;previousCoarseSim=undefined;
  previousCoarseJs=undefined;previousCoarseMode=undefined;
  physicalActionRings.clear();ringsLive=false;
  lastAudioState=null;lastActivityAt=performance.now();
  wake();
 }
 function start():void{
  if(running)return;
  attachIdleInputs();
  running=true;last=performance.now();lastActivityAt=last;sleeping=false;scheduleFrame();
 }
 function stop():void{
  running=false;cancelQueuedFrame();detachIdleInputs();resetPresentation();sleeping=false;
 }
 return {start,stop,wake,resetPresentation,toggleProfiler,isProfilerVisible,
  isProfilerRecording};
}
