import test from 'node:test';
import assert from 'node:assert/strict';
import {activateSite} from '../src/breach-core.ts';
import {newSession,team,enemies,stepSession} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';

const p=(x,y)=>({x,y}),origin=p(150,110);
const site={seed:31058,name:'OFFICE WATCH',layout:'open',training:false,
 rooms:[],roomCount:0,walls:[],doors:[],cover:[],windows:[],entrance:p(140,110),
 spawn:[origin,p(80,180),p(80,225),p(80,270)],
 enemies:[p(400,310)],enemyHeadings:[Math.PI],objective:p(350,310),extract:p(85,310),
 bounds:{minX:0,minY:0,maxX:450,maxY:380}};
const left={a:p(160,112),b:p(160,190)},right={a:p(160,116),b:p(160,30)};
const prepared=walls=>{
 const s=newSession(0,undefined,'full-view','standard','hold',{...site,walls});
 const actor=team(s)[0];
 const instruction={mode:'track',point:p(290,110)};
 Object.assign(actor,{p:{...origin},priorP:{...origin},heading:0,weaponYaw:0,
  velocity:0,pace:'walk',aim:0,posture:'stand',magazine:12,reload:0,
  weapon:'rifle',weaponConfiguration:undefined,firePolicy:'hold',
  aimInstruction:instruction,plan:[]});
 for(const enemy of enemies(s))enemy.encounterReactionUntil=Infinity;
 s.phase='running';s.started=true;
 return {s,actor,instruction};
};
const probe=(s,a)=>{
 const world=sessionWorldGeometry(s);
 return weaponClearance({x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:a.weaponYaw,
  aim:0,velocity:0,recoil:0,posture:a.posture,weapon:a.weapon,
  handlingIntent:'look'},s.doors,world.cover,world.walls);
};

test('stationary WATCH takes one lateral step to whichever side clears, retaining WATCH and HOLD',()=>{
 try{
  for(const [jamb,sign] of [[left,-1],[right,1]]){
   const {s,actor,instruction}=prepared([jamb]);
   assert.equal(probe(s,actor).carryOverride,'short');
   stepSession(s,1/30);
   const chosen=actor.fireRetreatTarget;
   assert.ok(chosen);
   assert.ok((chosen.y-origin.y)*sign>=4&&Math.abs(chosen.y-origin.y)<=10);
   assert.ok(Math.abs(chosen.x-origin.x)<.05);
   for(let i=0;i<48;i++)stepSession(s,1/30);
   assert.ok(Math.hypot(actor.p.x-chosen.x,actor.p.y-chosen.y)<1);
   assert.equal(actor.fireRetreatTarget,null);
   assert.equal(actor.aimInstruction,instruction);
   assert.deepEqual(actor.plan,[]);
   assert.equal(actor.firePolicy,'hold');
   assert.equal(actor.shots,0);
   assert.notEqual(probe(s,actor).carryOverride,'short');
  }
 }finally{activateSite(site);}
});

test('WATCH does not wander if the carry already clears or neither side can clear',()=>{
 try{
  for(const walls of [[],[{a:p(160,30),b:p(160,190)}]]){
   const {s,actor}=prepared(walls);
   for(let i=0;i<25;i++)stepSession(s,1/30);
   assert.equal(actor.fireRetreatTarget,null);
   assert.deepEqual(actor.p,origin);
  }
 }finally{activateSite(site);}
});

test('changing the WATCH point cancels a sidestep before the motor moves',()=>{
 try{
  const {s,actor}=prepared([left]);
  stepSession(s,1/30);
  assert.ok(actor.fireRetreatTarget);
  actor.aimInstruction={mode:'track',point:p(120,110)};
  stepSession(s,1/30);
  assert.equal(actor.fireRetreatTarget,null);
  assert.deepEqual(actor.p,origin);
 }finally{activateSite(site);}
});

test('a nearby wall can warrant one small backstep, never a repeated shuffle',()=>{
 try{
  const {s,actor,instruction}=prepared([{a:p(180,40),b:p(180,180)}]);
  stepSession(s,1/60);
  assert.equal(actor.fireRetreatReason,'back');
  assert.ok(actor.fireRetreatTarget.x<origin.x&&actor.fireRetreatTarget.x>=origin.x-10);
  const firedAt=actor.lastFireRetreatAt;
  for(let i=0;i<160;i++)stepSession(s,1/60);
  assert.ok(actor.p.x<origin.x);
  assert.equal(actor.lastFireRetreatAt,firedAt);
  assert.equal(actor.fireRetreatTarget,null);
  assert.strictEqual(actor.aimInstruction,instruction);
 }finally{activateSite(site);}
});
test('a queued MOVE preempts the optional step and leaves its WATCH attached',()=>{
 try{
  const {s,actor,instruction}=prepared([left]);
  stepSession(s,1/60);
  assert.ok(actor.fireRetreatTarget);
  const move={id:909,kind:'move',p:p(128,110)};
  actor.plan=[move];
  stepSession(s,1/60);
  assert.equal(actor.fireRetreatTarget,null);
  assert.strictEqual(actor.plan[0],move);
  assert.strictEqual(actor.aimInstruction,instruction);
 }finally{activateSite(site);}
});

test('editing the held marker in place invalidates the existing correction lease',()=>{
 try{
  const {s,actor,instruction}=prepared([left]);
  stepSession(s,1/60);
  assert.ok(actor.fireRetreatTarget);
  instruction.point.x=105;
  stepSession(s,1/60);
  assert.equal(actor.fireRetreatTarget,null);
  assert.deepEqual(actor.p,origin);
  assert.strictEqual(actor.aimInstruction,instruction);
 }finally{activateSite(site);}
});

test('WATCH clears a corner beyond a free muzzle with a lean or a bounded two-step adjustment',()=>{
 try{
  for(const y of [100,104,112]){
   const {s,actor,instruction}=prepared([{a:p(195,y),b:p(195,190)}]);
   assert.ok(probe(s,actor).muzzle.x<195);
   stepSession(s,1/30);
   const goal=actor.fireRetreatTarget;
   if(y===104)assert.deepEqual(goal,p(150,94));
   else assert.equal(goal,null);
   for(let i=0;i<75;i++)stepSession(s,1/30);
   if(goal)assert.ok(Math.hypot(actor.p.x-goal.x,actor.p.y-goal.y)<1);
   else assert.deepEqual(actor.p,origin);
   if(y===112)assert.ok(actor.aimSideOffset< -1);
   assert.equal(actor.fireRetreatTarget,null);
   assert.equal(actor.aimInstruction,instruction);
   assert.equal(actor.shots,0);
   assert.deepEqual(actor.plan,[]);
  }
 }finally{activateSite(site);}
});
