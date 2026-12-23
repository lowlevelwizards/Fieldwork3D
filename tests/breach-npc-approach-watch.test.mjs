import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,inSight,stepSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {directionalCoverFrom} from '../src/breach-cover-direction.ts';
import {advanceActorSightProgress,geometricallyVisible} from '../src/breach-visual-acquisition.ts';
import {npcAttentionHeading} from '../src/breach-order-lifecycle.ts';
const p=(x,y)=>({x,y});
const dt=1/60;

function scene(withCover=true,closed=true){
 const door={id:'watched-door',a:p(230,96),b:p(230,144),open:!closed,openedAt:0};
 const site={seed:31063,name:'Guard approach fixture',layout:'open',training:false,
  rooms:[],roomCount:0,walls:[{a:p(230,0),b:door.a},{a:door.b,b:p(230,380)}],
  doors:[door],cover:withCover?[{x:155,y:114,w:32,h:20,low:true,topHeight:22},
    {x:145,y:86,w:28,h:15,low:true}]:[],
  windows:[],entrance:p(345,120),spawn:[p(335,120),p(350,175),p(350,216),p(350,251)],
  enemies:[p(110,143)],enemyHeadings:[0],objective:p(370,290),extract:p(390,350),
  bounds:{minX:0,minY:0,maxX:520,maxY:380}};
 const s=newSession(0,undefined,'true-blind','standard','hold',site,
   {forceContext:'military',operationsOpposition:'eastern'});
 const guard=enemies(s)[0],lead=team(s)[0];
 s.phase='running';s.started=true;s.seconds=2;
 for(const actor of team(s))actor.firePolicy='hold';
 Object.assign(guard,{heading:0,weaponYaw:0,personality:'guard',
  encounterRole:'sentry',encounterReadiness:'attentive',encounterActivity:'watching',
  lastReportAt:s.seconds,encounterReactionUntil:0,fireCd:0});
 return {s,guard,lead};
}
function tick(s,n){for(let i=0;i<n;i++)stepSession(s,dt);}
test('an actual audible alarm makes a sentry take reachable cover and watch the approach',()=>{
 const {s,guard,lead}=scene();
 try{
  const start={...guard.p};
  s.noise.push({id:9001,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,1);
  assert.equal(guard.alert,'cover');
  assert.ok(guard.watch.x<230&&guard.watch.x>210,'focus on the visible side of the closed door');
  assert.ok(guard.defense&&directionalCoverFrom(guard.watch,guard.defense,s.site.cover).crouched);
  assert.ok(!inSight(guard,lead,s));
  tick(s,135);
  assert.ok(Math.hypot(guard.p.x-start.x,guard.p.y-start.y)>8);
  assert.ok(npcAttentionHeading(s,guard)!==null);
  assert.equal(guard.posture,'stand','does not hide below the watched lane');
  assert.ok(!inSight(guard,lead,s));
  assert.equal(guard.shots,0);
  Object.assign(s.doors[0],{open:true,openFraction:1,pushTarget:1,openedAt:s.seconds});
  tick(s,65);
  assert.ok(guard.shots>0,'normal shot checks resume on real visible contact');
 }finally{activateSite(null);}
});
test('without cover the sentry holds its position rather than crossing the doorway',()=>{
 const {s,guard}=scene(false);
 try{
  const start={...guard.p};
  s.noise.push({id:9001,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,75);
  assert.equal(guard.alert,'cover');
  assert.equal(guard.defense,null);
  assert.deepEqual(guard.p,start);
  assert.ok(npcAttentionHeading(s,guard)!==null);
 }finally{activateSite(null);}
});
function recognition(watching,bearing){
 const {s,guard,lead}=scene(false,false);
 try{
  const contact=p(guard.p.x+64*Math.cos(bearing),guard.p.y+64*Math.sin(bearing));
  Object.assign(lead,{p:contact,priorP:contact,heading:bearing,weaponYaw:bearing});
  guard.alert=watching?'cover':'idle';
  guard.lastNoiseAt=s.seconds;
  guard.watch=p(212,guard.p.y);
  // Keep the exact same readiness, facing, lighting and opponent for both cases.
  guard.encounterActivity='idle';
  const start=s.seconds;
  for(let i=0;i<45;i++){
   s.seconds+=dt;
   advanceActorSightProgress(s,dt,geometricallyVisible);
   if(inSight(guard,lead,s))return s.seconds-start;
  }
  return Infinity;
 }finally{activateSite(null);}
}
test('a settled enemy WATCH confirms new contact sooner only in its covered sector',t=>{
 const idle=recognition(false,0),watch=recognition(true,0);
 t.diagnostic(JSON.stringify({idle,watch}));
 assert.ok(Number.isFinite(watch)&&watch<idle);
 assert.equal(recognition(true,.76),recognition(false,.76));
});

import {enableNpcJobTrace,readNpcJobTrace} from '../src/breach-npc-activity-diagnostics.ts';
test('repeated local alarm retains a physically settled watch and records its outcome',()=>{
 const {s,guard}=scene(false);
 try{
  enableNpcJobTrace(s);
  const start={...guard.p};
  s.noise.push({id:9010,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,75);
  assert.equal(guard.intent.kind,'hold');
  assert.equal(guard.intent.outcome,'completed');
  const chosen=guard.intent.chosenAt,watch={...guard.watch};
  s.noise.push({id:9011,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,75);
  assert.equal(guard.intent.chosenAt,chosen);
  assert.deepEqual(guard.watch,watch);
  assert.deepEqual(guard.p,start);
  assert.equal(guard.shots,0);
  const trace=readNpcJobTrace(s).filter(row=>row.actorId===guard.id&&row.job.kind==='hold');
  assert.deepEqual(trace.map(row=>row.event),['chosen','first-action','settled','outcome']);
 }finally{activateSite(null);}
});

import {interpretSound,soundResponse} from '../src/breach-sound-evidence.ts';
test('quiet and faint local cues do not become an investigation or a shot',()=>{
 const {s,guard}=scene(false);
 try{
  enableNpcJobTrace(s);
  // Settle on the authored post before hearing an ambiguous sound.
  guard.watch=p(110,45);guard.encounterReadiness='relaxed';
  tick(s,75);
  const start={...guard.p},watch={...guard.watch};
  const noise={id:9020,p:p(160,180),radius:100,time:s.seconds,kind:'footstep'};
  const evidence=interpretSound(noise,guard.id,guard.p,s.doors,s.site.walls,s.windows);
  assert.equal(soundResponse('footstep',evidence?.intensity??0),'orient');
  s.noise.push(noise);
  tick(s,1);
  assert.equal(guard.intent.kind,'orient');
  tick(s,100);
  assert.equal(guard.intent.kind,'routine');
  assert.deepEqual(guard.watch,watch);
  assert.deepEqual(guard.p,start);
  assert.equal(guard.shots,0);
  assert.ok(readNpcJobTrace(s).some(row=>row.job.kind==='orient'&&row.event==='outcome'&&row.job.outcome==='completed'));
 }finally{activateSite(null);}
});

import {requestNpcWithdrawal,commitNpcJob} from '../src/breach-ai-task-state.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
test('a flashed NPC does not replace its current job until the physical pause ends',()=>{
 const {s,guard}=scene(false);
 try{
  enableNpcJobTrace(s);
  tick(s,1);
  const job=guard.intent,watch={...guard.watch};
  guard.flashUntil=s.seconds+.5;
  s.noise.push({id:9030,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,10);
  assert.equal(guard.intent,job);
  assert.deepEqual(guard.watch,watch);
  assert.equal(guard.velocity,0);
  tick(s,70);
  assert.equal(guard.intent.kind,'hold');
  assert.equal(guard.intent.outcome,'completed');
  assert.equal(guard.shots,0);
 }finally{activateSite(null);}
});
test('a weaker later sound cannot erase a pending alarm during the physical pause',()=>{
 const {s,guard}=scene(false);
 try{
  tick(s,1);
  guard.encounterReadiness='relaxed';
  guard.flashUntil=s.seconds+.5;
  s.noise.push({id:9040,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,4);
  assert.equal(guard.pendingNpcSound?.id,9040);
  s.noise.push({id:9041,p:p(160,180),radius:100,time:s.seconds,kind:'footstep'});
  tick(s,4);
  assert.equal(guard.pendingNpcSound?.id,9040);
  tick(s,70);
  assert.equal(guard.intent.kind,'hold');
  assert.equal(guard.intent.outcome,'completed');
 }finally{activateSite(null);}
});
test('withdrawal request does not change job or route before the controller runs',()=>{
 const {s,guard}=scene();
 try{
  tick(s,1);
  const job=guard.intent,nav=guard.nav,watch=guard.watch;
  assert.equal(requestNpcWithdrawal(guard,p(250,120),s.seconds,'challenge'),true);
  assert.equal(guard.intent,job);assert.equal(guard.nav,nav);assert.equal(guard.watch,watch);
  assert.equal(guard.retreatPoint,null);
  tick(s,1);
  assert.equal(guard.pendingNpcWithdrawal,undefined);
  // A shelter is either physically chosen or rejected on the existing cooldown.
  assert.ok(guard.intent?.kind==='withdraw'||guard.withdrawRetryAt>s.seconds);
 }finally{activateSite(null);}
});
test('invalid cover destination fails cleanly with a bounded retry and holding fallback',()=>{
 const {s,guard}=scene(false);
 try{
  enableNpcJobTrace(s);
  guard.alert='cover';guard.contacted=true;guard.contact=p(250,120);guard.heard=p(250,120);
  guard.watch=p(216,120);guard.lastNoiseAt=s.seconds;
  guard.defense=p(-900,-900);guard.defenseUntil=s.seconds+4;guard.nav=[];
  commitNpcJob(s,guard,'hold','test invalid cover');
  tick(s,95);
  const events=readNpcJobTrace(s).filter(row=>row.actorId===guard.id);
  assert.ok(events.some(row=>row.event==='outcome'&&row.job.outcome==='failed'));
  assert.equal(events.filter(row=>row.event==='route-retry').length,1);
  assert.equal(guard.defense,null);assert.equal(guard.intent.kind,'hold');
  assert.ok(guard.p.x<230);assert.equal(guard.shots,0);
 }finally{activateSite(null);}
});
test('physical downing interrupts a committed NPC task and replay restores visible heading and door state',()=>{
 const {s,guard}=scene(true);
 try{
  enableNpcJobTrace(s);
  s.noise.push({id:9040,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  tick(s,8);
  const frame=snapshot(s),before={p:{...guard.p},heading:guard.heading,open:s.doors[0].open};
  assert.equal(guard.intent.kind,'hold');
  guard.health=0;tick(s,1);
  assert.ok(readNpcJobTrace(s).some(row=>row.actorId===guard.id&&row.job.outcome==='interrupted'&&row.job.outcomeReason==='incapacitated'));
  applyReplayFrame(s,frame);
  assert.deepEqual(guard.p,before.p);assert.equal(guard.heading,before.heading);assert.equal(s.doors[0].open,before.open);
 }finally{activateSite(null);}
});

test('a physical interruption releases a held door and ends its job exactly once',()=>{
 const {s,guard}=scene(false);
 try{
  enableNpcJobTrace(s);
  const door=s.doors[0];
  // Install the same lease that the existing door interaction commits.
  guard.p=p(205,120);guard.priorP={...guard.p};
  door.heldBy=guard.id;
  guard.enemyDoorReaction={doorId:door.id,kind:'brace',until:s.seconds+2,point:p(230,120)};
  guard.alert='cover';guard.watch=p(230,120);guard.contacted=true;
  commitNpcJob(s,guard,'hold','door brace');
  guard.flashUntil=s.seconds+.5;tick(s,1);
  assert.equal(door.heldBy,null);
  assert.equal(guard.enemyDoorReaction,undefined);
  tick(s,45);
  const outcomes=readNpcJobTrace(s).filter(row=>row.event==='outcome'&&row.job.reason==='door brace');
  assert.equal(outcomes.length,1);assert.equal(outcomes[0].job.outcome,'interrupted');
 }finally{activateSite(null);}
});
