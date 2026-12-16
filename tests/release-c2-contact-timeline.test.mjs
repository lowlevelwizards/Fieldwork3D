import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFootEvents,ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
import {createFootstepScheduler,validatedReplayFeet,classifyContactAnchor} from '../src/breach-footsteps.ts';
import {beginHybridContact,advanceHybridContact,hybridFootTarget} from '../src/breach-hybrid-contact.ts';
import {newSession,team,planMove,planWait,toggling,stepSession} from '../src/breach-game.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {withTemporarySiteGeometry} from '../src/breach-core.ts';
import {stage1DoorSite,stage1Snapshot} from './fixtures/breach-stage1-contract-runner.mjs';
const pt=(x,y)=>({x,y});
const input={time:0,position:pt(100,100),rootYaw:0,facingYaw:0,travelYaw:0,speed:24,turning:0,posture:'stand',injury:0,down:false,gait:'walk'};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' differs from '+b);
test('C2 shared phase geometry preserves exact support and smooth swing through yaw wrap',()=>{
 const f=createFootstepScheduler().feet[0];
 f.plantedAt=pt(100,94);f.swingFrom=pt(100,94);f.swingTo=pt(110,94);
 f.worldYaw=3.05;f.fromYaw=f.worldYaw;f.targetYaw=-3.05;
 f.reason='turn';beginHybridContact(f,input);
 const e={at:0,from:f.swingFrom,to:f.swingTo,fromYaw:f.fromYaw,toYaw:f.targetYaw,
  unload:f.phaseDuration,swing:f.swingDuration,landing:f.landingDuration,recovery:f.recoveryDuration,lift:f.swingLift,reason:f.reason};
 const initial=structuredClone(f);
 for(let i=0;i<=240;i++){
  const time=i/480;
  const step=structuredClone(initial);
  advanceHybridContact(step,time);
  const a=hybridFootTarget(step,{...input,time}),b=sampleFootEvents([e],time);
  assert.equal(a.phase,b.phase);assert.equal(a.contact,b.contact);
  for(const key of ['height','worldYaw','progress','pitch'])near(a[key],b[key]);
  near(a.position.x,b.position.x);near(a.position.y,b.position.y);
  assert.equal(a.reason,b.reason);
 }
});
test('C2 duplicate production captures do not advance gait, including terminal snapshot',()=>withTemporarySiteGeometry(null,()=>{
 const run=duplicates=>{
  const s=newSession(0,undefined,'full-view','small','hold',stage1DoorSite());
  const a=team(s)[0],r=new MissionRecorder();
  assert.ok(planMove(s,a.id,pt(310,350)));assert.ok(planWait(s,a.id,3));
  r.capture(s,true);toggling(s);
  for(let i=0;i<300&&s.phase==='running';i++){
   stepSession(s,1/60);r.capture(s);
   if(duplicates){
    const before=r.motion.toArchive();
    r.capture(s,true);r.capture(s,true);
    assert.deepEqual(r.motion.toArchive(),before);
   }
  }
  r.capture(s,true);
  return {motion:r.motion.toArchive(),outcome:stage1Snapshot(s)};
 };
 assert.deepEqual(run(true),run(false));
}));
test('C2 pre-GO insertion at zero replaces rather than advances initial support',()=>withTemporarySiteGeometry(null,()=>{
 const s=newSession(0,undefined,'full-view','small','hold',stage1DoorSite()),a=team(s)[0];
 const r=new ReplayMotionRecorder(),world=sessionWorldGeometry(s);
 r.record(0,s.operators,s.doors,world);
 a.p=pt(210,190);a.heading=.3;
 r.record(0,s.operators,s.doors,world);
 const reference=new ReplayMotionRecorder();
 reference.record(0,s.operators,s.doors,world);
 assert.deepEqual(r.toArchive(),reference.toArchive());
}));
test('C2 support identity is stable until actual touchdown and seeks do not mutate film',()=>{
 const e={at:1,from:pt(100,94),to:pt(110,94),fromYaw:0,toYaw:.2,unload:.04,swing:.2,landing:.06,recovery:.08,lift:2,reason:'turn'};
 const mark=p=>({at:0,from:p,to:p,fromYaw:0,toYaw:0,unload:0,swing:0,landing:0,recovery:0,lift:0});
 const data={schemaVersion:1,actors:[{id:'a',feet:[[mark(e.from),e],[mark(pt(100,106))]],travelYaw:0,
  travelYawEvents:[{at:0,yaw:0}],pelvisYawEvents:[{at:0,yaw:0}],accelEvents:[{at:0,acceleration:0}]}],doors:[]};
 const r=new ReplayMotionRecorder();r.loadArchive(data);
 const read=t=>r.contactEvidence('a',t,input.position);
 assert.equal(read(.5)[0].supportIndex,0);
 assert.equal(read(1.02)[0].eventIndex,1);assert.equal(read(1.02)[0].supportIndex,0);
 assert.equal(read(1.1)[0].supportIndex,null);assert.equal(read(1.3)[0].supportIndex,1);
 const after=read(1.3);read(.5);assert.deepEqual(read(1.3),after);
 assert.equal(r.touchdownsBetween(0,2,['a']).length,1);
 assert.deepEqual(r.touchdownsBetween(1.3,1.3,['a']),[]);
 assert.deepEqual(r.toArchive(),data);
});
test('C2 visible recovery is classified without inventing a recorded touchdown',()=>{
 const valid={position:pt(100,106),height:0,worldYaw:0,phase:'planted',contact:true};
 const stale={...valid,position:pt(180,94)};
 const original=[stale,valid],before=structuredClone(original),w=[];
 assert.equal(classifyContactAnchor(input.position,stale),'outside-center-reach');
 assert.equal(classifyContactAnchor(input.position,{...valid,position:pt(NaN,0)}),'nonfinite-anchor');
 const displayed=validatedReplayFeet(input,original,x=>w.push(x));
 assert.equal(w.length,1);assert.equal(w[0].reason,'outside-center-reach');
 assert.strictEqual(w[0].source,stale);assert.strictEqual(w[0].display,displayed[0]);
 assert.strictEqual(displayed[1],valid);assert.deepEqual(original,before);
 assert.notDeepEqual(displayed[0].position,stale.position);
});

import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {sampleOperatorFootContacts} from '../src/breach-operator-lower-body.ts';
test('C2 missing live film does not launch a private render gait; historical fallback remains explicit',()=>{
 const rig=createOperatorRig('c2-live','blue',true);
 const origins=[];
 try{
  const pose={x:100,z:100,heading:0,seconds:1,turning:0,posture:'stand',injury:0,down:false,aiming:false,
   contactTimeline:'live',observeContactSource:source=>origins.push(source)};
  for(let i=0;i<20;i++)sampleOperatorFootContacts(rig,{...pose,x:100+i,seconds:1+i/60},60,1,0);
  assert.equal(rig.footsteps.initialized,false,'live missing film may not start a private scheduler');
  assert.ok(origins.every(s=>s==='missing-timeline'));
  const recorded=[{position:pt(100,94),height:0,worldYaw:0,phase:'planted',contact:true},
    {position:pt(100,106),height:0,worldYaw:0,phase:'planted',contact:true}];
  assert.deepEqual(sampleOperatorFootContacts(rig,{...pose,replayFeet:recorded},0,0,0),recorded);
  assert.equal(origins.at(-1),'timeline');assert.equal(rig.footsteps.initialized,false);
  sampleOperatorFootContacts(rig,{...pose,contactTimeline:'historical'},0,0,0);
  assert.equal(origins.at(-1),'missing-timeline');assert.equal(rig.footsteps.initialized,true);
 }finally{rig.dispose();}
});
