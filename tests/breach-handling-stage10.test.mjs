import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {DisplayClearanceGeometry} from '../src/breach-display-clearance-geometry.ts';
import {resolveHandlingDecision,StableDisplayHandling} from '../src/breach-handling-decision.ts';
import {siteReadyOverhead} from '../src/breach-clearance-overhead.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {ReplayPlaybackController} from '../src/breach-replay-playback-controller.ts';
import {captureReplayArchive,restoreReplayArchive} from '../src/breach-replay-archive.ts';
import {recordedFlashOrigin,heldShotPose} from '../src/breach-shot-pose.ts';
import {RecentMuzzleShotFrameIndex,mostRecentActiveMuzzleShot} from '../src/breach-combat-cues.ts';
import {presentShotEvidence} from '../src/rendering/breach-shot-disclosure.ts';

test('indexed fits match the original exact probe across doors, gear, actors and elevation',()=>{
 const state=newSession(0,97,'full-view','large','hold');
 const world=sessionWorldGeometry(state),geometry=new DisplayClearanceGeometry();
 const doors=state.doors.slice(0,5);
 assert.ok(doors.length>=2);
 for(const door of doors){
  const x=(door.a.x+door.b.x)*.5,z=(door.a.y+door.b.y)*.5;
  for(const fraction of [0,.33,.66,1]){
   door.openFraction=fraction;
   geometry.update(world,state.doors);
   for(const offset of [-17,-5,6,18]){
    const heading=Math.atan2(door.b.y-door.a.y,door.b.x-door.a.x)+Math.PI/2+offset*.06;
    const input={x:x+offset,z:z-13,heading,weaponYaw:heading,weapon:'rifle',aim:0,
     velocity:0,recoil:0,posture:offset>0?'stand':'crouch',handlingIntent:'look',
     ...(offset===6?{secondaryWeapon:'glock-g19-gen3'}:{})};
    const people=offset<0?[{x:x+3,y:z+14,posture:'stand'}]:[];
    const context={view:'display',overhead:siteReadyOverhead(state.site)};
    const args=[input,state.doors,state.coverState,world.walls,people];
    assert.deepEqual(resolveHandlingDecision(...args,{...context,displayGeometry:geometry}),
     resolveHandlingDecision(...args,context));
   }
  }
 }
});

test('steady display choice is reused, but changed door, cover, people, input or action is not',()=>{
 const state=newSession(0,97,'full-view','large','hold');
 const world=sessionWorldGeometry(state),geometry=new DisplayClearanceGeometry();
 const memo=new StableDisplayHandling(),door=state.doors[0];
 const input={x:door.a.x-22,z:door.a.y,heading:0,weaponYaw:0,
  weapon:'carbine',aim:0,velocity:0,recoil:0,posture:'stand',handlingIntent:'look'};
 const people=[{x:input.x+24,y:input.z+5,posture:'stand'}];
 const context={view:'display',displayGeometry:geometry};
 const next=(override={})=>{
  geometry.update(world,state.doors);
  return memo.resolve(input,state.doors,state.coverState,world.walls,people,{...context,...override});
 };
 let last=next();
 assert.equal(next(),last);
 for(const mutate of [
  ()=>{door.openFraction=.52;},
  ()=>{state.objectRevision++;},
  ()=>{people[0].posture='crouch';},
  ()=>{people[0].x+=.01;},
  ()=>{input.weaponYaw+=.001;},
 ]){
  mutate();
  const newChoice=next();
  assert.notEqual(last,newChoice);
  assert.deepEqual(newChoice,resolveHandlingDecision(input,state.doors,state.coverState,world.walls,people,context));
  assert.equal(next(),newChoice);
  last=newChoice;
 }
 assert.equal(next({action:'busy-hands'}).validFiringAngle,false);
 assert.notEqual(next(),last);
});

const transport={director:false,videoActive:false,tempoEdits:[]};
test('exact friendly muzzle cue survives pause, speed, rewind and archive; no early hostile or outcome',()=>{
 const state=newSession(0,23),r=new MissionRecorder();
 const blue=state.operators.find(a=>a.side==='blue'),red=state.operators.find(a=>a.side==='red');
 r.capture(state,true);
 state.seconds=1/60;
 const shot={id:1,weapon:blue.weapon,shooterId:blue.id,targetId:red.id,side:'blue',
  start:{x:blue.p.x+18,y:blue.p.y},end:{...red.p},muzzleHeight:29.75,
  firedAt:state.seconds,age:0,shotYaw:.17,rayPitch:-.1,hit:true,healthBefore:4,healthAfter:3,down:false};
 const archiveOrigin={x:shot.start.x,y:29.75,z:shot.start.y};
 state.shots.push(shot,{...shot,id:2,shooterId:red.id,side:'red'});
 r.capture(state);
 state.seconds=.05;red.health--;
 state.shots.forEach(s=>{s.age=.05-s.firedAt;});
 r.capture(state,true);
 const archive=captureReplayArchive(r,'stage10',123);
 const film=restoreReplayArchive(JSON.parse(JSON.stringify(archive)));
 const view=newSession(0,23),playback=new ReplayPlaybackController();
 const seek=t=>{playback.seek(t,film.duration);return playback.applyRecordedFrame(film,view);};
 assert.equal(seek(.01).presentation.friendlyShotCues,undefined);
 const before=seek(.025);
 const [cue]=before.presentation.friendlyShotCues;
 assert.deepEqual(before.presentation.friendlyShotCues.map(s=>s.id),[1]);
 assert.equal(before.shots.length,0,'no unrecorded effect or impact in Session history');
 assert.equal(view.shots.length,0);
 assert.equal(view.operators.find(a=>a.id===red.id).health,r.frames[0].actors.find(a=>a.id===red.id).health);
 assert.deepEqual(before.knowledge,r.frames[0].knowledge);
 assert.deepEqual(recordedFlashOrigin(cue),archiveOrigin);
 const frameIndex=new RecentMuzzleShotFrameIndex();
 frameIndex.rebuild(view.shots,before.presentation.friendlyShotCues);
 const shown=mostRecentActiveMuzzleShot(frameIndex.forShooter(blue.id),blue.id,blue.weapon,null,
  s=>presentShotEvidence(view,s,false,false,()=>false).flash);
 assert.equal(shown,cue);
 assert.equal(presentShotEvidence(view,cue,true,true).flash,false,'personal mode cannot infer a flash');
 const held=heldShotPose(shown,.095);
 assert.deepEqual({x:held.x,y:held.y,z:held.z},archiveOrigin);
 playback.pause();
 assert.equal(playback.advanceAndApply(.1,film,view,transport),null);
 for(const rate of [.25,2.5,4]){
  assert.ok(playback.setSpeed(rate));playback.effectiveRate=rate;
  const exact=seek(0);
  assert.equal(exact.presentation.friendlyShotCues,undefined);
  playback.play();
  const advanced=playback.advanceAndApply(.025/rate,film,view,transport);
  assert.deepEqual(recordedFlashOrigin(advanced.frame.presentation.friendlyShotCues[0]),archiveOrigin);
 }
 assert.equal(seek(.05).presentation.friendlyShotCues,undefined,'world frame now owns the shot');
 assert.deepEqual(recordedFlashOrigin(view.shots[0]),archiveOrigin);
 assert.deepEqual(seek(.025).presentation.friendlyShotCues,[cue]);
 // Earlier compatible archive omitted ignition height/angle/time and
 // relies on the original sampled shot and rig-socket fallback.
 for(const s of [...archive.shots,...archive.frames.flatMap(f=>f.shots)]){
  delete s.muzzleHeight;delete s.firedAt;delete s.rayPitch;delete s.shotYaw;
 }
 const old=restoreReplayArchive(archive);
 assert.equal(old.sample(.025).presentation.friendlyShotCues,undefined);
 assert.equal(old.sample(.05).shots.length,2);
 assert.equal(recordedFlashOrigin(old.sample(.05).shots[0]),undefined);
});
