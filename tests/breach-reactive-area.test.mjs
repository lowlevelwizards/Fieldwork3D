import test from 'node:test';
import assert from 'node:assert/strict';
import {newAwareness,visibleObservation,addObservation} from '../src/breach-awareness.ts';
import {recordReactiveArea,reactiveAreaResponse,consumeReactiveAreaRound,recordReportedReactiveArea,defenderReactiveAreaResponse} from '../src/breach-reactive-area.ts';
import {newSession,team,enemies} from '../src/breach-game.ts';
import {createCombatFiringPipeline} from '../src/breach-firing-pipeline.ts';
const p=(x,y)=>({x,y});

test('simulated incoming fire makes sector evidence, not a hidden target or remote squad alert',()=>{
 const actor={p:p(110,10),awareness:newAwareness()},peer={p:p(104,30),awareness:newAwareness()};
 const blocked={p:p(104,42),awareness:newAwareness()},remote={p:p(7,300),awareness:newAwareness()};
 const origin=p(11,10);
 recordReactiveArea(origin,actor.p,actor,'none',5,[peer],()=>true);
 assert.equal(reactiveAreaResponse(actor.awareness,5,()=>true,true),null);
 recordReactiveArea(origin,actor.p,actor,'near',5,[peer,blocked,remote],(_,to)=>to!==blocked.p);
 const direct=reactiveAreaResponse(actor.awareness,5,()=>true,true);
 assert.equal(direct.cue.source,'incoming');assert.notDeepEqual(direct.cue.point,origin);
 assert.deepEqual(reactiveAreaResponse(peer.awareness,5,()=>true,true).cue.point,direct.cue.point);
 assert.equal(reactiveAreaResponse(blocked.awareness,5,()=>true,true),null);
 assert.equal(reactiveAreaResponse(remote.awareness,5,()=>true,true),null);
 assert.deepEqual(actor.awareness.contacts,{});assert.deepEqual(peer.awareness.visualProgress,{});
 assert.equal(reactiveAreaResponse(actor.awareness,5,()=>false,true),null);
 for(let i=0;i<2;i++)consumeReactiveAreaRound(actor.awareness);
 recordReactiveArea(origin,actor.p,actor,'near',5.2,[],()=>true);
 assert.equal(reactiveAreaResponse(actor.awareness,5.2,()=>true,true),null,'rapid fire cannot refill an active response');
 assert.equal(reactiveAreaResponse(peer.awareness,6.3,()=>true,true),null,'report expires');
});

test('remembered visual cue is short lived and never learned from an anonymous sound',()=>{
 const m=newAwareness();
 addObservation(m,{id:'audio',observerId:'blue',at:5,kind:'footstep',source:'auditory',estimate:p(110,10),uncertainty:14});
 assert.equal(reactiveAreaResponse(m,5.3,()=>true,true),null);
 addObservation(m,visibleObservation('blue','red',p(112,10),6));
 assert.equal(reactiveAreaResponse(m,6.3,()=>true,false),null);
 assert.deepEqual(reactiveAreaResponse(m,6.3,()=>true,true).cue.point,p(112,10));
 assert.equal(reactiveAreaResponse(m,7.4,()=>true,true),null);
});

function scenario(testPolicy='engage',obstacle='none',seedCue=true,observed=()=>false){
 const seed=5671;
 const behindSurface=obstacle==='wall'||obstacle==='door';
 const wall={a:p(206,80),b:p(206,160)};
 const site={seed,name:'CONTACT IN DARK',layout:'open',training:false,rooms:[],roomCount:0,
  walls:obstacle==='wall'?[wall]:[],doors:obstacle==='door'?[{...wall,id:'closed',kind:'hinged',open:false,openFraction:0,openedAt:0}]:[],cover:[],windows:[],entrance:p(100,120),
  spawn:[p(150,120),p(140,168),p(120,245),p(120,290)],
  enemies:[p(behindSurface?218:266,120)],enemyHeadings:[Math.PI],objective:p(400,300),extract:p(110,300),
  bounds:{minX:0,minY:0,maxX:460,maxY:440}};
 const s=newSession(0,undefined,'full-view','standard','hold',site);
 const [lead,peer]=team(s),guard=enemies(s)[0];
 Object.assign(lead,{heading:0,weaponYaw:0,aim:.74,fireCd:0,firePolicy:testPolicy,plan:[],velocity:0,pace:'walk'});
 Object.assign(peer,{heading:-.37,weaponYaw:-.37,aim:.74,fireCd:0,firePolicy:testPolicy,plan:[],velocity:0,pace:'walk'});
 if(obstacle==='friend'){peer.p=p(200,120);peer.priorP={...peer.p};}
 for(const other of team(s).slice(2))other.health=0;
 s.civilians=[];s.phase='running';s.seconds=3;
 const run=createCombatFiringPipeline({team,enemies,inSight:(a,b)=>observed(a,b)||!seedCue&&a===guard&&b===lead,isSeen:()=>false,
  liveVisibility:()=>false,unobstructed:()=>true,beginReload(){},advanceReload(){},
  notify(){},hear(){},battleEvent(){}});
 if(seedCue)recordReactiveArea(guard.p,lead.p,lead,'hit',s.seconds,[peer],()=>true);
 return {s,run,lead,peer,guard};
}
function simulate({run,s},actors){
 for(let tick=0;tick<45;tick++){
  for(const a of actors){a.fireCd=Math.max(0,a.fireCd-1/60);run.fire(s,a,1/60);}
  s.seconds+=1/60;
 }
}
test('actual combat pipeline uses ammo and draws no secret target for two aware operators',()=>{
 const x=scenario(),{lead,peer,s,guard}=x,ammo=lead.magazine+peer.magazine;
 simulate(x,[lead,peer]);
 assert.ok(lead.shots>=1&&lead.shots<=2,lead.engagementStatus?.label);
 assert.ok(peer.shots>=1&&peer.shots<=2,peer.engagementStatus?.label);
 assert.equal(lead.magazine+peer.magazine,ammo-lead.shots-peer.shots);
 assert.ok(s.shots.every(q=>q.targetId===null&&!q.hit));
 assert.equal(guard.health,4);assert.equal(lead.targetId,null);
});
test('HOLD and a teammate in the lane both withhold automatic shots',()=>{
 for(const [policy,wall] of [['hold','wall'],['engage','friend']]){
  const x=scenario(policy,wall),ammo=x.lead.magazine;
  simulate(x,[x.lead]);assert.equal(x.lead.shots,0,policy+' '+wall);
  assert.equal(x.lead.magazine,ammo);
 }
});

test('an enemy shot in the running game seeds return fire without a visibility grant',()=>{
 const x=scenario('return','none',false),{s,guard,lead,peer,run}=x;
 Object.assign(guard,{heading:Math.PI,weaponYaw:Math.PI,aim:.95,stability:1,fireCd:0,
  encounterReactionUntil:0,combatChoice:'engage',pace:'walk',velocity:0});
 for(let tick=0;tick<30&&!guard.shots;tick++){run.fire(s,guard,1/60);s.seconds+=1/60;}
 assert.equal(guard.shots,1);
 assert.ok(reactiveAreaResponse(lead.awareness,s.seconds,()=>true,false),'real hit or near miss is evidence');
 assert.ok(reactiveAreaResponse(peer.awareness,s.seconds,()=>true,false),'nearby ally receives the local cue');
 simulate(x,[lead,peer]);
 assert.ok(lead.shots+peer.shots>0);
 assert.equal(lead.targetId,null);assert.equal(peer.targetId,null);
});

test('defenders can use a local visual report, but not stale or unreliable evidence',()=>{
 const awareness=newAwareness(),a={awareness,personality:'guard',morale:.8,suppression:0,coordinationRole:'watch',coordinationUntil:10};
 recordReportedReactiveArea(awareness,p(240,120),4,52);
 assert.equal(defenderReactiveAreaResponse(a,4.1,()=>true),null);
 recordReportedReactiveArea(awareness,p(240,120),4,38);
 assert.equal(defenderReactiveAreaResponse(a,4.1,()=>true).cue.source,'reported');
 assert.equal(defenderReactiveAreaResponse({...a,morale:.1},4.1,()=>true),null);
 assert.equal(defenderReactiveAreaResponse(a,5.2,()=>true),null);
});

test('recent personal visual evidence allows bounded area shots to hit a closed door or wall, but not anyone behind it',()=>{
 for(const obstacle of ['wall','door']){
  const x=scenario('engage',obstacle),{lead,peer,s,guard}=x;
  addObservation(lead.awareness,visibleObservation(lead.id,guard.id,guard.p,s.seconds-.2));
  simulate(x,[peer]);
  assert.equal(peer.shots,0,'a teammate without personal visual evidence holds at the barrier');
  simulate(x,[lead]);
  const shots=s.shots.filter(q=>q.shooterId===lead.id);
  assert.ok(shots.length>=1&&shots.length<=2,obstacle);
  assert.ok(shots.every(q=>Math.abs(q.end.x-206)<.01&&!q.hit&&q.targetId===null),obstacle);
  assert.ok(s.impactMarks.some(mark=>mark.surfaceRef?.kind===obstacle),obstacle+' impact is attached');
  assert.equal(guard.health,4);
  assert.equal(guard.suppression,0,'stopped shots do not apply pressure behind the surface');
  assert.equal(lead.targetId,null);
 }
 const withoutCue=scenario('engage','wall',false);
 simulate(withoutCue,[withoutCue.lead]);
 assert.equal(withoutCue.lead.shots,0,'a surface alone is not evidence');
});

test('incoming fire and anonymous reports alone do not justify shooting at a solid wall or shut door',()=>{
 for(const obstacle of ['wall','door']){
  const x=scenario('engage',obstacle);
  simulate(x,[x.lead,x.peer]);
  assert.equal(x.lead.shots+x.peer.shots,0,obstacle);
 }
});

test('the running firing pipeline keeps confirmed focus through a one-tick recognition flicker',()=>{
 let seen=true;
 const x=scenario('engage','none',false,(a,b)=>a===x.lead&&b===x.guard&&seen);
 const {s,run,lead,guard}=x;
 guard.health=100;guard.maxHealth=100;
 lead.aim=1;
 run.fire(s,lead,1/60);
 assert.equal(lead.targetId,guard.id);
 const started=lead.shots;
 seen=false;s.seconds+=1/60;lead.fireCd=0;lead.aim=1;
 run.fire(s,lead,1/60);
 assert.equal(lead.targetId,guard.id);
 assert.ok(lead.shots>started,'the normal shot resolver still runs for a brief recognition gap: '+lead.engagementStatus?.label);
 guard.surrendered=true;seen=true;s.seconds+=1/60;lead.fireCd=0;
 const resolved=lead.shots;
 run.fire(s,lead,1/60);
 assert.equal(lead.targetId,null);
 assert.equal(lead.shots,resolved);
});

test('a genuinely shut door pauses a retained contact without resetting its aim or firing',()=>{
 let seen=true;
 const x=scenario('engage','door',false,(a,b)=>a===x.lead&&b===x.guard&&seen);
 const {s,run,lead,guard}=x,door=s.doors[0];
 guard.health=100;
 Object.assign(door,{open:true,openFraction:1});
 run.fire(s,lead,1/60);
 assert.equal(lead.targetId,guard.id);
 const priorAim=lead.aim,shots=lead.shots;
 Object.assign(door,{open:false,openFraction:0});
 seen=false;s.seconds+=1/60;lead.fireCd=0;
 run.fire(s,lead,1/60);
 assert.equal(lead.targetId,guard.id);
 assert.equal(lead.aim,priorAim);
 assert.equal(lead.shots,shots);
 s.seconds+=.30;
 run.fire(s,lead,1/60);
 assert.equal(lead.targetId,null,'sustained loss expires without a new personal sighting');
 assert.equal(lead.shots,shots);
});

test('an observed surrender or visible body of a known contact stops automatic area fire',()=>{
 for(const outcome of ['surrender','down']){
  const x=scenario('engage','none',true,(a,b)=>a===x.lead&&b===x.guard&&outcome==='surrender');
  const {s,lead,guard}=x;
  addObservation(lead.awareness,visibleObservation(lead.id,guard.id,guard.p,s.seconds-.2));
  if(outcome==='surrender')guard.surrendered=true;
  else guard.health=0;
  simulate(x,[lead]);
  assert.equal(lead.shots,0,outcome+' must not be treated as lost contact');
 }
});

test('an unobserved down behind a closed barrier does not invalidate the local cue',()=>{
 const x=scenario('engage','wall'),{s,lead,guard}=x;
 addObservation(lead.awareness,visibleObservation(lead.id,guard.id,guard.p,s.seconds-.2));
 guard.health=0;
 simulate(x,[lead]);
 assert.ok(lead.shots>0,'the concealed state must not leak into fire decisions');
 assert.ok(s.shots.every(shot=>!shot.hit&&shot.targetId===null));
});

test('area fire preserves its own pace without imposing the longer wait on a new direct target',()=>{
 for(const confirm of [false,true]){
  let seen=false;
  const x=scenario('engage','none',true,(a,b)=>a===x.lead&&b===x.guard&&seen);
  const {lead,guard,s,run}=x;
  Object.assign(guard,{health:100,maxHealth:100});
  const tick=()=>{lead.fireCd=Math.max(0,lead.fireCd-1/60);s.seconds+=1/60;run.fire(s,lead,1/60);};
  tick();
  assert.equal(s.shots[0]?.targetId,null,'starts with an area shot');
  const first=s.shots[0].firedAt,physical=lead.fireCd;
  seen=confirm;
  for(let i=0;i<50&&lead.shots<2;i++)tick();
  assert.equal(lead.shots,2);
  const next=s.shots.find(q=>q.firedAt>first&&q.shooterId===lead.id);
  assert.equal(next?.targetId,confirm?guard.id:null);
  const gap=next.firedAt-first;
  assert.ok(gap>=physical-1e-8,'direct confirmation never bypasses the shared base shot delay');
  if(confirm)assert.ok(gap<physical*1.6,gap);
  else assert.ok(gap>=physical*1.6,gap);
 }
});
