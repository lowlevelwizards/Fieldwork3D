import test from 'node:test';
import assert from 'node:assert/strict';
import {assignEncounterRoutines} from '../src/worldgen/encounter-routines.ts';
import {roomContainsPoint} from '../src/worldgen/room-footprint.ts';
import {localFixtureObservation,isInspectableFixture} from '../src/breach-ai-contextual-observation.ts';
import {enemySlingForProfile} from '../src/breach-enemy-outfit-profiles.ts';
import {enemyKitForEncounter} from '../src/breach-enemy-loadouts.ts';
import {armedPrecontactStyle} from '../src/breach-idle-life.ts';
import {handlingIntentForMovement} from '../src/breach-handling-context.ts';
import {chooseCarry} from '../src/breach-carry-policy.ts';
const pt=(x,y)=>({x,y});
const site={rooms:[{id:'room',kind:'room',x:0,y:0,w:240,h:240}],walls:[],cover:[],doors:[]};
const actors=Array.from({length:96},(_,i)=>({id:'o'+i,groupId:'g',role:'occupant',activity:'idle',readiness:'relaxed',heading:0,position:pt(110,110)}));
test('EIE4: career ambient variety increases local activity without making every occupant move',()=>{
 const original=JSON.stringify(actors);
 const legacy=assignEncounterRoutines(site,actors,23);
 const career=assignEncounterRoutines(site,actors,23,{ambientVariety:true});
 assert.deepEqual(career,assignEncounterRoutines(site,actors,23,{ambientVariety:true}));
 assert.equal(JSON.stringify(actors),original);
 const count=a=>a.filter(x=>x.routine?.length).length;
 assert.ok(count(career)>count(legacy));assert.ok(count(career)<actors.length);
 assert.ok(career.some(x=>x.routine?.length===3));
 assert.ok(career.every(x=>x.routine===undefined||x.routine.length<=3));
 assert.ok(assignEncounterRoutines(site,actors.map(x=>({...x,readiness:'prepared'})),23,{ambientVariety:true}).every(x=>!x.routine));
});
test('EIE4: actual polygon floor limits ambient destinations and inspection',()=>{
 const room={id:'triangle',kind:'room',x:0,y:0,w:240,h:240,polygon:[pt(0,0),pt(240,0),pt(0,240)]};
 const corner={x:145,y:145,fixture:'shelf'};
 const local={x:90,y:60,fixture:'workbench'};
 const scenario={...site,rooms:[room]};
 const out=assignEncounterRoutines(scenario,actors.map(x=>({...x,position:pt(70,70)})),23,{ambientVariety:true});
 assert.ok(out.some(x=>x.routine?.length));
 for(const a of out)for(const p of a.routine??[])assert.ok(roomContainsPoint(room,p));
 assert.equal(localFixtureObservation(pt(75,75),[corner],[room]),null);
 assert.deepEqual(localFixtureObservation(pt(60,60),[local,corner],[room]),pt(90,60));
 assert.equal(localFixtureObservation(pt(145,145),[local],[room]),null);
 assert.equal(isInspectableFixture('workbench'),true);
 assert.equal(isInspectableFixture('bed'),false);
});
test('EIE5: new career issue uses deterministic equipment, without phantom sling or rewriting legacy kits',()=>{
 for(const kind of ['opportunists','fugitives']){
  const group={kind,id:'group'};
  for(let i=0;i<12;i++){
   const a=enemyKitForEncounter({role:'occupant'},31,i,group,{careerAppearance:true});
   const b=enemyKitForEncounter({role:'occupant'},31,i,group,{careerAppearance:true});
   assert.deepEqual(a,b);
   assert.equal(a.weaponConfiguration.slots.sling,'sling-none');
   const legacy=enemyKitForEncounter({role:'occupant'},31,i,group);
   assert.equal(legacy.weaponConfiguration.slots.sling,'sling-none');
  }
 }
 const formal=Array.from({length:60},(_,i)=>enemySlingForProfile('regular-force',31,'group/'+i));
 assert.ok(formal.includes('sling-two-point'));
 assert.ok(formal.every(x=>['sling-none','sling-two-point'].includes(x)));
 const group={kind:'regular-force',id:'group'};
 const sample=enemyKitForEncounter({role:'occupant'},31,0,group,{careerAppearance:true});
 assert.equal(sample.weaponConfiguration.slots.sling,enemySlingForProfile(group.kind,31,'group/0'));
 assert.equal(enemyKitForEncounter({role:'occupant'},31,0,group).weaponConfiguration.slots.sling,'sling-none');
});
test('EIE5: passive presentation remains low; existing exclusive states retain priority',()=>{
 const ctx={running:false,squeezing:false,traversing:false,reloading:false,treating:false,hasContact:false,hasAuthoredWatch:false,speed:0};
 const carry=extra=>chooseCarry({aim:.26,moving:0,obstruction:false,friendlyNear:false,intent:handlingIntentForMovement({...ctx,...extra})}).handling;
 assert.equal(carry({}),'low');assert.equal(carry({speed:20}),'low');
 assert.equal(carry({squeezing:true}),'short');
 const a={side:'red',activity:'inspecting',alert:'idle',velocity:0,aim:0,health:4};
 assert.equal(armedPrecontactStyle(a),'observe');
 for(const change of [{surrendered:true},{reloading:true},{interacting:true},{velocity:20},{alert:'cover'},{health:0}])
  assert.equal(armedPrecontactStyle({...a,...change}),undefined);
});

import {newSession,enemies} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';
test('EIE4: quiet movement uses existing scheduled route and motor ports; custody stops activity',()=>{
 const scenario={seed:59130,name:'ambient route fixture',layout:'corridor',
  rooms:[{id:'floor',x:80,y:140,w:420,h:210,kind:'room',purpose:'floor',tone:1}],
  roomCount:1,walls:[],cover:[],doors:[],windows:[],
  enemies:[pt(315,200)],spawn:[pt(120,300),pt(150,300),pt(180,300),pt(210,300)],
  entrance:pt(110,300),objective:pt(120,200),extract:pt(470,200),
  bounds:{minX:0,minY:0,maxX:640,maxY:740}};
 const session=newSession(0,59130,'full-view','small','hold',scenario);
 try{
  const a=enemies(session)[0],goal=pt(360,225),approaches=[],routes=[];
  a.encounterActivity='idle';a.encounterRole='occupant';a.encounterReadiness='relaxed';a.encounterGroupId='ambient';
  a.encounterRoutine=[{...a.p},goal];a.routineIndex=1;a.routinePauseUntil=0;
  a.contacted=false;a.contact=null;a.alert='idle';a.nav=[];a.watch=pt(350,200);
  const controller=createEnemyDecisionController({
   approach:(_a,to)=>approaches.push({...to}),
   cachedEnemyRoute:(_s,_from,to)=>{routes.push({...to});return [{...to}];},
   requestClearFireStep:()=>false,inSight:()=>false,enemies,hear(){},notify(){},battleEvent(){}
  });
  for(let i=0;i<120&&!approaches.length;i++){session.seconds=8+i/60;controller.decide(session,a,1/60);}
  assert.deepEqual(routes,[goal]);assert.deepEqual(approaches,[goal]);
  a.surrendered=true;controller.decide(session,a,1/60);
  assert.equal(approaches.length,1);
 }finally{activateSite(null);}
});
