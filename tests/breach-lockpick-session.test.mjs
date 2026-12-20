/** Run the player-authored order through the actual motor, tool and HUD feed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,planMove,planWatch,planEntryTool,planWait,stepSession,toggling,setStartPace,deletePlanNode} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {rememberDoorObservation} from '../src/breach-intel.ts';
import {ExecutionNoticeFeed} from '../src/ui/execution-feedback.ts';
import {ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {rotate} from '../src/breach-facing-authority.ts';
import {angleDifference} from '../src/breach-plan.ts';
const p=(x,y)=>({x,y});
function setup(side=1,pace='walk',cover=[]){
 const door={id:'ENTRY',a:p(290,260),b:p(332,260),kind:'hinged',
  hinge:side===1?'a':'b',swing:1,open:false,openedAt:-1,locked:true,
  lockSide:side===1?'positive':'negative'};
 const site={seed:31045,name:'Lockpick approach regression',training:true,
  layout:'corridor',rooms:[],roomCount:0,
  walls:[{a:p(90,260),b:door.a},{a:door.b,b:p(550,260)}],
  doors:[door],cover,windows:[],entrance:p(311,260),
  spawn:[p(300,260+side*44),p(400,100),p(440,110),p(485,120)],
  enemies:[],objective:p(520,450),extract:p(520,460),
  bounds:{minX:0,minY:0,maxX:640,maxY:500}};
 const s=newSession(0,undefined,'full-view','standard','hold',site);
 const a=team(s)[0],d=s.doors[0];s.operators=[a];a.p=site.spawn[0];a.heading=0;
 setStartPace(s,a.id,pace);
 rememberDoorObservation(s.intel,d);
 return {s,a,d};
}
for(const [side,pace] of [[1,'walk'],[-1,'run']]){
 test('Pick Lock approaches and starts working on the '+(side===1?'positive':'negative')+' side with '+pace+' pace',()=>{
  const {s,a,d}=setup(side,pace);
  try{
   assert.ok(planEntryTool(s,a.id,d.id,'pick'));
   let moved=false,worked=false,interrupted=false;
   const start={...a.p};
   toggling(s);
   for(let i=0;i<840&&a.plan.length;i++){
    stepSession(s,1/60);
    assert.ok((a.p.y-260)*side>0,'no crossing a closed door');
    moved||=Math.hypot(a.p.x-start.x,a.p.y-start.y)>6;
    if(a.actionTimer>0){
     assert.ok(moved);
     assert.equal(a.physicalContact?.anchor.id,d.id+':keyway');
     assert.equal(a.physicalContact?.releasedAt,null);
     assert.equal(a.velocity,0);
     worked=true;
    }
    if(!interrupted&&a.actionTimer>.5){
     a.lastHitAt=s.seconds;
     stepSession(s,1/60);
     assert.equal(a.actionTimer,0);
     assert.equal(d.locked,true);
     assert.notEqual(a.physicalContact?.releasedAt,null);
     interrupted=true;
    }
   }
   assert.ok(worked&&interrupted,'real hand contact began, was interrupted, and resumed');
   assert.equal(a.lastFailedOrder,null);
   assert.equal(a.pace,pace,'interaction does not rewrite movement settings');
   assert.equal(d.locked,false);
   assert.equal(d.open,false);
   assert.equal(d.openFraction,0);
   assert.equal(a.plan.length,0);
   assert.notEqual(a.physicalContact?.releasedAt,null);
  }finally{activateSite(null);}
 });
}
test('changed door cancels only Pick Lock and keeps its warning visible after the next order starts',()=>{
 const {s,a,d}=setup();
 try{
  assert.ok(planEntryTool(s,a.id,d.id,'pick'));
  assert.ok(planWait(s,a.id,1));
  const [pick,next]=a.plan;
  const feed=new ExecutionNoticeFeed(),scope=()=>({session:s,actors:[a],seconds:s.seconds,phase:'running'});
  toggling(s);
  for(let i=0;i<300&&a.actionTimer<=0&&a.plan[0]===pick;i++)stepSession(s,1/60);
  assert.ok(a.actionTimer>0,'picking actually started');
  feed.update(s.events,'running',0,s.executionEvents,scope());
  d.jammed=true;
  stepSession(s,1/60);
  assert.equal(d.locked,true);
  assert.equal(a.plan[0],next);
  assert.match(a.lastFailedOrder?.reason??'',/PHYSICALLY OBSTRUCTED/);
  assert.notEqual(a.physicalContact?.releasedAt,null);
  stepSession(s,1/60);
  const notice=feed.update(s.events,'running',100,s.executionEvents,scope());
  assert.equal(notice?.label,'PICK LOCK FAILED');
  assert.equal(notice?.orderId,pick.id);
  assert.match(notice.text,/PHYSICALLY OBSTRUCTED/);
 }finally{activateSite(null);}
});
test('blocked handle gives a terminal reason without picking or opening at a distance',()=>{
 // The route can reach the door in the authored plan. New furniture
 // occupying its near side at execution leaves no legal stance.
 const {s,a,d}=setup();
 try{
  assert.ok(planEntryTool(s,a.id,d.id,'pick'));
  s.coverState.push({x:322,y:276,w:84,h:18,id:'TEST-BLOCK'});
  s.objectRevision++;
  toggling(s);
  for(let i=0;i<600&&a.plan.length;i++){
   stepSession(s,1/60);assert.equal(a.actionTimer,0);
  }
  assert.equal(a.plan.length,0);
  assert.match(a.lastFailedOrder?.reason??'',/CANNOT REACH HANDLE|APPROACH BLOCKED/);
  assert.equal(d.locked,true);
  assert.equal(d.open,false);
 }finally{activateSite(null);}
});
test('deleting a paused pick order releases its contact without unlocking',()=>{
 const {s,a,d}=setup();
 try{
  assert.ok(planEntryTool(s,a.id,d.id,'pick'));
  const pick=a.plan[0];
  toggling(s);
  for(let i=0;i<300&&a.actionTimer<=0&&a.plan[0]===pick;i++)stepSession(s,1/60);
  assert.ok(a.actionTimer>0);
  toggling(s);
  assert.ok(deletePlanNode(s,a.id,pick.id));
  toggling(s);
  stepSession(s,1/60);
  assert.notEqual(a.physicalContact?.releasedAt,null);
  assert.equal(d.locked,true);
  assert.equal(d.open,false);
  assert.equal(a.completedOrders,0);
 }finally{activateSite(null);}
});

test('a finished pick releases both boots and body into a moving WATCH reversal',()=>{
 const {s,a,d}=setup(),motion=new ReplayMotionRecorder(),world=sessionWorldGeometry(s);
 const tick=()=>{stepSession(s,1/60);motion.record(s.seconds,[a],s.doors,world);};
 try{
  assert.ok(planEntryTool(s,a.id,d.id,'pick'));
  toggling(s);
  for(let i=0;i<800&&a.plan.length;i++)tick();
  assert.equal(d.locked,false);
  const watch=p(a.p.x,a.p.y+100);
  toggling(s);
  assert.ok(planWatch(s,a.id,watch,undefined,'here'));
  assert.ok(planMove(s,a.id,p(a.p.x+60,a.p.y+75)));
  toggling(s);
  for(let i=0;i<230;i++){
   tick();
   const feet=motion.contactEvidence(a.id,s.seconds,a.p);
   assert.ok(feet.every(f=>f.validity==='valid'));
   const yaw=motion.presentation(s.seconds,[a.id],false).pelvisYaw[a.id];
   if(i>=75)assert.ok(Math.abs(angleDifference(-yaw,a.heading))<.55,'pelvis lag on tick '+i);
  }
  assert.equal(a.plan.length,0);
  assert.ok(Math.abs(angleDifference(a.heading,Math.atan2(watch.y-a.p.y,watch.x-a.p.x)))<.08);
 }finally{activateSite(null);}
});

test('door-side action turns cannot strand a boot behind a moving operator',()=>{
 const {s,a}=setup(),world=sessionWorldGeometry(s);
 try{
  // Recorded motor inputs isolate the foot planner from route selection.
  for(const [gap,start,turn] of [[10,5,0],[9,1,1],[6,1,0]]){
   const motion=new ReplayMotionRecorder();
   a.heading=start*Math.PI/16;a.p=p(321,260+gap);
   a.aimInstruction={mode:'track',point:p(100,150)};
   a.plan=[{kind:'tool'}];
   const swings=[0,0];
   for(let i=0;i<260;i++){
    if(i===20)a.plan=[{kind:'move',p:p(480,260+gap)}];
    if(i===160)a.plan=[];
    a.heading+=i<20?-.09:i<44?.125*turn/4:i>=160&&i<176?.1:0;
    a.velocity=i>=20&&i<160?50:0;a.p.x+=a.velocity/60;
    motion.record(i/60,[a],s.doors,world);
    const feet=motion.contactEvidence(a.id,i/60,a.p);
    if(i>=100&&i<160)feet.forEach((f,j)=>{if(!f.target.contact)swings[j]++;});
    if(i>=205)assert.ok(feet.every(f=>f.validity==='valid'));
   }
   assert.ok(swings.every(n=>n>0),'both boots must continue stepping');
   const end=motion.presentation(259/60,[a.id],false);
   assert.ok(Math.abs(angleDifference(-end.pelvisYaw[a.id],a.heading))<.12);
   const replay=new ReplayMotionRecorder();
   replay.loadArchive(motion.toArchive());
   assert.deepEqual(replay.presentation(259/60,[a.id],false),end);
  }
 }finally{activateSite(null);}
});

test('a WATCH half-turn beside a closed door takes the open arc on either side',()=>{
 try{
  for(const side of [1,-1]){
   const {s,a}=setup(side);
   a.p=p(311,260+side*10);a.heading=0;a.velocity=0;
   for(let i=0;i<30;i++){
    const last=a.heading;
    rotate(a,-side*Math.PI,1/60,s,'attention');
    assert.ok((a.heading-last)*side>=-1e-6);
   }
   assert.ok(Math.abs(a.heading-side*Math.PI)<.01);
  }
 }finally{activateSite(null);}
});
