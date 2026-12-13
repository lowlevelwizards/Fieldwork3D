import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,enemies,team} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {individualRoutineDwell,contextualRoutineDwell} from '../src/breach-ai-routine-dwell.ts';
import {submittedPeersByGroup,witnessPeerSubmission} from '../src/breach-npc-social-response.ts';
import {advanceSimulationActors} from '../src/breach-simulation-actor-phase.ts';
import {availableCustodySupervisor,suspectIsSupervised,canAttemptSuspectEscape} from '../src/breach-suspect-opportunity.ts';
import {enableNpcActivityDiagnostics,readNpcActivityDiagnostics} from '../src/breach-npc-activity-diagnostics.ts';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {civilianBehaviorProfile,individualCivilianBehaviorProfile,stepCivilianResponse} from '../src/breach-civilian-response.ts';
const pt=(x,y)=>({x,y});
const pressure={version:1,tier:2};
function scene(enabled=true){
 const site={seed:59130,name:'NPC pressure fixture',layout:'corridor',
  rooms:[{id:'floor',x:80,y:140,w:420,h:210,kind:'room',purpose:'floor',tone:1}],
  roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[pt(315,200),pt(355,200)],
  spawn:[pt(120,300),pt(150,300),pt(180,300),pt(210,300)],entrance:pt(110,300),
  objective:pt(120,200),extract:pt(470,200),bounds:{minX:0,minY:0,maxX:640,maxY:740}};
 const s=newSession(0,59130,'full-view','small','hold',site);
 if(enabled)s.site={...s.site,encounter:{...s.site?.encounter,seed:59130,pressure}};
 const [a,b]=enemies(s);
 for(const other of enemies(s))if(other!==a&&other!==b)other.health=0;
 for(const blue of team(s))blue.p=pt(1000,1000);
 for(const [i,actor] of [a,b].entries()){
  actor.p=pt(315+40*i,200);actor.priorP={...actor.p};actor.heading=0;
  actor.health=4;actor.encounterGroupId='group';actor.morale=.85;actor.suppression=0;
 }
 b.surrendered=true;b.restrained=true;b.lastSurrenderAt=2;s.seconds=3;
 return {s,a,b};
}
test('E1 stable individual timing varies across actors and visits within a bounded envelope',()=>{
 const values=Array.from({length:64},(_,i)=>individualRoutineDwell(21,'a'+i,'idle',0,2));
 assert.ok(new Set(values).size>30);
 for(let i=0;i<64;i++){assert.equal(values[i],individualRoutineDwell(21,'a'+i,'idle',0,2));assert.ok(values[i]>=.7&&values[i]<=12);}
 assert.ok(new Set(Array.from({length:12},(_,i)=>individualRoutineDwell(21,'a','idle',0,i))).size>5);
 assert.equal(contextualRoutineDwell('a','idle',0,0),contextualRoutineDwell('a','idle',0,0));
});
test('E2 observed peer submission is factual, bounded and recorded exactly once',()=>{
 const {s,a,b}=scene();try{
  assert.deepEqual(submittedPeersByGroup(s.operators).get('group'),[b]);
  const initial=a.morale;
  assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>false),false);
  a.heading=Math.PI;assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>true),false);
  a.heading=0;b.encounterGroupId='other';assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>true),false);
  b.encounterGroupId='group';b.lastSurrenderAt=5;assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>true),false);
  b.lastSurrenderAt=2;assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>true),true);
  const after=a.morale;assert.ok(initial-after>0&&initial-after<.13);
  assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>true),false);
  assert.equal(a.morale,after);assert.equal(a.surrendered,false);
  b.lastSurrenderAt=3;assert.equal(witnessPeerSubmission(a,b,s.seconds,()=>true),true);
 }finally{activateSite(null);}
});
test('E2/E5 actual actor phase consumes witnessed submission once; absent pressure remains legacy',()=>{
 const port={notify(){},battleEvent(){},unobstructed:()=>true,defensivePosition:()=>null,
  decideEnemy(){},runCustody(){},runFriendly(){}};
 for(const enabled of [false,true]){
  const {s,a}=scene(enabled);try{
   enableNpcActivityDiagnostics(s);advanceSimulationActors(s,1/60,port);
   const count=()=>readNpcActivityDiagnostics(s).find(r=>r.id===a.id)?.socialReactions??0;
   assert.equal(count(),enabled?1:0);
   s.seconds+=1/60;advanceSimulationActors(s,1/60,port);
   assert.equal(count(),enabled?1:0);
   assert.equal(a.witnessedCasualtyTimes?.['submission/'+enemies(s)[1].id],enabled?2:undefined);
  }finally{activateSite(null);}
 }
});
test('E3 occupied supervisors do not confer passive custody; existing restraint remains authoritative',()=>{
 for(const enabled of [false,true]){
  const {s,b}=scene(enabled);try{
   const blue=team(s)[0];blue.p=pt(b.p.x+10,b.p.y);
   assert.equal(suspectIsSupervised(s,b,()=>true),true);
   blue.treatmentActive=true;assert.equal(availableCustodySupervisor(blue),false);
   assert.equal(suspectIsSupervised(s,b,()=>true),!enabled);
   blue.treatmentActive=false;blue.carryingId='patient';assert.equal(availableCustodySupervisor(blue),false);
   blue.carryingId=null;assert.equal(suspectIsSupervised(s,b,()=>false),false);
   assert.equal(canAttemptSuspectEscape(b,30,false),false);
  }finally{activateSite(null);}
 }
});
const civilian=(seed)=>createCivilian({id:'civil',role:'visitor',persona:'steady',activity:'idle',position:pt(0,0),heading:0,roomId:'hall',appearanceSeed:seed});
const world={noise:[],people:[],doors:[],walls:[],windows:[],canSee:()=>true,canReach:()=>true};
test('E4 seeded civilian differences preserve persona ranges and legacy exact profile',()=>{
 const base=civilianBehaviorProfile('steady');
 const profiles=Array.from({length:64},(_,i)=>individualCivilianBehaviorProfile('steady',i));
 assert.ok(new Set(profiles.map(p=>p.reaction)).size>40);
 for(let i=0;i<profiles.length;i++){const p=profiles[i];assert.deepEqual(p,individualCivilianBehaviorProfile('steady',i));assert.ok(p.reaction>=base.reaction*.82&&p.reaction<=base.reaction*1.18+.000001);}
 const a=civilian(1),b=civilian(2);a.fear=b.fear=.48;
 stepCivilianResponse(a,.2,.2,world);stepCivilianResponse(b,.2,.2,world);
 assert.equal(a.state,b.state);assert.equal(a.fear,b.fear);
});
test('E4 witnessed danger outranks reassurance; hidden danger does not create evidence',()=>{
 const calm={id:'blue',p:pt(40,0),heading:0,health:4,velocity:0,posture:'stand',side:'blue',aim:0,lastShotAt:-100,secondarySwitch:{active:'holstered',desired:'holstered',fraction:0}};
 const alarming={id:'red',p:pt(80,0),heading:0,health:4,velocity:0,posture:'stand',side:'red',aim:0,lastShotAt:.3};
 for(const visible of [false,true]){
  const c=civilian(5);c.visualProgress.blue=1;c.visualProgress.red=1;
  stepCivilianResponse(c,.5,.2,{...world,people:[calm,alarming],individualRhythm:true,canSee:(_from,to)=>visible||to.x===40});
  assert.equal(c.lastVisualId,visible?'red/alarm':'blue/caution');
  assert.equal(c.lastFlinchAt,visible?.5:-100);
  assert.deepEqual(c.threatEstimate,visible?alarming.p:null);
 }
});
