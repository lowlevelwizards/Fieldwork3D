import test from 'node:test';
import assert from 'node:assert/strict';
import {withTemporarySiteGeometry,activeSite} from '../src/breach-core.ts';
import {newSession,team} from '../src/breach-game.ts';
import {MissionRecorder,} from '../src/breach-replay.ts';
import {footAnchorReachable} from '../src/breach-navigation.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {beginFacingTick,endFacingTick,claimFacing,commitFacingDelta,observeFacingTicks} from '../src/breach-facing-authority.ts';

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
