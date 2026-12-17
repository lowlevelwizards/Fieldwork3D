import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies} from '../src/breach-game.ts';
import {createCombatFiringPipeline} from '../src/breach-firing-pipeline.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialSecondaryEquipment,secondaryRoundTotal}
 from '../src/secondary-equipment.ts';
import {initialSecondarySwitch,requestSecondarySwitch,advanceSecondarySwitch}
 from '../src/secondary-switching.ts';

function fixture(friendInLane=false){
 const s=newSession(),a=team(s)[0],target=enemies(s)[0];
 assert.ok(target,'tactical fixture requires a hostile actor');
 a.p={x:150,y:270};target.p={x:210,y:270};
 a.heading=0;a.weaponYaw=0;a.aim=.98;a.fireCd=0;
 a.stability=1;a.recoil=0;a.firePolicy='engage';
 a.plan=[];a.pace='walk';a.velocity=0;
 a.lastHitAt=-100;a.flashUntil=-100;
 target.health=4;target.posture='stand';
 for(const other of s.operators){
  if(other===a||other===target)continue;
  if(friendInLane&&other.side==='blue'){
   other.p={x:184,y:270};other.health=4;friendInLane=false;
  }else other.health=0;
 }
 s.civilians=[];s.doors=[];s.phase='running';
 const kit=initialSecondaryEquipment(a.id,'glock-g19x');
 a.equipment={...initialEquipmentLoadout(),secondary:kit};
 let selection=requestSecondarySwitch(initialSecondarySwitch(),'secondary',kit).state;
 for(let i=0;i<60;i++)selection=advanceSecondarySwitch(selection,1/60,kit);
 a.secondarySwitch=selection;
 const run=createCombatFiringPipeline({team,enemies,
  inSight:(observer,enemy)=>observer===a&&enemy===target&&target.health>0,
  isSeen:()=>true,liveVisibility:()=>true,unobstructed:()=>true,
  beginReload(){throw Error('never reload primary while pistol drawn')},
  advanceReload(){throw Error('never advance primary reload')},
  notify(){},hear(){},battleEvent(){}});
 return {s,a,target,kit,run};
}
function attempt({s,a,run},ticks=120){
 for(let i=0;i<ticks;i++){
  run.fire(s,a,1/60);
  if(s.shots.some(shot=>shot.shooterId===a.id))break;
  s.seconds+=1/60;
 }
}
test('S7: actually fired 9mm goes through shared combat resolver, never consumes primary ammo',()=>{
 const x=fixture(),{s,a,kit}=x;
 const rifle={mag:a.magazine,res:a.reserve,serial:a.insertedMagazineId};
 const total=secondaryRoundTotal(kit);
 attempt(x);
 const shots=s.shots.filter(y=>y.shooterId===a.id);
 assert.ok(shots.length>=1,'clear visible contact should authorize a real 9mm shot');
 assert.equal(shots[0].secondaryWeapon,'glock-g19x');
 assert.equal(shots[0].weapon,'glock-g19x');
 assert.equal(a.equipment.secondary.loadedRounds,kit.loadedRounds-shots.length);
 assert.equal(secondaryRoundTotal(a.equipment.secondary),total-shots.length);
 assert.equal(a.magazine,rifle.mag);
 assert.equal(a.reserve,rifle.res);
 assert.equal(a.insertedMagazineId,rifle.serial);
 const evidence=shots[0].ignitionEvidence;
 assert.ok(evidence,'committed production shot has historical evidence');
 assert.equal(evidence.loadedBefore,kit.loadedRounds);
 assert.equal(evidence.loadedAfter,a.equipment.secondary.loadedRounds);
 assert.equal(evidence.physicalId,'mission:'+a.id+':secondary');
 assert.ok(Object.isFrozen(evidence));
 assert.ok(s.casings.some(c=>c.secondaryWeapon==='glock-g19x'));
});
test('S7: teammate occupying exact outgoing pistol corridor vetoes any shot and round loss',()=>{
 const x=fixture(true),{s,a,kit}=x;
 const primary=a.magazine;
 attempt(x,60);
 assert.equal(s.shots.some(shot=>shot.shooterId===a.id),false);
 assert.equal(a.equipment.secondary.loadedRounds,kit.loadedRounds);
 assert.equal(a.magazine,primary);
});

// ERR follow-up: reproduce the actual firing pipeline, not just the switch motor.
function quietContact(x){
 const {s,a,target}=x;
 s.seconds=10;s.manualCloseout=true;
 a.suppression=0;a.lastHitAt=-100;
 target.lastShotAt=-100;target.targetId=null;target.combatChoice='hold';
 target.aim=0;target.surrendered=false;
 return x;
}
function holsteredPatrol(x){
 const {a}=x;
 a.equipment={...a.equipment,slots:{...a.equipment.slots,primary:'primary-none'}};
 a.secondarySwitch=initialSecondarySwitch(false,true);
 a.magazine=0;a.reserve=0;a.aim=0;
 return x;
}
test('ERR: ENGAGE on quiet visible game contact draws issued patrol sidearm and produces a shot',()=>{
 const x=holsteredPatrol(quietContact(fixture()));
 attempt(x,120);
 assert.equal(x.a.secondarySwitch.active,'secondary');
 assert.ok(x.s.shots.some(shot=>shot.shooterId===x.a.id));
 assert.equal(x.a.magazine,0);
});
test('ERR: ENGAGE does not inherit RETURN FIRE restriction from CHALLENGE',()=>{
 const x=quietContact(fixture());
 x.a.plan=[{id:1,kind:'interact',interaction:'challenge-suspect',objectId:'suspect:'+x.target.id,p:{...x.a.p}}];
 attempt(x,60);
 assert.ok(x.s.shots.some(shot=>shot.shooterId===x.a.id));
});
test('ERR: defensive and hold policies do not draw on quiet contacts; surrendered targets remain excluded',()=>{
 for(const policy of ['return','hold','engage']){
  const x=holsteredPatrol(quietContact(fixture()));
  x.a.firePolicy=policy;
  if(policy==='engage')x.target.surrendered=true;
  attempt(x,120);
  assert.equal(x.a.secondarySwitch.active,'holstered',policy);
  assert.equal(x.s.shots.some(shot=>shot.shooterId===x.a.id),false,policy);
 }
});

import {ReplayBallisticsRecorder} from '../src/breach-replay-ballistics.ts';
test('WH6 production firing fixture produces repeatable replay evidence',()=>{
 const capture=()=>{
  const x=fixture();
  attempt(x);
  const recorder=new ReplayBallisticsRecorder();recorder.capture(x.s);
  assert.ok(recorder.shots.length>0);
  const shot=recorder.shots[0],evidence=shot.ignitionEvidence;
  assert.ok(evidence);
  assert.equal(evidence.loadedBefore-evidence.loadedAfter,1);
  assert.notEqual(evidence,x.s.shots[0].ignitionEvidence);
  assert.ok(Object.isFrozen(evidence));
  const prior=JSON.stringify(evidence);
  x.a.magazine=0;x.a.posture='crouch';x.a.injuryStage=2;
  recorder.capture(x.s);
  assert.equal(JSON.stringify(recorder.shots[0].ignitionEvidence),prior);
  return recorder.shots;
 };
 assert.deepEqual(capture(),capture());
});
test('WH6 unavailable grounded primary never creates committed shot evidence',()=>{
 const x=fixture(),{s,a}=x;
 a.secondarySwitch=initialSecondarySwitch();
 a.groundedPrimaryId=101;
 const loaded=a.magazine;
 attempt(x,60);
 assert.equal(s.shots.length,0);
 assert.equal(a.magazine,loaded);
});

test('G1: pistol and carbine tracers preserve committed yaw without moving the hit marker',()=>{
 for(const platform of ['pistol','carbine']){
  const x=fixture();
  if(platform==='carbine'){
   x.a.weapon='carbine';
   x.a.secondarySwitch=initialSecondarySwitch();
  }
  attempt(x);
  const shot=x.s.shots.find(y=>y.shooterId===x.a.id);
  assert.ok(shot?.hit,`${platform}: controlled fixture must hit`);
  assert.ok(shot.traceEnd,`${platform}: committed hit has a tracer endpoint`);
  assert.deepEqual(shot.end,x.target.p,'outcome marker remains on actor');
  const dx=shot.traceEnd.x-shot.start.x,dy=shot.traceEnd.y-shot.start.y;
  assert.ok(Math.hypot(dx,dy)>1);
  assert.ok(Math.abs(dx*Math.sin(shot.shotYaw)-dy*Math.cos(shot.shotYaw))<1e-9);
  assert.ok(Math.hypot(shot.end.x-shot.traceEnd.x,shot.end.y-shot.traceEnd.y)>.01,
   'fixture must exercise an off-center hit');
  const journal=new ReplayBallisticsRecorder();
  journal.capture(x.s);
  assert.deepEqual(journal.shots[0].traceEnd,shot.traceEnd);
  assert.notEqual(journal.shots[0].traceEnd,shot.traceEnd);
 }
});
