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
