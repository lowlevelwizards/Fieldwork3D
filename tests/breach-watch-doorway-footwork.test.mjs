import assert from 'node:assert/strict';
import test from 'node:test';
import {activateSite} from '../src/breach-core.ts';
import {newSession,planMove,planWatch,stepSession,team,toggling} from '../src/breach-game.ts';
import {angleDifference} from '../src/breach-plan.ts';
import {ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {uncrossed} from '../src/breach-locomotion.ts';
import {handlingIntentForMovement} from '../src/breach-handling-context.ts';

import {turnHierarchy} from '../src/breach-turn-hierarchy.ts';
import {createLiveGait,advanceLiveGait} from '../src/breach-live-gait.ts';
import {classifyContactAnchor} from '../src/breach-footsteps.ts';

const p=(x,y)=>({x,y}),wall=(a,b)=>({a,b});
const defaultWatch=p(150,220),goal=p(230,120);
function doorway(width,y=112){
 const edge=120-width/2,end=120+width/2;
 return {seed:1807,name:'WATCH DOOR',layout:'corridor',training:true,rooms:[],roomCount:0,
  doors:[{id:'frame',a:p(180,edge),b:p(180,end),open:true,openFraction:1,openedAt:-10,kind:'shutter'}],
  cover:[],walls:[wall(p(180,0),p(180,edge)),wall(p(180,end),p(180,300))],
  entrance:p(110,y),spawn:[p(110,y),p(110,220),p(124,240),p(140,260)],
  enemies:[],windows:[],objective:p(350,120),extract:p(350,120),
  bounds:{minX:0,minY:0,maxX:420,maxY:330}};
}

for(const [width,spawnY,squeezes,watchPoint=defaultWatch] of [
 [21,112,false],[18.5,112,true],[18.5,130,true],
 [18.5,130,true,p(175,125)],[18.5,112,true,p(120,32)],[18.5,106,true,p(230,60)]]){
 const watch=watchPoint;
 test('WATCH and recorded boots survive a '+(squeezes?'required squeeze':'normal off-center doorway turn')+' from y='+spawnY+' towards '+watch.x+','+watch.y,()=>{
  const s=newSession(0,undefined,'full-view','standard','hold',doorway(width,spawnY));
  const a=team(s)[0],world=sessionWorldGeometry(s),motion=new ReplayMotionRecorder();
  try{
   a.firePolicy='hold';
   assert.ok(planWatch(s,a.id,watch,undefined,'here'));
   assert.ok(planMove(s,a.id,goal));
   toggling(s);
   let previous,squeezed=false,firstClearTick=0,swings=0,checked=0,lastFeet,consecutiveCrossed=0;
   for(let i=0;i<390;i++){
    stepSession(s,1/60);
    motion.record(s.seconds,[a],s.doors,world);
    const feet=motion.contactEvidence(a.id,s.seconds,a.p);
    if(a.squeeze)squeezed=true;
    const yaw=motion.presentation(s.seconds,[a.id],false).pelvisYaw[a.id];
    assert.ok(feet.every(f=>f.validity==='valid'),'no render-side anchor substitution at tick '+i);
    for(let j=0;j<2;j++){
     if(!feet[j].target.contact)swings++;
     if(previous&&feet[j].supportIndex!==null&&feet[j].supportIndex===previous[j].supportIndex){
      assert.deepEqual(feet[j].target.position,previous[j].target.position,
       'boot in the same contact episode stays planted');
      checked++;
     }
    }
    if(!a.squeeze&&(!squeezes||a.p.x>191)&&a.p.x>136)
      firstClearTick ||= i;
    if(firstClearTick&&i>firstClearTick+20&&a.p.x>191&&!a.squeeze){
     const expected=Math.atan2(watch.y-a.p.y,watch.x-a.p.x);
     assert.ok(Math.abs(angleDifference(a.weaponYaw,expected))<.19,
      'weapon comes back onto the authored point while the legs finish the route');
    }
    consecutiveCrossed=uncrossed(feet[0].target.position,feet[1].target.position,-yaw,0)?
     0:consecutiveCrossed+1;
    assert.ok(consecutiveCrossed===0,'a turn recovers from crossed support before it becomes a dragged pose');
    previous=feet;lastFeet={feet,yaw};
   }
   assert.equal(squeezed,squeezes);
   assert.ok(checked>150&&swings>40);
   assert.deepEqual(a.aimInstruction?.point,watch);
   assert.ok(a.p.x>220&&a.plan.length===0,'authored MOVE completes');
   assert.ok(uncrossed(lastFeet.feet[0].target.position,lastFeet.feet[1].target.position,
    -lastFeet.yaw,3.5),'the next plants end in an uncrossed stance');
   const archive=new ReplayMotionRecorder();
   archive.loadArchive(motion.toArchive());
   assert.deepEqual(archive.presentation(s.seconds,[a.id],false),motion.presentation(s.seconds,[a.id],false));
  }finally{activateSite(null);}
 });
}
test('WATCH holds the ready pose near a door, but yields to physical door, squeeze and sprint',()=>{
 const visual={running:false,squeezing:false,traversing:false,reloading:false,treating:false,
  hasContact:false,hasAuthoredWatch:true,doorAhead:true,speed:14,order:{kind:'move'}};
 assert.equal(handlingIntentForMovement(visual),'look');
 assert.equal(handlingIntentForMovement({...visual,order:{kind:'door'}}),'door');
 assert.equal(handlingIntentForMovement({...visual,squeezing:true}),'squeeze');
 assert.equal(handlingIntentForMovement({...visual,order:{kind:'move',moveMode:'sprint'}}),'run');
});

test('directional travel at brisk walk speed keeps the recorded feet within reach',()=>{
 const track=createLiveGait(),position=p(0,0);
 let previous,swings=0;
 for(let i=0;i<150;i++){
  // Track fixed facing while the path goes forward, sideways, then diagonally.
  const travelYaw=i<45?0:i<90?1.55:-.8;
  position.x+=Math.cos(travelYaw)*42/60;position.y+=Math.sin(travelYaw)*42/60;
  const feet=advanceLiveGait(track,{time:i/60,position,rootYaw:0,facingYaw:0,
   travelYaw,speed:42,turning:0,posture:'stand',injury:0,down:false,
   gait:'walk',footAllowed:()=>true});
  assert.ok(feet.every(foot=>classifyContactAnchor(position,foot)==='valid'),'no planted fallback on tick '+i);
  assert.ok(uncrossed(feet[0].position,feet[1].position,0,0),'boots do not cross on tick '+i);
  for(let j=0;j<2;j++){
   if(!feet[j].contact)swings++;
   if(previous?.[j].contact&&feet[j].contact)assert.deepEqual(feet[j].position,previous[j].position);
  }
  previous=feet;
 }
 assert.ok(swings>30);
});

test('passive tracked gaze follows the order instead of dragging the weapon pose',()=>{
 const args={pelvisYaw:0,bodyHeading:0,targetHeading:.18,speed:28,aiming:false,tracking:true};
 const regular=turnHierarchy(args);
 const tracking=turnHierarchy({...args,attentionHeading:.72});
 assert.ok(Math.abs(tracking.headYaw+tracking.chestYaw+.72)<.01);
 assert.equal(tracking.chestYaw,regular.chestYaw);
 assert.equal(tracking.extraWeaponYaw,regular.extraWeaponYaw);
 const combat={...args,aiming:true};
 assert.deepEqual(turnHierarchy({...combat,attentionHeading:.72}),turnHierarchy(combat));
});

test('a brisk WATCH reversal settles both boots without repeating a stationary shuffle',()=>{
 for(const [speed,turn,travel] of [[50,2,0],[50,-3.14,0],[34,3.14,3.14]]){
  const gait=createLiveGait(),position=p(0,0);
  let settled;
  for(let i=0;i<340;i++){
   const heading=turn*Math.max(0,Math.min(1,(i-24)/26)),v=i<134?speed:0;
   position.x+=v*Math.cos(travel)/60;position.y+=v*Math.sin(travel)/60;
   const feet=advanceLiveGait(gait,{time:i/60,position,rootYaw:-heading,facingYaw:heading,
    travelYaw:travel,speed:v,watchTravel:v>0,turning:0,posture:'stand',injury:0,down:false,gait:'walk'});
   assert.ok(feet.every(f=>classifyContactAnchor(position,f)==='valid'));
   assert.ok(uncrossed(feet[0].position,feet[1].position,-gait.pelvisYaw,0));
   if(i===280)settled=gait.stepsTaken;
  }
  assert.equal(gait.stepsTaken,settled);
  assert.ok(Math.abs(angleDifference(gait.pelvisYaw,-turn))<.1);
 }
});
