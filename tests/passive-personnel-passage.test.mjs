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
