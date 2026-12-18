import test from 'node:test';
import assert from 'node:assert/strict';
import {runtimeCadence} from '../src/breach-runtime-activity.ts';
import {createBreachAppFlow} from '../src/breach-app-flow.ts';
const idle={hidden:false,legacy:false,mode:'idle',studio:false,briefingHeld:false,photo:false,photoDirty:false,replayPlaying:false,capture:false,interactive:false,settling:false,terminal:false,freeReplay:false,motion:false};
test('B1 activity respects authoritative live, playback, capture and diagnostic work',()=>{
 for(const x of [{mode:'live'},{mode:'replay',replayPlaying:true},{capture:true},{legacy:true},{interactive:true},{motion:true}])assert.equal(runtimeCadence({...idle,...x}),'full');
 for(const x of [{mode:'suspended'},{studio:true},{briefingHeld:true},{photo:true},{terminal:true},{freeReplay:true},{hidden:true,mode:'live'}])assert.equal(runtimeCadence({...idle,...x}),'sleep');
 assert.equal(runtimeCadence({...idle,studio:true,mode:'live'}),'full');
 assert.equal(runtimeCadence({...idle,photo:true,photoDirty:true}),'full');
 assert.equal(runtimeCadence({...idle,terminal:true,settling:true}),'bounded');
 assert.equal(runtimeCadence({...idle,freeReplay:true,motion:true}),'full');
 assert.equal(runtimeCadence(idle),'bounded','authored idle motion remains');
});
test('B1 app flow publishes real state transitions, not repeated observation',()=>{
 let wakes=0;const flow=createBreachAppFlow('menu',()=>wakes++);
 flow.setMode('menu');assert.equal(wakes,0);
 flow.setMode('quick');flow.missionMounted();flow.briefingVisibility(true);const before=wakes;
 flow.briefingVisibility(true);flow.observePhase('planning');assert.equal(wakes,before);
 flow.briefingVisibility(false);assert.equal(wakes,before+1);
 flow.observePhase('running');assert.equal(wakes,before+1);
 flow.observePhase('won');assert.equal(wakes,before+2);
});

import {createBreachRuntimeLoop} from '../src/breach-runtime-loop.ts';
import {parseBreachBootConfig} from '../src/breach-boot-config.ts';

test('B1 actual scheduler sleeps, wakes, cancels and coalesces without changing paused state',()=>{
 const keys=['window','document','requestAnimationFrame','cancelAnimationFrame'];
 const saved=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const frames=new Map(),windowEvents=new Map(),docEvents=new Map();
 let next=0,mode='menu',busy=false,briefing=false,studio=false,photo=false,dirty=false;
 let sceneDraws=0,overlays=0,audio=0;
 const state={phase:'planning',seconds:0,operators:[],doors:[],shots:[],semanticAudioEvents:[]};
 const eventPort=events=>({addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:(name,fn)=>{assert.equal(events.get(name),fn);events.delete(name);}});
 let runtime;
 const frame=()=>{assert.equal(frames.size,1);const [id,cb]=frames.entries().next().value;frames.delete(id);cb(performance.now());};
 try{
  globalThis.window=eventPort(windowEvents);
  globalThis.document={...eventPort(docEvents),hidden:false,body:{append(){}},createElement:()=>({})};
  globalThis.requestAnimationFrame=cb=>{frames.set(++next,cb);return next;};
  globalThis.cancelAnimationFrame=id=>frames.delete(id);
  const stage={prewarmPlanningEffects(){},setMiniatureFocusContext(){},update(){sceneDraws++;}};
  const recorder={duration:0,frames:[],motion:{stepEventCount:0,presentation:()=>null},presentation:()=>null};
  runtime=createBreachRuntimeLoop({
   boot:parseBreachBootConfig(''),getSession:()=>state,getRecorder:()=>recorder,
   getMode:()=>mode,isQuickPlayBusy:()=>busy,isReplaying:()=>false,
   getSelected:()=> 'rook',getSelectedActor:()=>undefined,getDoorFocusId:()=>null,
   getStage:()=>stage,getViewMode:()=> 'iso',isMissionTerminal:()=>false,
   isStudioVisible:()=>studio,isBriefingVisible:()=>briefing,
   isPhotoModeActive:()=>photo,photoNeedsFrame:()=>dirty,photoFrame:()=>{dirty=false;},
   getReplayPresentation:()=>null,setReplayPresentation:()=>{},invalidateFog:()=>{},
   advanceReplayCamera:()=>{},updateHud:()=>{},updateReplayHud:()=>{},
   updateContext:()=>{},advanceContextPalette:()=>{},renderFrame:()=>{overlays++;},
   drawTacticalFrameFeedback:()=>{},worldToScreen:p=>p,canvas:{},
   playback:{playing:false,time:0,rate:1},camera:{mode:'free',director:{tempoEdits:[]}},
   knowledge:{},bodycam:{active:false},video:{active:false},
   audio:{consumeLiveFrame:()=>{audio++;},stopReplaySounds:()=>{},playReplayBetween:()=>{}}
  });
  runtime.start();frame();assert.equal(frames.size,0,'menu sleeps');assert.equal(sceneDraws,0);
  mode='quick';busy=true;runtime.wake();runtime.wake();frame();assert.equal(frames.size,0,'loading sleeps');
  busy=false;briefing=true;runtime.wake();frame();assert.equal(sceneDraws,1,'first briefing image');frame();assert.equal(frames.size,0,'prepared briefing sleeps');
  const heldDraws=sceneDraws;briefing=false;runtime.wake();frame();assert.equal(sceneDraws,heldDraws+1,'dismissal immediately draws');
  studio=true;frame();assert.equal(frames.size,0,'covered planning sleeps');
  studio=false;runtime.wake();frame();assert.ok(frames.size,'Studio exit wakes');
  photo=true;dirty=true;frame();assert.equal(frames.size,0,'captured clean photo sleeps');
  const clean=overlays;dirty=true;runtime.wake();frame();assert.equal(overlays,clean+1);
  photo=false;runtime.wake();globalThis.document.hidden=true;docEvents.get('visibilitychange')();assert.equal(frames.size,0);
  globalThis.document.hidden=false;docEvents.get('visibilitychange')();assert.equal(frames.size,1);
  assert.equal(state.seconds,0);assert.equal(audio,1,'unchanged paused audio not rescanned');
  for(let i=0;i<30;i++){runtime.stop();assert.equal(frames.size,0);runtime.start();assert.equal(frames.size,1);}
  runtime.stop();assert.equal(frames.size,0);assert.equal(windowEvents.size,0);assert.equal(docEvents.size,0);
 }finally{
  runtime?.stop();for(const k of keys)if(saved[k]===undefined)delete globalThis[k];else globalThis[k]=saved[k];
 }
});
