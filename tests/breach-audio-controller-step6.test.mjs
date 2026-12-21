import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBreachAudioController,LIVE_MIX_PREF,ROOM_AUDIO_PREF,
  UI_SOUND_PREF} from '../src/breach-audio-controller.ts';
import {liveAudioCuesForEvent,criticalBattleAudioAction,unheardLiveAudioEvents,missionMilestoneForEvents}
  from '../src/breach-audio-event-cues.ts';
import {newSession,notify} from '../src/breach-game.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {defaultSoundPack,normalizeSoundPack,SOUND_BY_ID} from '../src/sound-catalog.ts';
import {packPlaybackSettings,renderSound} from '../src/sound-synth.ts';

class FakeButton extends EventTarget{
 constructor(){super();this.textContent='';this.attrs=new Map();}
 setAttribute(name,value){this.attrs.set(name,value);}
 click(){this.dispatchEvent(new Event('click'));}
 getAttribute(name){return this.attrs.get(name);}
}
function createHarness(options={}){
 const values=new Map(options.initial??[]);
 const messages=[],readKeys=[],events=new EventTarget();
 const storage={
   getItem:key=>{readKeys.push(key);return values.get(key)??null;},
   setItem:(key,value)=>{values.set(key,value);}
 };
 const state=newSession(0,912);
 const selected=state.operators.find(a=>a.side==='blue')?.id??'';
 const audio=createBreachAudioController({
   getContext:()=>({state,selected,bodycamActive:false,observerId:null}),
   storage,storageEvents:events,
   showUiHelp:(message)=>messages.push(message),
   now:()=>1000
 });
 return {audio,state,selected,values,messages,readKeys,events};
}
test('semantic live event mapping preserves layered door, flash and reload cues',()=>{
 const IDs=text=>liveAudioCuesForEvent(text).map(x=>x.id);
 assert.deepEqual(IDs('DOOR-1 OPENED'),['doors.open']);
 assert.deepEqual(IDs('DOOR-1 CLOSING'),['doors.close']);
 assert.deepEqual(IDs('DOOR-1 KICK RESISTED'),
   ['doors.kick','doors.kick_resisted']);
 assert.deepEqual(IDs('DOOR-1 FORCED OPEN'),
   ['doors.kick','doors.forced_open']);
 assert.deepEqual(IDs('DOOR-1 KICKED'),['doors.kick']);
 assert.deepEqual(IDs('FLASH DETONATED'),['combat.flash']);
 assert.deepEqual(IDs('OPERATIVE RELOADED'),['equipment.reload']);
 assert.deepEqual(IDs('FLASH OUT'),['equipment.flash_throw']);
 assert.deepEqual(IDs('SUSPECT SURRENDERED'),['people.surrender']);
 assert.deepEqual(IDs('NOISE HEARD'),[]);
 assert.deepEqual(liveAudioCuesForEvent('DOOR KICK RESISTED')
   .map(x=>x.scale),[1,.30]);
});
test('audio preferences and sound pack stay owned by the controller',()=>{
 const h=createHarness({initial:[[LIVE_MIX_PREF,'off'],
   [ROOM_AUDIO_PREF,'off'],[UI_SOUND_PREF,'off']]});
 assert.equal(h.audio.liveMixEnabled,false);
 assert.equal(h.audio.roomAudioEnabled,false);
 assert.equal(h.audio.uiSoundEnabled,false);
 assert.equal(h.audio.toggleLiveMix(),true);
 assert.equal(h.audio.toggleRoomAudio(),true);
 assert.equal(h.audio.toggleUiSound(),true);
 assert.equal(h.values.get(LIVE_MIX_PREF),'on');
 assert.equal(h.values.get(ROOM_AUDIO_PREF),'on');
 assert.equal(h.values.get(UI_SOUND_PREF),'on');
 assert.ok(h.messages.some(x=>x.includes('APPROVED SOUND LAB MIX')));
 assert.equal(h.audio.toggleUiSound(),false);
 assert.equal(h.values.get(UI_SOUND_PREF),'off');
});
test('replay mute is independent from UI and live sound preferences',()=>{
 const h=createHarness();
 const rec=new MissionRecorder();
 rec.capture(h.state,true);
 h.state.seconds=.1;rec.capture(h.state,true);
 h.audio.beginReplay(rec);
 assert.equal(h.audio.replaySoundEnabled,true);
 assert.equal(h.audio.toggleReplaySound(),false);
 assert.equal(h.audio.uiSoundEnabled,true);
 assert.equal(h.audio.liveMixEnabled,true);
 h.audio.playReplayBetween(0,.1,rec,1);
 assert.equal(h.audio.toggleReplaySound(),true);
 h.audio.endReplay();
 h.audio.resetLive();
});
test('WebAudio creation is gesture-gated and video capture keeps optional stream',()=>{
 const h=createHarness();
 let opened=0,resumed=0;
 const fakeAudio={
   state:'suspended',
   resume(){resumed++;this.state='running';return Promise.resolve();},
   createMediaStreamDestination(){return {stream:{id:'capture-audio'}};}
 };
 const audio=createBreachAudioController({
   getContext:()=>({state:h.state,selected:h.selected,
     bodycamActive:false,observerId:null}),
   showUiHelp:()=>{},storage:{
     getItem:()=>null,setItem:()=>{}
   },
   createContext:()=>{opened++;return fakeAudio;}
 });
 assert.equal(opened,0,'creating controller must not unlock audio');
 audio.unlock();
 assert.equal(opened,1);assert.equal(resumed,1);
 audio.unlock();assert.equal(opened,1);
 assert.deepEqual(audio.beginVideoCapture(),{id:'capture-audio'});
 audio.endVideoCapture();
 audio.toggleReplaySound();
 assert.equal(audio.beginVideoCapture(),null,'replay mute excludes audio track');
});
test('UI toggles attach once and update pressed labels without tactical main logic',()=>{
 const h=createHarness({initial:[[UI_SOUND_PREF,'off']]});
 const buttons={liveMix:new FakeButton(),roomAudio:new FakeButton(),
   uiSound:new FakeButton()};
 h.audio.bindSettings(buttons);
 assert.equal(buttons.uiSound.textContent,'UI SOUND OFF');
 assert.equal(buttons.uiSound.getAttribute('aria-pressed'),'false');
 buttons.liveMix.click();buttons.roomAudio.click();buttons.uiSound.click();
 assert.equal(buttons.liveMix.textContent,'TEST MIX OFF');
 assert.equal(buttons.roomAudio.textContent,'ROOM ACOUSTICS OFF');
 assert.equal(buttons.uiSound.textContent,'UI SOUND ON');
 assert.equal(buttons.uiSound.getAttribute('aria-pressed'),'true');
 const replay=new FakeButton(),labels=[];
 h.audio.bindReplayMute(replay,()=>labels.push(h.audio.replaySoundEnabled));
 replay.click();assert.deepEqual(labels,[false]);
});
test('battle audio and replay synchronization are not implemented in main',()=>{
 const main=readFileSync(new URL('../src/breach-main.ts',import.meta.url),'utf8');
 const controller=readFileSync(new URL('../src/breach-audio-controller.ts',import.meta.url),'utf8');
  const runtime=readFileSync(new URL('../src/breach-runtime-loop.ts',import.meta.url),'utf8');
 assert.match(main,/createBreachAudioController\(\{/);
 assert.match(runtime,/audioController\.consumeLiveFrame\(/);
 assert.match(runtime,/audioController\.playReplayBetween\(/);
 assert.match(main,/audioController\.beginReplay\(/);
 assert.match(main,/audioController\.bindSettings\(/);
 assert.doesNotMatch(main,/function playReplayAudioBetween\(/);
 assert.doesNotMatch(main,/function playApprovedCue\(/);
 assert.doesNotMatch(main,/let audio:AudioContext\|null/);
 assert.doesNotMatch(main,/function unlockAudio\(/);
 assert.match(controller,/new ReplaySoundTimeline\(/);
 assert.match(controller,/playPackSound\(/);
 assert.match(controller,/acousticResponseForCue\(/);
});

test('identical semantic actions receive distinct monotonic IDs while narrative log stays compact',()=>{
 const s=newSession(0,98);
 notify(s,'DOOR-1 OPENED');
 notify(s,'DOOR-1 OPENED');
 notify(s,'ROOK RELOADED');
 notify(s,'SUSPECT SURRENDERED');
 assert.deepEqual(s.semanticAudioEvents.map(e=>e.id),[1,2,3,4]);
 assert.deepEqual(s.events.slice(-3),['DOOR-1 OPENED','ROOK RELOADED','SUSPECT SURRENDERED']);
 assert.deepEqual(unheardLiveAudioEvents(s.semanticAudioEvents,1).map(e=>e.id),[2,3,4]);
 assert.deepEqual(unheardLiveAudioEvents(s.semanticAudioEvents,4),[]);
});
test('semantic event buffer is bounded and a fresh Session owns its cursor',()=>{
 const s=newSession(0,98);
 for(let i=0;i<110;i++)notify(s,'ROOK RELOADED');
 assert.equal(s.semanticAudioEvents.length,96);
 assert.equal(s.semanticAudioEvents[0].id,15);
 assert.equal(s.semanticAudioEvents.at(-1).id,110);
 const next=newSession(0,99);
 notify(next,'ROOK RELOADED');
 assert.equal(next.semanticAudioEvents[0].id,1);
 const controller=readFileSync(new URL('../src/breach-audio-controller.ts',import.meta.url),'utf8');
 assert.match(controller,/unheardLiveAudioEvents\(state\.semanticAudioEvents,lastEventAudioId\)/);
 assert.match(controller,/lastAudioSession!==state/);
 assert.match(controller,/audio\?\.state==='running'/);
 assert.doesNotMatch(controller,/event!==lastEventAudio/);
});
test('UI milestone audio is exact, non-spatial and chooses terminal over concurrent evidence',()=>{
 const cue=(...texts)=>missionMilestoneForEvents(texts.map(text=>({text})));
 assert.equal(cue('INTEL RECOVERED · ROOK'),'evidence');
 for(const verb of ['OBJECTIVE SECURED','PERSON FOUND','POSITION HELD','DOCUMENTS RECOVERED','TARGET SECURED']){
  assert.equal(cue(verb+' — EXTRACT'),'objective');
  assert.equal(cue(verb+' — CONTINUE OR HAND OVER SCENE'),'objective');
 }
 for(const terminal of ['MISSION COMPLETE','SQUAD EXTRACTION COMPLETE',
  'SCENE HANDED OVER — OPERATION COMPLETE','INTELLIGENCE SECURED — EXTRACTION COMPLETE'])
  assert.equal(cue('INTEL RECOVERED · ROOK','OBJECTIVE SECURED — EXTRACT',terminal),'closed');
 assert.equal(cue('PERSON FOUND — ESCORT OR TRANSPORT TO EXIT'),'objective');
 assert.equal(cue('SQUAD WITHDRAWN — OPERATION CLOSED'),'withdrawn');
 assert.equal(cue('CLEAR — SECURE OBJECTIVE','OBJECTIVE NEARBY','NOISE HEARD','TARGET SECURED?'),undefined);
 assert.equal(cue(),undefined);
 assert.deepEqual(liveAudioCuesForEvent('MISSION COMPLETE'),[],'no duplicate spatial cue');
});
test('suspended WebAudio consumes shot and event IDs without scheduling a delayed burst',()=>{
 const h=createHarness(),rec=new MissionRecorder();
 let scheduled=0;
 const fake={state:'suspended',resume:()=>Promise.resolve(),
  createOscillator(){scheduled++;throw Error('No suspended oscillator');},
  createBuffer(){scheduled++;throw Error('No suspended buffer');}};
 const audio=createBreachAudioController({getContext:()=>({state:h.state,selected:h.selected,
  bodycamActive:false,observerId:null}),showUiHelp:()=>{},createContext:()=>fake,
  storage:{getItem:()=>null,setItem:()=>{}}});
 audio.unlock();
 const p=h.state.operators.find(a=>a.id===h.selected).p;
 h.state.shots.push({id:1,shooterId:h.selected,weapon:'carbine',start:{...p},end:{...p},hit:false});
 notify(h.state,'MISSION COMPLETE');
 audio.consumeLiveFrame(h.state,rec,h.selected);
 assert.equal(scheduled,0);
 fake.state='running';
 audio.consumeLiveFrame(h.state,rec,h.selected);
 assert.equal(scheduled,0,'resume must not replay previously consumed cues');
});



test('committed interaction outcomes resolve to distinct registered audible cues',()=>{
 const cases=[
  ['DOOR-1 PRY · FORCED OPEN',undefined,['doors.pry','doors.forced_open']],
  ['DOOR-1 CUT · LATCH DAMAGED',undefined,['doors.cut']],
  ['DOOR-1 BREACH · FORCED OPEN',undefined,['doors.battering_ram','doors.forced_open']],
  ['DOOR-1 PICK · UNLOCKED',undefined,['doors.unlock']],
  ['DOOR-1 WEDGE · SECURED',undefined,['doors.wedge']],
  ['DOOR-1 UNWEDGE · RECOVERED',undefined,['doors.unwedge']],
  ['ROOK OPENED WINDOW',undefined,['doors.window_open']],
  ['ROOK MOVED WINDOW','window-close',['doors.window_close']],
  ['ROOK PUSHED DESK','furniture-push',['impacts.furniture_push']],
  ['ROOK PUSHED GUARD',undefined,['combat.melee']],
  ['ROOK CHALLENGED GUARD',undefined,['people.operator_contact']],
  ['GUARD SURRENDERED AFTER CHALLENGE',undefined,['people.surrender']],
  ['ROOK LOCATION MARKED',undefined,['equipment.location_marked']],
  ['ROOK INSPECTION · CLEAR',undefined,['equipment.inspection_recorded']],
  ['DOOR-1 UTILITY PREPARED',undefined,['equipment.utility_ready']],
  ['DOOR-1 UTILITY COMPLETE',undefined,['doors.breach_charge']],
  ['SMOKE ACTIVE',undefined,['combat.smoke_active']],
  ['FRAG EFFECT COMPLETE',undefined,['combat.frag_effect']],
  ['ROOK KICK RESISTED · CHECK ENTRY SIDE',undefined,[]]
 ];
 const pack=defaultSoundPack();
 for(const [text,action,expected] of cases){
  const actual=liveAudioCuesForEvent(text,action).map(c=>c.id);
  assert.deepEqual(actual,expected,text);
  for(const id of actual){
   assert.equal(SOUND_BY_ID.get(id)?.status,'live',id);
   const settings=packPlaybackSettings(pack,id);
   assert.ok(settings,id);
   const pcm=renderSound(id,settings,8000);
   assert.ok(pcm.some(v=>Math.abs(v)>.001),id);
  }
 }
 for(const id of ['orders.undo','orders.redo'])
  assert.ok(packPlaybackSettings(pack,id),id);
 const muted=normalizeSoundPack({version:1,choices:{'combat.melee':{enabled:false}}});
 assert.equal(packPlaybackSettings(muted,'combat.melee'),null);
});
test('committed semantic event stores a snapshot of its actual source',()=>{
 const s=newSession(0,98),p={x:12,y:34};
 notify(s,'ROOK PUSHED DESK',{action:'furniture-push',p});
 p.x=99;
 assert.deepEqual(s.semanticAudioEvents.at(-1).detail,{action:'furniture-push',p:{x:12,y:34}});
});

test('critical tactical outcomes map to enabled, non-silent procedural cues',()=>{
 const cases=[
  ['impact','GLASS SHATTERED',{},['impacts.glass_break']],
  ['impact','GLASS DOOR SHATTERED',{},['impacts.glass_break']],
  ['wound','ROOK INJURED',{audioAction:'injury'},['combat.injured']],
  ['wound','ROOK HEAVY',{audioAction:'heavy-injury'},['combat.heavy_wound']],
  ['down','ROOK DOWN',{audioAction:'collapse'},['combat.incapacitated','combat.body_fall']],
  ['interaction','RESTRAINED',{action:'suspect-restrained'},['equipment.restraint']],
  ['interaction','CIVILIAN RESTRAINTS REMOVED',{},['equipment.restraint_release']],
  ['interaction','KIT ACCESSED',{audioAction:'medical-start'},['equipment.med_kit']],
  ['interaction','TREATED',{action:'medical-treatment'},['equipment.bandage']],
  ['interaction','DRAGGING',{audioAction:'casualty-drag'},['combat.casualty_drag']],
  ['interaction','CARRYING',{audioAction:'casualty-carry'},['movement.casualty_lift']],
  ['interaction','RELEASED',{action:'capture-target-released'},['movement.casualty_set_down']],
  ['interaction','STARTLED',{audioAction:'civilian-startled'},['people.civilian_gasp']],
  ['interaction','FLEEING',{audioAction:'civilian-panic'},['people.civilian_scream']],
  ['interaction','COMPLIANT',{audioAction:'civilian-compliance'},['people.civilian_compliance']],
  ['interaction','CIVILIAN REASSURED',{},['people.operator_reassure']],
  ['interaction','ESCORT',{action:'civilian-escort'},['people.operator_command']]
 ];
 const pack=defaultSoundPack();
 for(const [kind,text,meta,ids] of cases){
  const action=criticalBattleAudioAction({kind,text,meta});
  assert.ok(action,text);
  assert.deepEqual(liveAudioCuesForEvent(text,action).map(c=>c.id),ids);
  for(const id of ids){
   assert.equal(SOUND_BY_ID.get(id)?.status,'live');
   const settings=packPlaybackSettings(pack,id);
   assert.ok(settings,id);
   const pcm=renderSound(id,settings,8000);
   assert.ok(pcm.every(Number.isFinite)&&pcm.some(v=>Math.abs(v)>.001),id);
  }
 }
 assert.equal(criticalBattleAudioAction({kind:'down',text:'ROOK CONFIRMED DECEASED'}),undefined);
 assert.equal(criticalBattleAudioAction({kind:'impact',text:'GLASS HIT'}),undefined);
});
