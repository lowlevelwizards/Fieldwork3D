import test from 'node:test';
import assert from 'node:assert/strict';
import {captureMotionFrameOrigins,buildMotionFrameProposals} from '../src/breach-motion-frame-input.ts';
import {resolveMovementFrame} from '../src/breach-movement-authority.ts';
const p=(x,y=0)=>({x,y});
const actor=(id,side,x,extra={})=>({id,side,p:p(x),health:4,...extra});
const civil=(id,x,extra={})=>({id,p:p(x),health:2,...extra});
function frame(operators,civilians,move,clear=()=>true){
 const origins=captureMotionFrameOrigins(operators,civilians);
 move();
 return resolveMovementFrame(buildMotionFrameProposals(operators,civilians,origins),clear);
}
test('operator escapes the sandwich between a surrendered suspect and following civilian',()=>{
 const blue=actor('blue','blue',0),suspect=actor('suspect','red',5,{surrendered:true});
 const follower=civil('follower',-5,{state:'escorted',following:'blue'});
 for(let i=0;i<30;i++){
  const [decision]=frame([blue,suspect],[follower],()=>{blue.p=p(blue.p.x+1)});
  assert.equal(decision.blocked,null);
  assert.deepEqual(decision.point,blue.p);
 }
 assert.equal(blue.p.x,30);
});
test('passive bodies do not cancel real geometry or active hostile collision',()=>{
 const blue=actor('blue','blue',0),suspect=actor('suspect','red',10,{surrendered:true});
 const dead=actor('dead','red',8,{health:0});
 const civilian=civil('civil',7,{state:'compliant'});
 let decisions=frame([blue,suspect,dead],[civilian],()=>{blue.p=p(14)},()=>false);
 assert.equal(decisions[0].blocked,'geometry');
 blue.p=p(0);suspect.surrendered=false;
 decisions=frame([blue,suspect,dead],[civilian],()=>{blue.p=p(14)});
 assert.equal(decisions[0].blocked,'actor');
});
test('escorted civilians can escape overlapping passive crowds without losing custody',()=>{
 const suspect=actor('suspect','red',8,{surrendered:true,restrained:true});
 const follower=civil('follower',0,{state:'escorted',following:'leader'});
 const bystander=civil('bystander',10,{state:'compliant'});
 const decisions=frame([suspect],[follower,bystander],()=>{follower.p=p(12)});
 assert.equal(decisions[1].blocked,null);
 assert.equal(follower.following,'leader');
 assert.equal(follower.state,'escorted');
});
test('multiple downed people across a corridor are not movement obstacles',()=>{
 const blue=actor('blue','blue',0);
 const bodies=[actor('one','red',5,{health:0}),actor('two','blue',10,{health:0})];
 const decisions=frame([blue,...bodies],[civil('three',15,{health:0})],()=>{blue.p=p(20)});
 assert.equal(decisions[0].blocked,null);
});

import {civilianYieldStep} from '../src/breach-personnel-yield.ts';
test('cooperative civilian yielding is bounded and never required for passage',()=>{
 const at=p(12,2),people=[{id:'operator',p:p(1),priorP:p(0)}];
 const next=civilianYieldStep(at,people,1/60,()=>true,()=>false);
 assert.ok(next);
 assert.ok(Math.hypot(next.x-at.x,next.y-at.y)<=.65);
 assert.ok(Math.hypot(next.x-1,next.y)>Math.hypot(at.x-1,at.y));
 assert.equal(civilianYieldStep(at,people,1/60,()=>false,()=>false),null);
 assert.equal(civilianYieldStep(at,people,1/60,()=>true,()=>true),null);
 assert.equal(civilianYieldStep(at,[{id:'idle',p:p(1),priorP:p(1)}],1/60,()=>true,()=>false),null);
});

import {personnelPassPose} from '../src/breach-personnel-yield.ts';
test('passage shoulder cue is bounded, mirrored and fades at separation',()=>{
 const left=personnelPassPose(p(0),0,[p(10,8)]);
 const right=personnelPassPose(p(0),0,[p(10,-8)]);
 assert.ok(left.weight>0&&left.weight<=1);
 assert.ok(Math.abs(left.turn)<=.22);
 assert.equal(left.turn,-right.turn);
 assert.deepEqual(personnelPassPose(p(0),0,[p(50)]),{weight:0,turn:0});
});
