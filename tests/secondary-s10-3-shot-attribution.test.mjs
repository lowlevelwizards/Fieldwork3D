import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team} from '../src/breach-game.ts';
import {ReplayBallisticsRecorder} from '../src/breach-replay-ballistics.ts';
import {ReplaySoundTimeline} from '../src/breach-replay-audio.ts';
import {inspectRecordedShot} from '../src/breach-replay-shot-inspector.ts';
import {viewShot} from '../src/breach-after-action-report.ts';

test('S10.3: replay inspector, soundtrack and caliber derive weapon from the fired Glock shot',()=>{
 const s=newSession(),a=team(s)[0];
 const primary=a.weapon;
 s.shots.push({id:1001,shooterId:a.id,targetId:null,
  start:{x:100,y:120},end:{x:180,y:120},age:0,
  firedAt:4.5,hit:false,side:'blue',
  healthBefore:4,healthAfter:4,down:false,
  secondaryWeapon:'glock-g19x',weapon:'glock-g19x'});
 const recorder=new ReplayBallisticsRecorder();
 recorder.capture(s);
 assert.equal(recorder.shots.length,1);
 const shot=recorder.shots[0];
 assert.equal(shot.secondaryWeaponAtFire,'glock-g19x');
 assert.equal(shot.weaponAtFire,primary,'the primary is still saved separately');
 assert.equal(shot.nominalCaliberAtFire,'9×19 mm');
 assert.equal(shot.suppressedAtFire,false);
 const view=inspectRecordedShot(shot,null,true);
 assert.equal(view.weapon,'glock-g19x');
 const debrief=viewShot(shot);
 assert.equal(debrief.weapon,'glock-g19x',
  'after-action contribution records actual 9mm sidearm, not primary');
 assert.equal(debrief.caliber,'9×19 mm');
 assert.equal(debrief.receiver,'glock-g19x');
 const sounds=new ReplaySoundTimeline(recorder.shots,[]);
 assert.equal(sounds.events[0].weapon,'smg','9mm sound bank compatibility only');
 assert.equal(sounds.events[0].secondaryWeapon,'glock-g19x');
 assert.equal(sounds.events[0].suppressed,false);
});


test('WH6 recorded shot attribution does not follow a subsequent equipment change',()=>{
 const s=newSession(),a=team(s)[0];
 const evidence={primaryPlatform:'carbine',physicalId:'mission:test:primary',
  receiver:'historical-receiver',family:'historical-family',suppressed:false,
  posture:'stand',moving:false,velocity:0,turning:0,stability:.8,
  suppression:0,injuryStage:0,recoil:0,range:100,loadedBefore:8,loadedAfter:7};
 s.shots.push({id:1001,shooterId:a.id,targetId:null,weapon:'carbine',
  start:{x:100,y:120},end:{x:180,y:120},age:0,firedAt:4.5,
  hit:false,side:'blue',healthBefore:4,healthAfter:4,down:false,
  ignitionEvidence:evidence});
 a.weapon='shotgun';
 a.primaryFirearmId='replacement';
 const recorder=new ReplayBallisticsRecorder();recorder.capture(s);
 const shot=recorder.shots[0];
 assert.equal(shot.weaponAtFire,'carbine');
 assert.equal(shot.receiverAtFire,'historical-receiver');
 assert.equal(shot.familyAtFire,'historical-family');
 assert.equal(shot.suppressedAtFire,false);
 assert.equal(shot.ignitionEvidence.physicalId,'mission:test:primary');
 assert.equal(shot.ignitionEvidence.loadedBefore-shot.ignitionEvidence.loadedAfter,1);
 evidence.loadedBefore=99;
 assert.equal(shot.ignitionEvidence.loadedBefore,8,'journal must detach from caller-owned evidence');
 recorder.capture(s);assert.equal(recorder.shots.length,1);
});

test('WH7 legacy explicit committed platform takes priority over later equipment',()=>{
 const s=newSession(),a=team(s)[0];a.weapon='shotgun';
 s.shots.push({id:1001,shooterId:a.id,targetId:null,weapon:'carbine',
  start:{x:100,y:120},end:{x:180,y:120},age:0,firedAt:4.5,
  hit:false,side:'blue',healthBefore:4,healthAfter:4,down:false});
 const journal=new ReplayBallisticsRecorder();journal.capture(s);
 const shot=journal.shots[0];
 assert.equal(shot.weaponAtFire,'carbine');
 assert.equal(shot.receiverAtFire,undefined);
 assert.equal(shot.familyAtFire,undefined);
 assert.equal(shot.nominalCaliberAtFire,undefined);
});

test('WH D after-action projection exposes detached historical game state only when recorded',()=>{
 const s=newSession(),a=team(s)[0];
 const event={id:1001,recordedAt:4.5,shooterId:a.id,targetId:null,weapon:'carbine',
  start:{x:100,y:120},end:{x:180,y:120},age:0,hit:false,side:'blue',
  healthBefore:4,healthAfter:4,down:false};
 assert.equal(viewShot(event).ignitionEvidence,undefined);
 const ignitionEvidence={primaryPlatform:'carbine',physicalId:'mission:test:primary',
  suppressed:false,posture:'crouch',moving:false,velocity:0,turning:0,stability:.8,
  suppression:0,injuryStage:0,recoil:0,range:100,loadedBefore:8,loadedAfter:7};
 const historical=viewShot({...event,ignitionEvidence});
 assert.deepEqual(historical.ignitionEvidence,ignitionEvidence);
 assert.ok(Object.isFrozen(historical.ignitionEvidence));
 ignitionEvidence.loadedBefore=99;
 assert.equal(historical.ignitionEvidence.loadedBefore,8);
});

test('WH E journal handles expired effect prefix and no-new-event frames without duplicate records',()=>{
 const s=newSession(),a=team(s)[0],journal=new ReplayBallisticsRecorder();
 const event=id=>({id,recordedAt:id/60,firedAt:id/60,shooterId:a.id,targetId:null,
  weapon:a.weapon,start:{x:0,y:0},end:{x:1,y:1},age:0,hit:false,
  side:'blue',healthBefore:4,healthAfter:4,down:false});
 s.shots=[event(1),event(2),event(3)];journal.capture(s);
 journal.capture(s);
 s.shots=[event(3),event(4),event(5)];journal.capture(s);
 s.shots=[];journal.capture(s);
 s.shots=[event(7),event(8)];journal.capture(s);
 assert.deepEqual(journal.shots.map(s=>s.id),[1,2,3,4,5,7,8]);
 assert.deepEqual(journal.between(4/60,7/60).map(s=>s.id),[4,5,7]);
});

import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
test('WH E replay frames do not alias mutable event evidence',()=>{
 const s=newSession(),a=team(s)[0];
 const evidence={primaryPlatform:'carbine',physicalId:'mission:test:primary',
  suppressed:false,posture:'stand',moving:false,velocity:0,turning:0,stability:.8,
  suppression:0,injuryStage:0,recoil:0,range:100,loadedBefore:8,loadedAfter:7};
 s.shots=[{id:1001,shooterId:a.id,targetId:null,weapon:'carbine',
  start:{x:0,y:0},end:{x:1,y:1},age:0,hit:false,side:'blue',
  healthBefore:4,healthAfter:4,down:false,ignitionEvidence:evidence}];
 const frame=snapshot(s);
 evidence.loadedBefore=99;
 assert.equal(frame.shots[0].ignitionEvidence.loadedBefore,8);
 assert.ok(Object.isFrozen(frame.shots[0].ignitionEvidence));
 const restored=structuredClone(frame);
 applyReplayFrame(s,restored);
 restored.shots[0].ignitionEvidence.loadedBefore=55;
 assert.equal(s.shots[0].ignitionEvidence.loadedBefore,8);
 assert.ok(Object.isFrozen(s.shots[0].ignitionEvidence));
});
