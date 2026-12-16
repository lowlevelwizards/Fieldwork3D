import test from 'node:test';
import assert from 'node:assert/strict';
import {withTemporarySiteGeometry,activeSite} from '../src/breach-core.ts';
import {newSession,team,planMove,planWait,stepSession,toggling} from '../src/breach-game.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {footAnchorReachable} from '../src/breach-navigation.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {beginFacingTick,endFacingTick,claimFacing,commitFacingDelta,observeFacingTicks,readFacingTurn} from '../src/breach-facing-authority.ts';

const pt=(x,y)=>({x,y});
const site=(blocked=false)=>({
 seed:1807,name:blocked?'C1 WALL':'C1 OPEN',layout:'corridor',training:true,
 rooms:[],roomCount:0,doors:[],cover:[],walls:blocked?[{a:pt(90,126),b:pt(220,126)}]:[],
 entrance:pt(120,120),spawn:[pt(120,120),pt(115,220),pt(135,240),pt(145,260)],
 enemies:[],windows:[],objective:pt(330,120),extract:pt(330,120),
 bounds:{minX:0,minY:0,maxX:400,maxY:320}
});
const create=blocked=>newSession(0,undefined,'full-view','standard','hold',site(blocked));
test('C1: explicit session clearance rejects false-clear and false-block results',()=>{
 const open=create(false),blocked=create(true),from=pt(120,120),foot=pt(120,126);
 withTemporarySiteGeometry(blocked.site,()=>{
  assert.equal(footAnchorReachable(from,foot,[]),false);
  assert.equal(footAnchorReachable(from,foot,[],sessionWorldGeometry(open)),true);
 });
 withTemporarySiteGeometry(open.site,()=>{
  assert.equal(footAnchorReachable(from,foot,[]),true);
  assert.equal(footAnchorReachable(from,foot,[],sessionWorldGeometry(blocked)),false);
 });
});
test('C1: interleaved mission recording never consults another active map',()=>{
 const open=create(false),blocked=create(true);
 const collect=(interleave)=>{
  const a=create(false),b=create(true),ra=new MissionRecorder(),rb=new MissionRecorder();
  for(let i=0;i<=100;i++){
   for(const s of [a,b]){
    s.seconds=i/60;
    const unit=team(s)[0];unit.p=pt(120+i*.45,120);unit.heading=0;unit.weaponYaw=0;unit.velocity=27;
   }
   withTemporarySiteGeometry(interleave?blocked.site:open.site,()=>{
    const before=activeSite();ra.capture(a,true);assert.equal(activeSite(),before);
   });
   withTemporarySiteGeometry(interleave?open.site:blocked.site,()=>{
    const before=activeSite();rb.capture(b,true);assert.equal(activeSite(),before);
   });
  }
  return [ra.motion.toArchive(),rb.motion.toArchive()];
 };
 const aligned=collect(false),interleaved=collect(true);
 assert.deepEqual(interleaved,aligned);
 assert.notDeepEqual(aligned[0].actors[0].feet,aligned[1].actors[0].feet,'fixture must exercise geometry');
});
test('C1: observed angular motion does not replace legacy requested-error scalar',()=>{
 const a={side:'blue',heading:0,turning:0,velocity:0,plan:[]};
 const evidence=[];observeFacingTicks(a,frame=>evidence.push(frame));
 const h=1/60;
 beginFacingTick(a,h);
 const budget=claimFacing(a,'attention',Math.PI/2,h);
 commitFacingDelta(a,Math.PI/2,budget,7.5);
 assert.equal(claimFacing(a,'combat',0,h),0);
 endFacingTick(a);
 assert.equal(evidence.length,1);
 const frame=evidence[0];
 assert.ok(Math.abs(frame.actualDelta-.125)<1e-9);
 assert.ok(Math.abs(frame.angularRate-7.5)<1e-9);
 assert.equal(frame.legacyTurning,Math.PI/2);
 assert.equal(frame.owner,'attention');
 assert.equal(frame.commits,1);
 assert.deepEqual(frame.claims.map(c=>c.status),['accepted','spent']);
 observeFacingTicks(a);
 beginFacingTick(a,h);endFacingTick(a);assert.equal(evidence.length,1);
});
test('C1: aligned physical reservation remains observable and blocks later turn',()=>{
 const a={side:'blue',heading:0,turning:0,velocity:0,plan:[]};
 const evidence=[];observeFacingTicks(a,frame=>evidence.push(frame));
 beginFacingTick(a,1/60);
 assert.ok(claimFacing(a,'physical',0,1/60)>0);
 assert.equal(claimFacing(a,'attention',1,1/60),0);
 endFacingTick(a);
 assert.deepEqual(evidence[0].claims.map(c=>c.status),['aligned','reserved']);
 assert.equal(evidence[0].actualDelta,0);
 observeFacingTicks(a);
});

import {plannedBootYaw,headingToRigYaw,rigYawToHeading,BOOT_MAX_STEP_YAW} from '../src/breach-foot-yaw.ts';
import {directionalFootPlan} from '../src/breach-directional-gait.ts';
import {renderSnapshot,interpolatedActor,interpolatedPoseScalar,interpolatedPoseTime} from '../src/breach-frame-interpolation.ts';
test('C1: duplicate direct commit is rejected by the owning tick without changing the requested-error scalar',()=>{
 const a={side:'blue',heading:0,turning:0,velocity:0,plan:[]};
 beginFacingTick(a,1/60);
 const dt=claimFacing(a,'travel',Math.PI/2,1/60);
 commitFacingDelta(a,Math.PI/2,dt,7);
 const first=a.heading;
 commitFacingDelta(a,-Math.PI/2,dt,7);
 assert.equal(a.heading,first);
 assert.equal(a.turning,Math.PI/2);
 endFacingTick(a);
 const f=readFacingTurn(a);
 assert.equal(f.goal,Math.PI/2);assert.equal(f.owner,'travel');
 assert.ok(Math.abs(f.actualDelta-first)<1e-9);
 assert.ok(Math.abs(f.residual-(Math.PI/2-first))<1e-9);
});
test('C1: one boot yaw cap and explicit half-turn commitment for landing and touchdown',()=>{
 for(const side of [-1,1]){
  const worldHeading=side*Math.PI,rigYaw=headingToRigYaw(worldHeading);
  assert.equal(rigYawToHeading(rigYaw),worldHeading);
  const input={rootYaw:rigYaw,facingYaw:worldHeading,turnSide:-side,gait:'walk'};
  const planned=plannedBootYaw(0,rigYaw,undefined,input.turnSide);
  assert.equal(planned,-side*BOOT_MAX_STEP_YAW);
  assert.equal(directionalFootPlan(input,'pivot',0,0).landingFacing,rigYawToHeading(planned));
  // Explicit opposite preference cannot turn a short correction into a long arc.
  assert.equal(plannedBootYaw(0,.25,undefined,-1),.25);
 }
});
test('C1: render interpolation preserves one root and scalar clock across wrap',()=>{
 const a={id:'a',p:pt(20,30),heading:Math.PI-.1,weaponYaw:.2,velocity:12,turning:.3,stride:2,aim:.4};
 const previous=renderSnapshot([a]);
 const b={...a,p:pt(24,34),heading:-Math.PI+.1,weaponYaw:.4,velocity:24,turning:.7,stride:4,aim:.6};
 for(const alpha of [0,.25,.5,.75,1]){
   const frame={previous,alpha};
   const at=interpolatedActor(b,frame);
   assert.ok(Math.abs(at.x-(20+4*alpha))<1e-9);
   assert.ok(Math.abs(at.heading-(Math.PI-.1+.2*alpha))<1e-9);
   assert.ok(Math.abs(interpolatedPoseScalar(b,frame,'turning')-(.3+.4*alpha))<1e-9);
   assert.ok(Math.abs(interpolatedPoseScalar(b,frame,'velocity')-(12+12*alpha))<1e-9);
 }
 assert.deepEqual(previous,renderSnapshot([a]),'render never mutates history');
});

import {fixedStepBudget,FIXED_DT} from '../src/breach-fixed-clock.ts';
import {stage1ContactSite,stage1Snapshot} from './fixtures/breach-stage1-contract-runner.mjs';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {stepCivilianMovement} from '../src/breach-civilian-movement.ts';
test('C1: fixed clock, recorded contacts and render sample time agree at 30, 60 and 120Hz',()=>{
 const run=hz=>withTemporarySiteGeometry(null,()=>{
  const s=create(false),a=team(s)[0];
  a.heading=0;a.weaponYaw=0;
  assert.ok(planMove(s,a.id,pt(205,120)));assert.ok(planWait(s,a.id,6));
  const rec=new MissionRecorder(),ids=s.operators.map(a=>a.id);
  rec.capture(s,true);toggling(s);
  let accum=0,previous,ticks=0;
  for(let i=0;i<hz*3;i++){
   const budget=fixedStepBudget(accum,1/hz);
   accum=budget.remaining;
   for(let k=0;k<budget.steps;k++){
    previous=renderSnapshot(s.operators);
    stepSession(s,FIXED_DT);rec.capture(s);ticks++;
   }
   const alpha=previous?Math.min(1,accum/FIXED_DT):undefined;
   const at=interpolatedPoseTime(s.seconds,alpha);
   const sampled=rec.presentation(at,ids,false,true,true);
   assert.ok(sampled.feet[a.id]);
   assert.equal(interpolatedPoseTime(s.seconds),s.seconds);
   if(previous){
    const root=interpolatedActor(a,{previous,alpha});
    assert.ok(Number.isFinite(root.heading)&&Number.isFinite(root.x));
    assert.ok(at<=s.seconds+1e-9&&at>=s.seconds-FIXED_DT-1e-9);
   }
  }
  assert.equal(ticks,180);
  const before=rec.motion.toArchive();
  for(const time of [s.seconds,0,1.2,s.seconds,1.2]){
   const first=rec.presentation(time,ids);
   assert.deepEqual(rec.presentation(time,ids),first);
  }
  assert.deepEqual(rec.motion.toArchive(),before);
  return {outcome:stage1Snapshot(s),archive:before};
 });
 const reference=run(60);
 assert.deepEqual(run(30),reference);assert.deepEqual(run(120),reference);
 assert.equal(interpolatedPoseTime(0,.5),0);
 assert.equal(interpolatedPoseTime(2,undefined),2);
});
test('C1: civilian movement can supply a bearing without writing over escort attention',()=>{
 const spec={id:'c1-civil',role:'resident',persona:'steady',activity:'idle',position:pt(120,120),heading:1.2,roomId:'open',routine:[],appearanceSeed:12};
 const normal=createCivilian(spec),deferred=createCivilian(spec);
 for(const c of [normal,deferred]){c.state='escorted';c.goal=pt(150,120);}
 const clear=()=>true,occupied=()=>false;
 const direction=stepCivilianMovement(deferred,1,1/60,clear,occupied,undefined,true);
 stepCivilianMovement(normal,1,1/60,clear,occupied);
 assert.equal(deferred.heading,1.2);
 assert.equal(direction,normal.heading);
 deferred.heading=direction;
 assert.deepEqual(deferred,normal);
});
test('C1: real hostile and friendly facing observations are observational',()=>{
 const run=observe=>withTemporarySiteGeometry(null,()=>{
  const s=newSession(0,undefined,'full-view','small','hold',stage1ContactSite());
  const frames=[];
  if(observe)for(const a of s.operators)observeFacingTicks(a,frame=>frames.push({id:a.id,side:a.side,t:s.seconds,...frame}));
  try{
   toggling(s);
   const snapshots=[];
   for(let i=0;i<300&&s.phase==='running';i++){
    stepSession(s,FIXED_DT);
    if(i%30===0)snapshots.push(stage1Snapshot(s));
   }
   return {snapshots,frames};
  }finally{for(const a of s.operators)observeFacingTicks(a);}
 });
 const plain=run(false),observed=run(true);
 assert.deepEqual(observed.snapshots,plain.snapshots);
 assert.ok(observed.frames.some(f=>f.side==='red'&&f.claims.length),'fixture must exercise NPC facing');
 assert.ok(observed.frames.every(f=>Number.isFinite(f.actualDelta)&&Number.isFinite(f.angularRate)));
 assert.ok(observed.frames.every(f=>f.commits<=1),'all fixed-tick actors share one physical turn budget');
 console.log('C1 hostile facing audit',JSON.stringify({samples:observed.frames.filter(f=>f.side==='red').length,
  multipleCommits:observed.frames.filter(f=>f.side==='red'&&f.commits>1).length,
  directCorrections:observed.frames.filter(f=>f.side==='red'&&Math.abs(f.directDelta)>1e-6).length}));
});

test('C1 NPC trial: one actual turn per tick without changing existing idle requested-error reset policy',()=>{
 const a={side:'red',heading:0,turning:.4,velocity:0,plan:[]},h=1/60;
 const frames=[];observeFacingTicks(a,f=>frames.push(f));
 beginFacingTick(a,h);assert.equal(a.turning,.4);
 const dt=claimFacing(a,'attention',Math.PI/2,h);
 commitFacingDelta(a,Math.PI/2,dt,6.5);
 const first=a.heading;
 assert.equal(claimFacing(a,'combat',-Math.PI/2,h),0);
 commitFacingDelta(a,-Math.PI/2,h,6.5);
 assert.equal(a.heading,first);assert.equal(a.turning,Math.PI/2);
 endFacingTick(a);
 assert.equal(frames[0].commits,1);
 assert.equal(frames[0].owner,'attention');
 assert.ok(Math.abs(frames[0].angularRate-6.5)<1e-8);
 observeFacingTicks(a);
});
