import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreachAudioController} from '../src/breach-audio-controller.ts';
import {newSession} from '../src/breach-game.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {defaultSoundPack} from '../src/sound-catalog.ts';
import {withFieldworkLiveMix} from '../src/breach-live-sound-pack.ts';
import {createWeaponAudioPrewarm,MAX_WEAPON_PREWARM_CUES,MAX_AUDIO_PREWARM_CUES,COMMON_AUDIO_PREWARM_IDS,weaponWarmTasks}
 from '../src/sound-weapon-prewarm.ts';
import {playPackSound,renderPlaybackMaster} from '../src/sound-synth.ts';
import {renderAcousticResponse} from '../src/sound-room-filter.ts';

class FakeWorker{
 messages=[];terminated=0;
 onmessage=null;onmessageerror=null;onerror=null;
 postMessage(message){this.messages.push(structuredClone(message));}
 terminate(){this.terminated++;}
 deliver(data){this.onmessage?.({data});}
}
const sounds=()=>withFieldworkLiveMix(defaultSoundPack());

test('planning starts a bounded job without unlocking audio or awaiting GO',()=>{
 const state=newSession(0,912),recorder=new MissionRecorder(),workers=[],unlocks=[];
 const audio=createBreachAudioController({
  getContext:()=>({state,selected:'rook',bodycamActive:false,observerId:null}),
  showUiHelp(){},createContext:()=>{unlocks.push(true);return {state:'running',sampleRate:44_100};},
  createWeaponWarmWorker:()=>{const worker=new FakeWorker();workers.push(worker);return worker;}
 });
 audio.consumeLiveFrame(state,recorder,'rook');
 assert.equal(unlocks.length,0);
 assert.equal(workers.length,1);
 assert.equal(workers[0].messages[0].sampleRate,48_000);
 const ids=workers[0].messages[0].tasks.map(task=>task.id);
 assert.ok(ids.length<=MAX_AUDIO_PREWARM_CUES);
 assert.ok(ids.filter(id=>id.startsWith('weapons.')).length<=MAX_WEAPON_PREWARM_CUES);
 assert.ok(COMMON_AUDIO_PREWARM_IDS.every(id=>ids.includes(id)));
 assert.ok(ids.every(id=>id.startsWith('weapons.')||COMMON_AUDIO_PREWARM_IDS.includes(id)));
 audio.consumeLiveFrame(state,recorder,'rook');
 assert.equal(workers.length,1,'unchanged planning is not rescheduled');
 audio.unlock();
 assert.equal(unlocks.length,1);
 assert.equal(workers[0].terminated,1,'actual device rate supersedes staged rate');
 assert.equal(workers[1].messages[0].sampleRate,44_100);
 state.started=true;state.phase='running';
 audio.consumeLiveFrame(state,recorder,'rook');
 assert.equal(workers[1].terminated,1,'GO retires the planning worker without waiting');
 assert.equal(workers.length,2);
});

test('worker sends transferable dry PCM and first frame plays exact room audio',async()=>{
 const pack=sounds(),id='weapons.rifle',sampleRate=12_000;
 const request={sampleRate,tasks:weaponWarmTasks(pack,[id],sampleRate,true)};
 assert.equal(request.tasks.length,1);
 const task=request.tasks[0];
 const received=[];
 const scope={onmessage:null,postMessage(message,transfer=[]){
  if(message.kind==='ready')assert.deepEqual(transfer,[message.samples.buffer]);
  received.push(structuredClone(message,{transfer}));
 }};
 const prior=globalThis.self;globalThis.self=scope;
 try{await import('../src/sound-weapon-prewarm-worker.ts');}
 finally{if(prior===undefined)delete globalThis.self;else globalThis.self=prior;}
 scope.onmessage({data:request});
 assert.deepEqual(received.map(message=>message.kind),['ready','done']);
 const expected=renderPlaybackMaster(id,task.settings,sampleRate,task.tactile);
 assert.deepEqual(received[0].samples,expected,'worker and normal dry samples match');
 const worker=new FakeWorker(),prewarm=createWeaponAudioPrewarm(()=>worker);
 prewarm.start(pack,[id],sampleRate,true);
 worker.deliver(received[0]);worker.deliver(received[1]);
 assert.equal(worker.terminated,1);
 assert.deepEqual(weaponWarmTasks(pack,[id],sampleRate,true),[]);
 const room={key:'prewarm-parity',space:'small',early:.03,wet:.2,tail:.2,
  bass:.12,damping:.35,occlusion:.25};
 const ctx={state:'running',sampleRate,destination:{},
  createBuffer(_channels,length){const a=new Float32Array(length);return {getChannelData:()=>a};},
  createBufferSource:()=>({playbackRate:{},connect(){},start(){}}),
  createGain:()=>({gain:{},connect(){}}),
  createBiquadFilter:()=>({frequency:{},Q:{},gain:{},connect(){}})};
 let pcm;
 const sin=Math.sin;
 try{
  Math.sin=()=>{throw Error('first audible shot rendered dry PCM on main thread');};
  assert.equal(playPackSound(ctx,id,{liveTactile:true,acoustics:room,
   onSource:source=>{pcm=source.buffer.getChannelData(0);}},pack),true);
 }finally{Math.sin=sin;}
 assert.deepEqual(pcm,renderAcousticResponse(expected,sampleRate,{...room,bass:room.bass*.52}));
});

test('unavailable worker never prevents the existing playback fallback',()=>{
 let attempts=0;
 const prewarm=createWeaponAudioPrewarm(()=>{attempts++;throw Error('no worker');});
 prewarm.start(sounds(),['weapons.rifle'],32_000,true);
 prewarm.start(sounds(),['weapons.rifle'],32_000,true);
 prewarm.cancel();
 assert.equal(attempts,1);
});


test('common dry playback is reused across distinct room responses without changing samples',()=>{
 const pack=sounds(),id='movement.boot',sampleRate=22_000;
 const task=weaponWarmTasks(pack,[id],sampleRate,true)[0];
 assert.ok(task);
 const expected=renderPlaybackMaster(id,task.settings,sampleRate,task.tactile);
 const ctx={state:'running',sampleRate,destination:{},
  createBuffer(_channels,length){const a=new Float32Array(length);return {getChannelData:()=>a};},
  createBufferSource:()=>({playbackRate:{},connect(){},start(){}}),
  createGain:()=>({gain:{},connect(){}}),
  createBiquadFilter:()=>({frequency:{},Q:{},gain:{},connect(){}})};
 const room={key:'common-dry-first',space:'small',early:.03,wet:.2,tail:.2,
  bass:.12,damping:.35,occlusion:.25};
 let pcm;
 playPackSound(ctx,id,{liveTactile:true,acoustics:room},pack);
 const next={...room,key:'common-dry-second',occlusion:.4};
 const sin=Math.sin;
 try{
  Math.sin=()=>{throw Error('repeated cue rebuilt its dry master');};
  assert.equal(playPackSound(ctx,id,{liveTactile:true,acoustics:next,
   onSource:source=>{pcm=source.buffer.getChannelData(0);}},pack),true);
 }finally{Math.sin=sin;}
 assert.deepEqual(pcm,renderAcousticResponse(expected,sampleRate,task.tactile?{...next,bass:next.bass*.52}:next));
});
