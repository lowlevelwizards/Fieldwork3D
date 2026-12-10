import test from 'node:test';
import assert from 'node:assert/strict';
import {activateSite} from '../src/breach-core.ts';
import {newSession,team,enemies,stepSession,planWatch} from '../src/breach-game.ts';
import {createCombatFiringPipeline} from '../src/breach-firing-pipeline.ts';
import {angleDifference,targetAngle} from '../src/breach-plan.ts';
const dt=1/60;
const setup=()=>{
 const s=newSession(0,4);
 const run=createCombatFiringPipeline({team,enemies,inSight:()=>false,
  isSeen:()=>false,liveVisibility:()=>false,unobstructed:()=>true,
  beginReload(){throw Error('unexpected reload')},
  advanceReload(){throw Error('unexpected reload')},
  notify(){},hear(){},battleEvent(){throw Error('passive aim cannot fire')}});
 return {s,run};
};
test('HOLD and RETURN: weapon follows resolved body bearing without firing or clearing WATCH',()=>{
 const {s,run}=setup();
 try{
  const a=team(s)[0];
  for(const policy of ['hold','return']){
   a.firePolicy=policy;a.aimInstruction={mode:'track',point:{x:a.p.x,y:a.p.y+100}};
   a.heading=Math.PI/2;a.weaponYaw=-Math.PI/2;a.aim=0;
   a.lastHitAt=-100;a.suppression=0;a.magazine=30;
   const before=a.magazine;
   for(let i=0;i<60;i++)run.fire(s,a,dt);
   assert.ok(Math.abs(angleDifference(a.weaponYaw,a.heading))<.001,policy);
   assert.equal(a.aimInstruction.mode,'track');
   assert.equal(a.magazine,before);
  }
 }finally{activateSite(null);}
});
test('suspect reaction and hold-fire both recover a stale weapon bearing',()=>{
 const {s,run}=setup();
 try{
  const a=enemies(s)[0];
  a.heading=2.8;a.weaponYaw=-2.8;a.magazine=30;
  a.encounterReactionUntil=Infinity;a.aim=.6;
  for(let i=0;i<30;i++)run.fire(s,a,dt);
  assert.ok(Math.abs(angleDifference(a.weaponYaw,a.heading))<.001);
  assert.equal(a.aim,0);assert.equal(a.magazine,30);
  a.encounterReactionUntil=0;a.combatChoice='hold';a.weaponYaw=0;
  for(let i=0;i<60;i++)run.fire(s,a,dt);
  assert.ok(Math.abs(angleDifference(a.weaponYaw,a.heading))<.001);
  assert.equal(a.magazine,30);
 }finally{activateSite(null);}
});
test('real fixed step WATCH from HERE aligns both body and weapon in RETURN FIRE',()=>{
 const site={seed:1807,name:'WATCH bearing regression',layout:'corridor',
 training:true,rooms:[],roomCount:0,doors:[],cover:[],walls:[],
 entrance:{x:120,y:120},spawn:[{x:120,y:120},{x:115,y:220},{x:135,y:240},{x:145,y:260}],
 enemies:[],windows:[],objective:{x:350,y:120},extract:{x:350,y:120},
 bounds:{minX:0,minY:0,maxX:400,maxY:320}};
 const s=newSession(0,undefined,'full-view','standard','hold',site);
 try{
  const a=team(s)[0],point={x:80,y:180};
  a.heading=0;a.weaponYaw=0;a.firePolicy='return';a.lastHitAt=-100;
  assert.ok(planWatch(s,a.id,point,undefined,'here'));
  s.phase='running';s.started=true;
  for(let i=0;i<120;i++)stepSession(s,dt);
  const expected=targetAngle(a.p,point);
  assert.ok(Math.abs(angleDifference(a.heading,expected))<.10,'body settles at watch point');
  assert.ok(Math.abs(angleDifference(a.weaponYaw,expected))<.10,'weapon settles at watch point');
  assert.equal(a.aimInstruction?.mode,'track');
 }finally{activateSite(null);}
});
