import test from 'node:test';
import assert from 'node:assert/strict';
import {beginFacingTick,endFacingTick,claimFacing,facingOwner} from '../src/breach-facing-authority.ts';
import {rotate,beginOrder,aimHeading,authoredAttentionHeading} from '../src/breach-order-lifecycle.ts';
import {incomingHitFacing} from '../src/breach-combat-reactions.ts';
import {activateSite} from '../src/breach-core.ts';
import {newSession,team,planMove,planWatch,planWait,toggling,stepSession} from '../src/breach-game.ts';
import {angleDifference} from '../src/breach-plan.ts';
const h=1/60,pt=(x,y)=>({x,y});
const stage={seed:1807,name:'RELEASE D',layout:'corridor',training:true,rooms:[],roomCount:0,doors:[],cover:[],walls:[],
 entrance:pt(120,120),spawn:[pt(120,120),pt(115,220),pt(135,240),pt(145,260)],enemies:[],windows:[],objective:pt(330,120),extract:pt(330,120),bounds:{minX:0,minY:0,maxX:400,maxY:320}};
const session=()=>newSession(0,undefined,'full-view','standard','hold',stage);
test('a fixed tick accepts one actual rotation and later fire cannot add or cancel it',()=>{
 const a={side:'blue',heading:0,turning:9,velocity:0,pivotEpisode:null};
 beginFacingTick(a,h);assert.equal(a.turning,0);
 rotate(a,Math.PI/2,h,undefined,'attention');const yaw=a.heading;
 assert.ok(yaw>0&&yaw<=.101);assert.equal(facingOwner(a),'attention');
 rotate(a,-Math.PI/2,h,undefined,'combat');assert.equal(a.heading,yaw);
 endFacingTick(a);beginFacingTick(a,h);
 rotate(a,Math.PI/2,h,undefined,'attention');assert.ok(a.heading>yaw);
 endFacingTick(a);
});
test('physical motor correction and aligned danger still own the tick',()=>{
 const a={side:'blue',heading:0,turning:0,velocity:0};
 beginFacingTick(a,h);a.heading=.06;
 assert.equal(claimFacing(a,'attention',1,h),0);endFacingTick(a);
 beginFacingTick(a,h);assert.equal(claimFacing(a,'danger',a.heading,h),h);
 assert.equal(claimFacing(a,'combat',-1,h),0);endFacingTick(a);
});
test('watch survives temporary physical tasks and returns; sprint intentionally releases',()=>{
 const s=session(),a=team(s)[0];try{
  const target=pt(a.p.x,a.p.y+80);a.aimInstruction={mode:'track',point:target};
  const door={id:17,kind:'door',p:{...a.p}};
  a.plan=[door];beginOrder(a,door,s.doors);
  assert.deepEqual(a.aimInstruction.point,target);
  assert.equal(authoredAttentionHeading(s,a),null);
  const wait={id:18,kind:'wait',p:{...a.p}};a.plan=[wait];beginOrder(a,wait,s.doors);
  assert.equal(aimHeading(a),Math.PI/2);assert.equal(authoredAttentionHeading(s,a),Math.PI/2);
  const sprint={id:19,kind:'move',p:{...a.p},moveMode:'sprint'};
  a.plan=[sprint];beginOrder(a,sprint,s.doors);assert.equal(a.aimInstruction,null);
 }finally{activateSite(null);}
});
test('incoming hit holds attention through alignment, then expires',()=>{
 assert.equal(incomingHitFacing(Math.PI,0,.5,{retainAligned:true}),Math.PI);
 assert.equal(incomingHitFacing(Math.PI,0,1.21,{retainAligned:true}),null);
 assert.equal(incomingHitFacing(0,0,.5,{busy:true,retainAligned:true}),null);
});
test('live watch is world-fixed during move and wait, with bounded body turns',()=>{
 const s=session(),a=team(s)[0];try{
  const target=pt(120,35);a.heading=0;a.weaponYaw=0;
  assert.ok(planWatch(s,a.id,target,undefined,'here'));
  assert.ok(planMove(s,a.id,pt(205,120)));assert.ok(planWait(s,a.id,1));
  toggling(s);let max=0,moved=false;
  for(let i=0;i<400&&s.phase==='running'&&a.plan.length;i++){
   const before=a.heading;stepSession(s,h);max=Math.max(max,Math.abs(angleDifference(before,a.heading)));
   moved||=a.p.x>160;
  }
  assert.ok(moved);assert.ok(max<=.126,'bounded body turn '+max);
  assert.deepEqual(a.aimInstruction?.point,target);
  assert.ok(Math.abs(angleDifference(a.heading,Math.atan2(target.y-a.p.y,target.x-a.p.x)))<.15);
 }finally{activateSite(null);}
});
