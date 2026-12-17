import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,inSight,stepSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {MissionRecorder,applyReplayFrame} from '../src/breach-replay.ts';
import {heldShotPose} from '../src/breach-shot-pose.ts';

const dt=1/60;
const p=(x,y)=>({x,y});
function scene({range=48,confidence=1,watch=false,ally=false}={}){
 const spawn=p(150,110),contact=p(spawn.x+range,spawn.y);
 const site={seed:31061,name:'Engage cadence fixture',layout:'open',training:false,
  rooms:[],roomCount:0,walls:[],doors:[],cover:[],windows:[],entrance:p(140,110),
  spawn:[spawn,p(90,160),p(90,200),p(90,240)],enemies:[contact],enemyHeadings:[0],
  objective:p(300,300),extract:p(100,300),
  bounds:{minX:0,minY:0,maxX:520,maxY:380}};
 const s=newSession(0,undefined,'true-blind','standard','hold',site,
  {forceContext:'military',operationsOpposition:'eastern'});
 const lead=team(s)[0],guard=enemies(s)[0];
 s.phase='running';s.started=true;s.seconds=2;
 for(const actor of team(s).slice(1))actor.firePolicy='hold';
 Object.assign(lead,{p:spawn,priorP:spawn,heading:0,weaponYaw:0,aim:.65,
  fireCd:0,firePolicy:'engage',lastHitAt:-100});
 Object.assign(guard,{p:contact,priorP:contact,heading:0,weaponYaw:0,
  health:100,maxHealth:100,encounterReactionUntil:0});
 lead.awareness.visualProgress[guard.id]=confidence;
 if(watch)lead.aimInstruction={mode:'track',point:p(spawn.x+110,spawn.y+110)};
 if(ally){
  const blocker=team(s)[1];
  blocker.p=p(spawn.x+33,spawn.y);blocker.priorP={...blocker.p};
 }
 return {s,lead,guard};
}
function advance(s,ticks){
 const events=new Map();
 for(let i=0;i<ticks&&s.phase==='running';i++){
  stepSession(s,dt);
  for(const shot of s.shots)events.set(shot.id,{...shot});
 }
 return [...events.values()];
}
test('a confirmed, pre-aimed Engage contact gets the first shot on a clear lane',()=>{
 const {s,lead,guard}=scene();
 try{
  assert.ok(inSight(lead,guard,s));
  assert.ok(!inSight(guard,lead,s));
  const shots=advance(s,8);
  assert.equal(shots[0]?.shooterId,lead.id);
  assert.ok(shots[0].firedAt-2<=dt*2);
 }finally{activateSite(null);}
});
test('a close confirmed contact already at the muzzle can be engaged while retaining WATCH',()=>{
 const {s,lead,guard}=scene({watch:true});
 try{
  assert.ok(inSight(lead,guard,s));
  const watch=structuredClone(lead.aimInstruction);
  const shots=advance(s,8);
  assert.equal(shots[0]?.shooterId,lead.id,
    'a confirmed close threat directly in front should not wait on an off-axis WATCH');
  assert.deepEqual(lead.aimInstruction,watch);
 }finally{activateSite(null);}
});

test('close alignment never grants identification or suppresses ally protection',()=>{
 for(const options of [{confidence:0},{ally:true}]){
  const {s,lead,guard}=scene({watch:true,...options});
  try{
   if(options.confidence===0)assert.equal(inSight(lead,guard,s),false);
   const shots=advance(s,2);
   assert.ok(!shots.some(shot=>shot.shooterId===lead.id));
   if(options.ally)assert.equal(team(s)[1].health,4);
  }finally{activateSite(null);}
 }
});
test('WATCH still owns the wider sector instead of granting longer-range off-axis fire',()=>{
 const {s,lead}=scene({watch:true,range:110});
 try{
  const shots=advance(s,6);
  assert.ok(!shots.some(shot=>shot.shooterId===lead.id));
 }finally{activateSite(null);}
});

test('committed near carbine fire has a quick follow-up and keeps identical replay evidence',t=>{
 const {s,lead}=scene({range:35});
 try{
  lead.skills={...lead.skills,recoilControl:.90,handling:.90};
  const first=advance(s,1).find(shot=>shot.shooterId===lead.id);
  assert.equal(first?.mode,'point');
  assert.ok(lead.fireCd<.24,'close follow-up starts sooner: '+lead.fireCd);
  const recorder=new MissionRecorder();
  recorder.capture(s,true);
  const frame=recorder.at(s.seconds);
  const replay=scene().s;
  applyReplayFrame(replay,frame);
  const replayShot=replay.shots.find(shot=>shot.id===first.id);
  assert.ok(replayShot);
  assert.deepEqual(replayShot.traceEnd,first.traceEnd);
  assert.deepEqual(replayShot.end,first.end);
  const livePose=heldShotPose(first,.095);
  assert.ok(livePose);
  assert.deepEqual(heldShotPose(replayShot,.095),livePose);
  const following=advance(s,18).filter(shot=>shot.shooterId===lead.id&&shot.id!==first.id);
  assert.ok(following.some(shot=>shot.firedAt-first.firedAt<.26),'a second committed round follows');
  t.diagnostic('first round after '+(first.firedAt-2).toFixed(3)+
    ' s; confirmed follow-up after '+(following[0].firedAt-first.firedAt).toFixed(3)+' s');
 }finally{activateSite(null);}
});

test('losing the target during the cooldown never queues a follow-up round',()=>{
 const {s,lead,guard}=scene({range:35});
 try{
  const first=advance(s,1).find(shot=>shot.shooterId===lead.id);
  assert.ok(first);
  guard.surrendered=true;
  const shots=advance(s,35);
  assert.ok(!shots.some(shot=>shot.shooterId===lead.id&&shot.id!==first.id));
 }finally{activateSite(null);}
});
