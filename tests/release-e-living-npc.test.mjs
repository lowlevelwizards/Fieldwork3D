import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,enemies} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';
import {enableNpcActivityDiagnostics,readNpcActivityDiagnostics,noteNpcActivity,noteNpcElectiveWork} from '../src/breach-npc-activity-diagnostics.ts';
import {routineFailurePause} from '../src/breach-ai-routine-dwell.ts';
import {retireNpcAmbientRoute} from '../src/breach-npc-routine-state.ts';
import {issueNpcAmbientLight,updateNpcAmbientLight} from '../src/breach-npc-ambient-light.ts';
import {headlampFitted,effectiveOperatorLightKind,operatorLightEmitting} from '../src/equipment-weapon-light-operations.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {npcIdentity} from '../src/breach-ai-identity.ts';
import {idleLifeAt,armedPrecontactStyle} from '../src/breach-idle-life.ts';
import {AiWorkScheduler} from '../src/breach-ai-work-scheduler.ts';
import {assignEncounterRoutines} from '../src/worldgen/encounter-routines.ts';
const pt=(x,y)=>({x,y});
test('E0 diagnostics are opt-in, count transitions and keep intentional dwell distinct from failures',()=>{
 const s={seconds:4},a={id:'npc'};
 noteNpcActivity(s,a,'dwell');assert.deepEqual(readNpcActivityDiagnostics(s),[]);
 enableNpcActivityDiagnostics(s);
 noteNpcActivity(s,a,'dwell');s.seconds=5;
 noteNpcActivity(s,a,'decision');noteNpcActivity(s,a,'dwell');
 assert.equal(readNpcActivityDiagnostics(s)[0].duration,1);
 noteNpcElectiveWork(s,a,false);noteNpcElectiveWork(s,a,true);
 noteNpcActivity(s,a,'no-route');noteNpcActivity(s,a,'motor-blocked');noteNpcActivity(s,a,'arrived');
 const [r]=readNpcActivityDiagnostics(s);
 assert.equal(r.routeFailures,1);assert.equal(r.motorBlocks,1);assert.equal(r.arrivals,1);
 assert.equal(r.deferred,1);assert.equal(r.granted,1);
 enableNpcActivityDiagnostics(s,false);assert.deepEqual(readNpcActivityDiagnostics(s),[]);
});
test('E1 motor backoff is bounded; real room permits short safe trips from a valid near-edge spawn',()=>{
 assert.deepEqual([0,1,2,3,4,100].map(routineFailurePause),[4,4,8,12,16,16]);
 const site={rooms:[{id:'room',kind:'room',x:0,y:0,w:120,h:120}],walls:[],cover:[],doors:[]};
 const actors=Array.from({length:40},(_,i)=>({id:'o'+i,groupId:'g',role:'occupant',activity:'idle',readiness:'relaxed',heading:0,position:pt(16,60)}));
 const one=assignEncounterRoutines(site,actors,31,{ambientVariety:true,livingNpc:true});
 assert.deepEqual(one,assignEncounterRoutines(site,actors,31,{ambientVariety:true,livingNpc:true}));
 assert.ok(one.some(a=>a.routine?.length>1));
 for(const a of one)for(const p of (a.routine??[]).slice(1))assert.ok(p.x>20&&p.x<100&&p.y>20&&p.y<100);
});
test('E1 actual routine controller distinguishes a failed query from scheduler wait, then resumes travel',()=>{
 const scenario={seed:59130,name:'ambient route fixture',layout:'corridor',
  rooms:[{id:'floor',x:80,y:140,w:420,h:210,kind:'room',purpose:'floor',tone:1}],
  roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[pt(315,200)],
  spawn:[pt(120,300),pt(150,300),pt(180,300),pt(210,300)],entrance:pt(110,300),
  objective:pt(120,200),extract:pt(470,200),bounds:{minX:0,minY:0,maxX:640,maxY:740}};
 const s=newSession(0,59130,'full-view','small','hold',scenario);
 try{
  const a=enemies(s)[0],goal=pt(360,225),next=pt(370,250),approaches=[];
  a.npcRoutineV2=true;a.encounterActivity='idle';a.encounterRole='occupant';a.encounterReadiness='relaxed';a.encounterGroupId='ambient';
  a.encounterRoutine=[goal,next];a.routineIndex=0;a.routinePauseUntil=0;
  a.contacted=false;a.contact=null;a.alert='idle';a.nav=[];a.watch=pt(350,200);
  a.blockedTime=3;let calls=0;
  const controller=createEnemyDecisionController({approach:(_a,to)=>approaches.push({...to}),
   cachedEnemyRoute:(_s,_from,to)=>++calls===1?[]:[{...to}],
   requestClearFireStep:()=>false,inSight:()=>false,enemies,hear(){},notify(){},battleEvent(){}});
  enableNpcActivityDiagnostics(s);
  for(let i=0;i<120&&!calls;i++){s.seconds=8+i/60;controller.decide(s,a,1/60);}
  assert.equal(calls,1);assert.equal(a.routineIndex,1);assert.equal(a.routineFailures,1);
  assert.equal(readNpcActivityDiagnostics(s)[0].routeFailures,1);
  const retry=a.routinePauseUntil;
  s.seconds=retry-.1;controller.decide(s,a,1/60);assert.equal(calls,1);
  assert.equal(readNpcActivityDiagnostics(s)[0].reason,'retry-wait');
  for(let i=0;i<120&&!approaches.length;i++){s.seconds=retry+i/60;controller.decide(s,a,1/60);}
  assert.deepEqual(approaches,[next]);assert.equal(readNpcActivityDiagnostics(s)[0].reason,'travel');
  assert.equal(a.routineTravelIndex,1);
  a.surrendered=true;controller.decide(s,a,1/60);assert.equal(approaches.length,1);
 }finally{activateSite(null);}
});
test('E2 visual nuance respects exclusive action gates',()=>{
 const a={side:'red',alert:'idle',velocity:0,aim:0,health:4};
 const watch=armedPrecontactStyle({...a,activity:'patrolling'});
 const observe=armedPrecontactStyle({...a,activity:'inspecting'});
 const idle=armedPrecontactStyle({...a,activity:'idle'});
 assert.equal(watch,'watch');assert.equal(observe,'observe');assert.equal(idle,'relaxed');
 assert.ok(idleLifeAt(1,1,{speed:0,precontact:observe}).headDip>0);
 assert.equal(idleLifeAt(1,1,{speed:0,precontact:observe,aiming:true}).headDip,0);
 assert.equal(armedPrecontactStyle({...a,activity:'idle',surrendered:true}),undefined);
});
test('E3 seeded light issue is reproducible and never issues a headlamp to friendly operators',()=>{
 const specimen=(side,id)=>({id,side,health:4,weaponLightOn:false,encounterRole:'occupant',
  equipment:setEquipmentChoice(initialEquipmentLoadout('carbine'),'head','head-none'),
  wardrobe:{styles:{headwear:'bare'}},npcIdentity:npcIdentity(12,id,'occupants','occupant','routine','opportunists')});
 const first=Array.from({length:80},(_,i)=>specimen('red','npc'+i)),second=structuredClone(first);
 for(const a of [...first,...second])issueNpcAmbientLight(a,22);
 assert.deepEqual(first,second);
 const lit=first.filter(a=>a.npcHeadlamp);assert.ok(lit.length>0&&lit.length<first.length);
 for(const a of lit)assert.equal(headlampFitted(a),true);
 const blue=specimen('blue',lit[0].id);issueNpcAmbientLight(blue,22);
 assert.equal(blue.npcHeadlamp,undefined);
});
test('E4 generated NPC light follows the game mode and handheld cannot bypass primary occupancy',()=>{
 const a={id:'npc',side:'red',health:4,weaponLightOn:false,npcAmbientLight:true,npcHeadlamp:true,
  equipment:setEquipmentChoice(initialEquipmentLoadout('carbine'),'head','head-none'),
  wardrobe:{styles:{headwear:'bare'}}};
 const s={site:{encounter:{}},lightingMode:'day',seconds:0,illuminationRevision:0};
 updateNpcAmbientLight(s,a);assert.equal(a.weaponLightOn,false);
 s.lightingMode='night';updateNpcAmbientLight(s,a);assert.equal(effectiveOperatorLightKind(a),'headlamp');
 assert.equal(operatorLightEmitting(a),true);assert.equal(s.illuminationRevision,1);
 updateNpcAmbientLight(s,a);assert.equal(s.illuminationRevision,1);
 a.surrendered=true;updateNpcAmbientLight(s,a);assert.equal(operatorLightEmitting(a),false);
 const portable={...a,surrendered:false,npcHeadlamp:false,weaponLightOn:true,
  equipment:setEquipmentChoice(a.equipment,'utility','utility-light')};
 assert.equal(effectiveOperatorLightKind(portable),null);
});
test('E5 interruption retires only matching ambient travel, never unrelated route or traversal',()=>{
 const p=pt(50,50),other=pt(90,90);
 const sample=()=>({encounterRoutine:[p],routineTravelIndex:0,routineTravelStartedAt:1,routineFailures:2,nav:[p],velocity:4});
 let a=sample();retireNpcAmbientRoute(a,3);assert.deepEqual(a.nav,[]);assert.equal(a.routineFailures,0);assert.equal(a.routinePauseUntil,3);
 a={...sample(),nav:[other]};retireNpcAmbientRoute(a,3);assert.deepEqual(a.nav,[other]);
 a={...sample(),traversal:{}};retireNpcAmbientRoute(a,3);assert.deepEqual(a.nav,[p]);
});
test('E6 existing elective scheduler remains bounded and fair at heavy actor counts',()=>{
 const ids=Array.from({length:48},(_,i)=>'npc'+i),scheduler=new AiWorkScheduler(2,ids),seen=new Set();
 for(let tick=0;tick<48;tick++){
  let n=0;for(const id of ids)if(scheduler.allow(id,'routine-route',tick)){n++;seen.add(id);}
  assert.ok(n<=2);
 }
 assert.equal(seen.size,48);assert.ok(scheduler.maxUnitsObserved<=scheduler.maxUnitsPerTick);
});
