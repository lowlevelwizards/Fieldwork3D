import test from 'node:test';
import assert from 'node:assert/strict';
import {activateSite} from '../src/breach-core.ts';
import {newSession,team,stepSession} from '../src/breach-game.ts';
import {authoredAttentionHeading} from '../src/breach-order-lifecycle.ts';
import {observeFacingTicks} from '../src/breach-facing-authority.ts';
import {handlingIntentForMovement} from '../src/breach-handling-context.ts';
import {ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {correctionMotorClear} from '../src/breach-fire-recovery-policy.ts';
import {angleDifference} from '../src/breach-plan.ts';

const start={x:130,y:130}, dest={x:255,y:130};
const site={seed:31059,name:'MOVING ATTENTION',layout:'open',training:true,
 rooms:[],roomCount:0,walls:[],doors:[],cover:[],windows:[],entrance:start,
 spawn:[start,{x:75,y:220},{x:75,y:270},{x:75,y:320}],enemies:[],
 objective:{x:600,y:360},extract:{x:600,y:360},bounds:{minX:0,minY:0,maxX:650,maxY:400}};
const prep=(instruction,node={})=>{
 const s=newSession(0,undefined,'full-view','standard','hold',site),a=team(s)[0];
 s.phase='running';s.started=true;
 Object.assign(a,{p:{...start},priorP:{...start},heading:0,weaponYaw:0,
  velocity:0,pace:'walk',aim:0,aimInstruction:instruction,
  plan:[{id:600,kind:'move',p:{...dest},...node}]});
 return {s,a};
};
function run(instruction,node){
 const {s,a}=prep(instruction,node),frames=[];
 observeFacingTicks(a,f=>frames.push(f));
 const speeds=[],leads=[],points=[];
 for(let i=0;i<66;i++){
  stepSession(s,1/60);
  points.push({...a.p});
  if(i>=30){speeds.push((a.p.x-points[i-1].x)*60);leads.push(Math.abs(angleDifference(a.heading,a.weaponYaw)));}
 }
 const direction=authoredAttentionHeading(s,a);
 return {speed:speeds.reduce((x,y)=>x+y)/speeds.length,direction,points,a,frames,
  maxLead:Math.max(...leads)};
}
const look={mode:'fixed',angle:Math.PI/2,source:'look'};
const watch={mode:'track',point:{x:150,y:230}};
const stack={...watch,source:'stack'};
const stackNode={stackDoorId:'template',moveMode:'strafe',aimLabel:'pie',aimMode:'track',aimPoint:watch.point};

test('fixed-tick movement measurement: ordinary, fixed LOOK, tracking WATCH and distant generated stack',()=>{
 try{
  const measured=[run(null),run(look),run(watch),run(stack,stackNode)];
  console.log('Stage 7 travel sample, map units/s',measured.map(v=>+v.speed.toFixed(1)));
  const [plain,fixed,tracking,generated]=measured;
  assert.ok(Math.abs(plain.speed-52.5)<1);
  assert.ok(Math.abs(fixed.speed/plain.speed-.70)<.02);
  assert.ok(Math.abs(tracking.speed/plain.speed-.70)<.02);
  assert.ok(Math.abs(generated.speed-38.1)<1,'same generated pace as the baseline');
  assert.equal(plain.direction,null);assert.equal(generated.direction,null);
  assert.equal(fixed.direction,look.angle);
  assert.strictEqual(tracking.a.aimInstruction,watch);
  for(const v of [fixed,tracking]){
    assert.ok(v.points.at(-1).x>start.x+25,'feet continue moving during facing');
    assert.ok(Math.abs(angleDifference(v.a.heading,v.direction))<.15);
    assert.ok(v.maxLead<=.45001);
    assert.ok(v.frames.every(f=>f.commits<=1),'one body turn per fixed tick');
  }
  const visual={running:false,squeezing:false,traversing:false,reloading:false,treating:false,
   hasContact:false,hasAuthoredWatch:false,doorAhead:true,speed:38,order:{kind:'move'}};
  assert.equal(handlingIntentForMovement(visual),'move');
  assert.equal(handlingIntentForMovement({...visual,hasAuthoredWatch:true}),'look');
 }finally{activateSite(null);}
});

test('fixed LOOK uses the recorded moving gait without dragging a planted boot',()=>{
 const {s,a}=prep(look),world=sessionWorldGeometry(s),motion=new ReplayMotionRecorder();
 try{
  let before,swings=0,plants=0;
  for(let i=0;i<120;i++){
   stepSession(s,1/60);
   motion.record(s.seconds,[a],s.doors,world);
   const feet=motion.contactEvidence(a.id,s.seconds,a.p);
   for(const [i,foot] of feet.entries()){
    if(!foot.target.contact)swings++;
    if(foot.supportIndex!==null&&before?.[i].supportIndex===foot.supportIndex){
     plants++;assert.deepEqual(foot.target.position,before[i].target.position);
    }
    assert.equal(foot.validity,'valid');
   }
   before=feet;
  }
  assert.ok(a.p.x>start.x+60&&swings>10&&plants>70);
 }finally{activateSite(null);}
});
test('a correction sweeps people, avoids an undisclosed room and retains useful cover',()=>{
 const {s,a}=prep(null);
 try{
  const world=sessionWorldGeometry(s),goal={x:130,y:120};
  assert.equal(correctionMotorClear(a,goal,s,world),true);
  const peer=team(s)[1];peer.p={x:147,y:119};
  assert.equal(correctionMotorClear(a,goal,s,world),false,'new body intersects swept corridor');
  peer.p={x:70,y:230};
  const room={id:'unseen',x:113,y:95,w:34,h:31};
  const localRoom={...world,site:{...s.site,rooms:[room]}};
  s.intel.rooms.delete(room.id);
  assert.equal(correctionMotorClear(a,goal,s,localRoom),false);
  s.intel.rooms.add(room.id);
  assert.equal(correctionMotorClear(a,goal,s,localRoom),true);
  // Still clear as a footpath, but backing up leaves usable cover.
  const cover={x:152,y:130,w:12,h:8,topHeight:25};
  a.coverStanceSource='cover:0';
  const localCover={...world,someCoverNearPoint:(_p,_r,match)=>match(cover,0)};
  assert.equal(correctionMotorClear(a,{x:120,y:130},s,localCover),false);
 }finally{activateSite(null);}
});
test('a hinged leaf sweep vetoes an otherwise clear corrective destination',()=>{
 const {s,a}=prep(null),world=sessionWorldGeometry(s);
 try{
  a.p={x:142,y:131};
  const goal={x:153,y:131};
  const door={id:'moving',a:{x:132,y:112},b:{x:170,y:112},
   open:true,openedAt:0,openFraction:0,swing:-1};
  s.doors=[{...door,open:false}];
  assert.equal(correctionMotorClear(a,goal,s,world),true,'outside the stationary leaf');
  s.doors=[door];
  assert.equal(correctionMotorClear(a,goal,s,world),false,'inside the leaf sweep');
 }finally{activateSite(null);}
});

test('sprint clears LOOK; ordinary travel releases a generated entry sector',()=>{
 const sprint=prep(look,{moveMode:'sprint'}),afterEntry=prep({
  mode:'fixed',source:'entry',angle:Math.PI/2
 });
 try{
  stepSession(sprint.s,1/60);
  assert.equal(sprint.a.aimInstruction,null);
  stepSession(afterEntry.s,1/60);
  assert.equal(afterEntry.a.aimInstruction,null);
 }finally{activateSite(null);}
});
