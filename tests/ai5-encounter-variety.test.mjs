import test from 'node:test';
import assert from 'node:assert/strict';
import {assignModernQuietLife} from '../src/worldgen/encounter-activities.ts';
import {generateSite} from '../src/breach-site.ts';
import {newSession,enemies} from '../src/breach-game.ts';

const P=(x,y)=>({x,y});
const scene=purpose=>({rooms:[{id:'r',kind:'room',purpose,x:0,y:0,w:220,h:180}],
 cover:[{x:155,y:70,w:24,h:24,fixture:'desk'}],walls:[],doors:[]});
const person=(id,x,y,extra={})=>({id,groupId:'g',role:'occupant',activity:'idle',readiness:'relaxed',
 position:P(x,y),heading:0,...extra});
const seeds=Array.from({length:128},(_,i)=>i+1);
const counts=(purpose,premise)=>{
 const result=seeds.flatMap(seed=>assignModernQuietLife(scene(purpose),[person('a',105,70)],seed,premise));
 return {
  rest:result.filter(a=>a.activity==='resting').length,
  inspect:result.filter(a=>a.activity==='inspecting').length,
  walk:result.filter(a=>a.routine?.length).length
 };
};
test('AI5 quiet guestrooms and furnished workrooms differ without a new activity or capability',()=>{
 const guest=counts('guest','routine'),office=counts('office','routine'),after=counts('office','after-hours');
 assert.ok(guest.rest>office.rest,JSON.stringify({guest,office}));
 assert.ok(office.inspect>guest.inspect,JSON.stringify({guest,office}));
 const walkCount=purpose=>seeds.filter(seed=>assignModernQuietLife({...scene(purpose),cover:[]},[person('a',105,70)],seed,'routine')[0].routine?.length).length;
 assert.ok(walkCount('office')>walkCount('guest'));
 assert.ok(after.rest>office.rest,JSON.stringify({after,office}));
 console.log('128 matched seeds:',{guest,office,after});
});
test('AI5 shared living space favors social pauses, but obstructed and solitary rooms do not',()=>{
 const pair=[person('a',55,55),person('b',105,55)];
 const frequency=purpose=>seeds.filter(seed=>assignModernQuietLife(scene(purpose),pair,seed,'routine')[0].activity==='talking').length;
 assert.ok(frequency('living')>frequency('guest'));
 const split={...scene('living'),walls:[{a:P(80,0),b:P(80,180)}]};
 for(const seed of seeds)assert.ok(assignModernQuietLife(split,pair,seed,'routine').every(a=>a.activity!=='talking'));
});
test('AI5 never edits duty assignments, existing authored routes, equipment or location',()=>{
 const actors=[person('a',30,35,{routine:[P(30,35),P(30,70)]}),person('g',50,80,{role:'sentry',activity:'watching',readiness:'prepared',weaponProfile:'security'}),
  person('t',120,100,{role:'target',activity:'idle',readiness:'relaxed'}),person('b',105,70)];
 for(const seed of seeds){
  const result=assignModernQuietLife(scene('office'),actors,seed,'routine');
  assert.deepEqual(result,assignModernQuietLife(scene('office'),actors,seed,'routine'));
  assert.deepEqual(result[1],actors[1]);assert.deepEqual(result[2],actors[2]);
  assert.deepEqual(result[0].routine,actors[0].routine);
  for(let i=0;i<actors.length;i++) for(const key of ['id','position','role','readiness','groupId','weaponProfile'])
   assert.deepEqual(result[i][key],actors[i][key]);
 }
});
test('AI5 actual modern sites use the same generated population and saved encounter plan',()=>{
 const contexts=[
  {mission:'clear',forceContext:'military',operationsOpposition:'eastern',oppositionScope:'audit',operationsPacing:'opening'},
  {mission:'capture',forceContext:'civilian',careerBand:1},
  {mission:'intel'}
 ];
 for(const [i,context] of contexts.entries()){
  const seed=4221+i,archetype=['house','motel','retail'][i];
  const modern=generateSite(seed,'small',undefined,{...context,livingNpc:true},{archetype});
  const legacy=generateSite(seed,'small',undefined,context,{archetype});
  assert.deepEqual(modern.enemies,legacy.enemies);
  assert.deepEqual(modern.encounter.actors.map(a=>[a.id,a.role,a.readiness]),legacy.encounter.actors.map(a=>[a.id,a.role,a.readiness]));
  const session=newSession(0,seed,'true-blind','small',context.mission,modern,{...context,livingNpc:true});
  assert.deepEqual(session.site.encounter,modern.encounter);
  assert.equal(enemies(session).length,modern.encounter.actors.length);
 }
});
