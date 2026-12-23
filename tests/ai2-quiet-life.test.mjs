import test from 'node:test';
import assert from 'node:assert/strict';
import {assignModernQuietLife} from '../src/worldgen/encounter-activities.ts';
import {assignEncounterRoutines} from '../src/worldgen/encounter-routines.ts';
import {generateSite} from '../src/breach-site.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {initializeNpcConversations,maintainNpcConversation,retireNpcAmbientRoute} from '../src/breach-npc-routine-state.ts';
import {armedPrecontactStyle,idleLifeAt} from '../src/breach-idle-life.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';

const P=(x,y)=>({x,y});
const site={rooms:[{kind:'room',id:'r',x:0,y:0,w:220,h:180}],cover:[],walls:[],doors:[]};
const person=(id,x,y,extra={})=>({id,groupId:'g',role:'occupant',activity:'idle',readiness:'relaxed',
 position:P(x,y),heading:0,...extra});

test('AI2 deterministic real conversation pairs retain an authored routine and never invent places',()=>{
 const left=person('a',55,70,{routine:[P(55,70),P(55,110)]}),right=person('b',105,70,{routine:[P(105,70),P(105,110)]});
 const guard=person('guard',170,120,{role:'sentry',activity:'watching',readiness:'prepared'});
 const roster=[left,right,guard];
 const seed=Array.from({length:64},(_,i)=>i+1).find(seed=>assignModernQuietLife(site,roster,seed)[0].activity==='talking');
 assert.notEqual(seed,undefined);
 const result=assignModernQuietLife(site,roster,seed);
 assert.deepEqual(result,assignModernQuietLife(site,roster,seed));
 assert.equal(result[0].conversationPeerId,'b');
 assert.equal(result[1].conversationPeerId,'a');
 assert.equal(result[0].heading,0);
 assert.equal(Math.abs(result[1].heading),Math.PI);
 assert.deepEqual(result[0].routine,left.routine);assert.deepEqual(result[1].routine,right.routine);
 assert.deepEqual(result[2],guard);
 assert.deepEqual(result.map(a=>a.position),roster.map(a=>a.position));
 assert.equal(roster[0].activity,'idle');
 const blocked={...site,walls:[{a:P(80,0),b:P(80,180)}]};
 assert.ok(assignModernQuietLife(blocked,roster,seed).every(a=>a.activity!=='talking'));
});

test('AI2 local routes and inspection require actual clear geometry; no fake seat or task',()=>{
 const furnished={...site,cover:[{x:155,y:70,w:24,h:24,fixture:'bookcase'}]};
 const a=person('a',105,70);
 const chosen=Array.from({length:64},(_,i)=>i+1).map(seed=>assignModernQuietLife(furnished,[a],seed)[0]);
 assert.ok(chosen.some(x=>x.activity==='inspecting'));
 assert.ok(chosen.some(x=>x.routine?.length>1));
 for(const x of chosen){
  assert.equal(x.role,'occupant');assert.equal(x.readiness,'relaxed');
  assert.ok(!['seated','working'].includes(x.activity));
  for(const p of x.routine??[]){
   assert.ok(p.x>12&&p.x<208&&p.y>12&&p.y<168);
   assert.ok(!(Math.abs(p.x-155)<22&&Math.abs(p.y-70)<22));
  }
 }
 const tiny={rooms:[{kind:'room',id:'tiny',x:0,y:0,w:35,h:35}],cover:[],walls:[],doors:[]};
 assert.equal(assignEncounterRoutines(tiny,[person('tight',17,17)],7,
   {ambientVariety:true,livingNpc:true,quietLife:true})[0].routine,undefined);
});

test('AI2 actual paired actors pause, end on partner interruption, and restore authored pose in replay',()=>{
 const s=newSession(),[a,b]=enemies(s);assert.ok(a&&b);
 const A=P(a.p.x,a.p.y),B=P(a.p.x+45,a.p.y);
 a.p=A;b.p=B;
 for(const x of [a,b]){
  x.alert='idle';x.encounterActivity='talking';x.encounterReadiness='relaxed';x.encounterRole='occupant';
  x.encounterGroupId='g';x.nav=[];x.velocity=0;x.contact=null;x.contacted=false;
 }
 const plan={ambientLife:1,seed:17,actors:[person('a',A.x,A.y,{activity:'talking',conversationPeerId:'b'}),
  person('b',B.x,B.y,{activity:'talking',conversationPeerId:'a'})]};
 initializeNpcConversations(s.operators,plan);
 assert.equal(a.conversationPeerId,b.id);assert.equal(b.conversationPeerId,a.id);
 assert.equal(a.routinePauseUntil,b.routinePauseUntil);
 assert.equal(maintainNpcConversation(s,a),'active');
 assert.deepEqual(a.watch,b.p);
 const frame=snapshot(s);
 const style=armedPrecontactStyle({side:'red',alert:'idle',velocity:0,aim:0,health:4,activity:a.encounterActivity});
 assert.equal(style,'conversation');
 assert.ok(idleLifeAt(3,17,{speed:0,precontact:style}).weight>0);
 const ai=createEnemyDecisionController({approach(){throw Error('conversation must not walk');},
  cachedEnemyRoute(){return [];},requestClearFireStep(){return false;},inSight(){return false;},
  enemies,hear(){},battleEvent(){}});
 ai.decide(s,a,1/60);
 assert.equal(a.velocity,0);
 retireNpcAmbientRoute(b,s.seconds);
 assert.equal(b.encounterActivity,'idle');
 assert.equal(maintainNpcConversation(s,a),'ended');
 assert.equal(a.encounterActivity,'idle');assert.equal(a.watch,null);
 applyReplayFrame(s,frame);
 assert.equal(s.operators.find(x=>x.id===a.id).encounterActivity,'talking');
 assert.equal(armedPrecontactStyle({side:'red',alert:'cover',activity:'talking',velocity:0,aim:0,health:4}),undefined);
});

test('AI2 applies to newly modern sites only and never adds or changes assigned duty roles',()=>{
 const seed=4221,context={mission:'clear',forceContext:'military',operationsOpposition:'eastern',oppositionScope:'audit',operationsPacing:'established'};
 const old=generateSite(seed,'small',undefined,context,{archetype:'house'});
 const modern=generateSite(seed,'small',undefined,{...context,livingNpc:true},{archetype:'house'});
 assert.equal(old.encounter.ambientLife,undefined);
 assert.equal(modern.encounter.ambientLife,1);
 assert.deepEqual(old.enemies,modern.enemies);
 assert.deepEqual(old.encounter.actors.map(a=>[a.id,a.role,a.readiness]),modern.encounter.actors.map(a=>[a.id,a.role,a.readiness]));
 const reconstructed=newSession(0,seed,'true-blind','small','clear',old,{...context,livingNpc:true});
 assert.equal(reconstructed.site.encounter.ambientLife,undefined,'saved sites are not reauthored');
});

test('AI2 ordinary real surfaces expand observation only on modern paths and inspections have a distinct idle pose',async()=>{
 const {localFixtureObservation}=await import('../src/breach-ai-contextual-observation.ts');
 const fixture={x:105,y:70,fixture:'desk',w:25,h:20};
 assert.equal(localFixtureObservation(P(55,70),[fixture],site.rooms),null);
 assert.deepEqual(localFixtureObservation(P(55,70),[fixture],site.rooms,true),P(105,70));
 const idle={side:'red',alert:'idle',velocity:0,aim:0,health:4,activity:'inspecting'};
 assert.equal(armedPrecontactStyle(idle),'observe');
 assert.equal(armedPrecontactStyle({...idle,quietLife:true}),'inspect');
 assert.ok(idleLifeAt(1,13,{speed:0,precontact:'inspect'}).headDip>idleLifeAt(1,13,{speed:0,precontact:'observe'}).headDip);
});

test('AI2 naturally generated medium house authors a real conversation pair and ends it on expiry',()=>{
 // AI5 reduces social activity in quiet bedrooms; this seed has a real living-room pair.
 const seed=5103,context={mission:'clear',premise:'routine',presence:'heavy',forceContext:'military',
  operationsOpposition:'eastern',oppositionScope:'audit',operationsPacing:'established',livingNpc:true};
 const site=generateSite(seed,'medium',undefined,context,{archetype:'house'});
 const s=newSession(0,seed,'true-blind','medium','clear',site,context);
 const pair=enemies(s).filter(a=>a.encounterActivity==='talking');
 assert.equal(pair.length,2);
 assert.equal(pair[0].conversationPeerId,pair[1].id);
 assert.equal(pair[1].conversationPeerId,pair[0].id);
 assert.equal(maintainNpcConversation(s,pair[0]),'active');
 const routine=pair[0].encounterRoutine;
 s.seconds=pair[0].routinePauseUntil;
 assert.equal(maintainNpcConversation(s,pair[0]),'ended');
 assert.equal(maintainNpcConversation(s,pair[1]),'ended');
 assert.equal(pair[0].encounterRoutine,routine);
 assert.equal(armedPrecontactStyle({side:'red',alert:'idle',activity:'resting',velocity:0,
  aim:0,health:4,restEligible:true,quietLife:true}),'resting');
});
