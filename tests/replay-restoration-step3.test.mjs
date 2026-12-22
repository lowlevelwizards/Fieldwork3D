import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team} from '../src/breach-game.ts';
import {MissionRecorder,applyReplayFrame,snapshot} from '../src/breach-replay.ts';
import {ReplayPlaybackController} from '../src/breach-replay-playback-controller.ts';
import {actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {resolvedStaticLighting} from '../src/equipment-lighting-program-cache.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {intelSnapshot} from '../src/breach-intel.ts';
import {recordedReplayKnowledge} from '../src/breach-replay-visibility.ts';
const session=()=>newSession(0,78220,'floor-plan','medium','clear',undefined,{},8);
function fixture(){
 const s=session(),rec=new MissionRecorder(),a=team(s)[0];
 a.equipment=initialEquipmentLoadout();
 for(const actor of s.operators)actor.weaponLightOn=false;
 s.seconds=1;s.seenGround=new Set(['2,3','4,5']);
 rec.capture(s,true);
 s.seconds=1.05;rec.capture(s,true);
 // Same world revision, different actual historical content. This tests
 // independent imported keyframes rather than trusting revision equality.
 const future=structuredClone(rec.frames[1]);future.t=1.1;
 future.coverState[0].x+=40;
 future.doors[0].open=true;future.doors[0].openFraction=1;
 future.sitePower.circuits['mains:0']=!future.sitePower.circuits['mains:0'];
 if(future.windows.length)future.windows[0].x+=1;
 future.actors[0].equipmentBase={...setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-web-light')};
 future.actors[0].p.x+=5;future.actors[0].weaponLightOn=true;
 future.seenGround=['2,3','99,99'];future.intel.rooms.push('new-room');
 rec.frames.push(future);
 return {s,rec};
}
function view(s){
 return {time:s.seconds,actors:s.operators.map(a=>({id:a.id,p:a.p,equipment:a.equipment,
  light:a.weaponLightOn,unifiedCarry:a.unifiedCarry})),cover:s.coverState,doors:s.doors,windows:s.windows,
  power:s.sitePower,ground:[...s.seenGround],intel:intelSnapshot(s.intel),known:[...s.known],
  knowledge:recordedReplayKnowledge(s),lighting:[...actorLightingLevels(s)],
  blockers:resolvedStaticLighting(s).geometry.blockers};
}
test('real playback reuses unchanged world, kit, fog and lighting through subframes',()=>{
 const {rec}=fixture(),s=session(),p=new ReplayPlaybackController();
 p.seek(1,rec.duration);p.applyRecordedFrame(rec,s);
 const equipment=team(s)[0].equipment,power=s.sitePower,windows=s.windows,doors=s.doors,
  cover=s.coverState[0],ground=s.seenGround,intel=s.intel,lighting=actorLightingLevels(s),
  geometry=sessionWorldGeometry(s),revision=geometry.revision,staticLight=resolvedStaticLighting(s);
 // All times below remain inside the same existing eight-Hz lighting bucket.
 for(const time of [1,1.0125,1.025,1.04,1.0125]){
  p.seek(time,rec.duration);p.applyRecordedFrame(rec,s);
  assert.equal(team(s)[0].equipment,equipment);assert.equal(s.sitePower,power);
  assert.equal(s.windows,windows);assert.equal(s.doors,doors);assert.equal(s.coverState[0],cover);
  assert.equal(s.seenGround,ground);assert.equal(s.intel,intel);assert.equal(geometry.revision,revision);
  assert.equal(actorLightingLevels(s),lighting);assert.equal(resolvedStaticLighting(s),staticLight);
 }
 // Archived data never aliases restored mutable world state.
 assert.notEqual(s.coverState[0],rec.frames[0].coverState[0]);
 assert.notEqual(s.sitePower,rec.frames[0].sitePower);
 assert.notEqual(team(s)[0].equipment,rec.frames[0].actors[0].equipmentBase);
});
test('forward, backward, mid-door interpolation and equal-revision changes match full restoration',()=>{
 const {rec}=fixture(),s=session(),reference=session(),p=new ReplayPlaybackController();
 const frozen=JSON.stringify(rec.frames);
 for(const time of [1,1.075,1.1,1.1,1.025,1.1,1,1.05]){
  p.seek(time,rec.duration);const frame=p.applyRecordedFrame(rec,s);
  applyReplayFrame(reference,frame);
  assert.deepEqual(view(s),view(reference),`different replay at ${time}`);
 }
 assert.equal(JSON.stringify(rec.frames),frozen);
 // Reset makes reuse ineligible, e.g. returning from another recording.
 const before=s.sitePower;p.reset();p.seek(1,rec.duration);p.applyRecordedFrame(rec,s);
 assert.notEqual(s.sitePower,before);
});
test('legacy frames and switching recording/session preserve independent historical state',()=>{
 const {rec}=fixture(),s=session(),other=session(),p=new ReplayPlaybackController();
 const legacy=new MissionRecorder();
 legacy.frames.push({...rec.frames[0],sitePower:undefined,actors:rec.frames[0].actors.map(a=>({...a,equipmentBase:undefined}))});
 p.seek(1.1,rec.duration);p.applyRecordedFrame(rec,s);
 const changed=s.sitePower;
 p.seek(1,legacy.duration);p.applyRecordedFrame(legacy,s);
 assert.notEqual(s.sitePower,changed);assert.equal(s.sitePower.revision,0);
 const legacyPower=s.sitePower;p.applyRecordedFrame(legacy,s);assert.equal(s.sitePower,legacyPower);
 p.applyRecordedFrame(legacy,other);assert.notEqual(other.sitePower,s.sitePower);
 // Direct restoration remains defensive even when a frame object repeats.
 other.sitePower.circuits['mains:0']=false;
 applyReplayFrame(other,legacy.frames[0]);assert.equal(other.sitePower.circuits['mains:0'],true);
});
test('cover-only change invalidates optical blockers at the same recorded revision',()=>{
 const {rec}=fixture(),s=session(),p=new ReplayPlaybackController();
 const first=rec.frames[0],changed=structuredClone(first);
 changed.t=first.t+.05;changed.coverState[0].x+=40;
 rec.frames.splice(1,rec.frames.length-1,changed);
 p.seek(first.t,rec.duration);p.applyRecordedFrame(rec,s);
 const before=resolvedStaticLighting(s),rev=sessionWorldGeometry(s).revision,windows=s.windows;
 p.seek(changed.t,rec.duration);p.applyRecordedFrame(rec,s);
 assert.equal(s.objectRevision,first.objectRevision);assert.equal(s.windows,windows);
 assert.notEqual(resolvedStaticLighting(s).geometry,before.geometry);
 assert.ok(sessionWorldGeometry(s).revision>rev);
 const direct=session();applyReplayFrame(direct,changed);
 assert.deepEqual(resolvedStaticLighting(s).geometry.blockers,resolvedStaticLighting(direct).geometry.blockers);
 p.seek(first.t,rec.duration);p.applyRecordedFrame(rec,s);
 assert.deepEqual(resolvedStaticLighting(s).geometry.blockers,before.geometry.blockers);
});
