import test from 'node:test';
import assert from 'node:assert/strict';
import {civilianCommandEligible,nearestContextCivilian} from '../src/breach-civilian-context-selection.ts';
import {nearestSuspectContext} from '../src/breach-personnel-context.ts';
import {resolvePhysicalContactEpisode} from '../src/breach-physical-contact-episode.ts';
import {newSession,team,enemies,planCivilianInteraction,toggling,stepSession,debrief} from '../src/breach-game.ts';
import {missionText} from '../src/breach-mission-reporting.ts';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {activateSite} from '../src/breach-core.ts';
import {createInteractionOrderHandler} from '../src/breach-order-interactions.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

const pt=(x,y=0)=>({x,y});
const civ=(id,x,extra={})=>({id,p:pt(x),health:2,state:'compliant',rescueTarget:false,restrained:false,...extra});
const actor={id:'rook',p:pt(0)};
const site=()=>({seed:5101,name:'UT5 contact fixture',layout:'corridor',
 rooms:[{id:'r',x:80,y:100,w:460,h:250,kind:'room',purpose:'floor',tone:1}],
 roomCount:1,walls:[],cover:[],doors:[],windows:[],enemies:[],
 spawn:[pt(300,200),pt(300,235),pt(300,270),pt(300,305)],
 entrance:pt(290,200),objective:pt(100,200),extract:pt(530,200),
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
const session=()=>{
 const s=newSession(0,5101,'full-view','small','hold',site(),{enableCivilians:true});
 const a=team(s)[0];
 for(const other of team(s))if(other!==a)other.health=0;
 for(const e of enemies(s))e.health=0;
 a.p=pt(300,200);a.priorP={...a.p};a.heading=0;a.weaponYaw=0;
 s.mission='secure';s.scenario.objective=pt(100,200);
 const c=createCivilian({id:'civ:ut5',role:'visitor',persona:'steady',activity:'idle',
  position:pt(315,200),heading:0,roomId:'r',appearanceSeed:5});
 c.state='compliant';s.civilians=[c];return {s,a,c};
};
test('UT5 universal restraint is distinct from escort and transport; unavailable persons are not candidates',()=>{
 const c=civ('c',10);
 assert.equal(civilianCommandEligible(c,'restrain','secure','rook'),true);
 assert.equal(civilianCommandEligible({...c,rescueTarget:true},'restrain','secure','rook'),false);
 for(const bad of [{...c,health:0},{...c,state:'incapacitated'},{...c,injuryStage:3},{...c,carriedById:'moss'}])
  for(const action of ['secure','restrain','follow','stop-following'])
   assert.equal(civilianCommandEligible(bad,action,'extract','rook'),false);
 const following={...c,state:'escorted',following:'rook',restrained:true};
 assert.equal(civilianCommandEligible(following,'follow','secure','rook'),false);
 assert.equal(civilianCommandEligible(following,'follow','secure','moss'),true);
 assert.equal(civilianCommandEligible(following,'stop-following','secure','rook'),true);
 assert.equal(civilianCommandEligible(following,'secure','secure','rook'),false);
});
test('UT5 live voice precedes planned endpoint, skips own follower and preserves focused identity',()=>{
 const own=civ('own',5,{state:'escorted',following:'rook'});
 const live=civ('live',60),end=civ('end',500);
 assert.equal(nearestContextCivilian([own,live,end],pt(500),'follow','secure',()=>true,()=>true,'rook',pt(0)),live);
 assert.equal(nearestContextCivilian([end],pt(500),'follow','secure',()=>true,()=>true,'rook',pt(0)),end);
 assert.equal(nearestContextCivilian([live],pt(500),'follow','secure',()=>true,()=>false,'rook',pt(0)),null);
 const suspect={id:'s',p:pt(70),health:3,surrendered:true,restrained:false};
 assert.equal(nearestSuspectContext([suspect],actor,pt(500),'escort',()=>true,()=>true),suspect);
 assert.equal(nearestSuspectContext([suspect],actor,pt(500),'escort',()=>false,()=>true),null);
 assert.equal(nearestSuspectContext([suspect],actor,pt(500),'escort',()=>true,()=>false),null);
});
test('UT5 short observed approach never enlarges contact reach or bypasses geometry',()=>{
 const facts={action:'secure-civilian',from:pt(0),target:pt(35),authoredAt:pt(0),
  targetVisible:true,handLaneClear:true,canStand:()=>true,contactReach:28};
 const result=resolvePhysicalContactEpisode(facts);
 assert.equal(result.kind,'approach');
 assert.ok(Math.hypot(result.goal.x-35,result.goal.y)<=28);
 assert.equal(resolvePhysicalContactEpisode({...facts,targetVisible:false}).kind,'blocked');
 assert.equal(resolvePhysicalContactEpisode({...facts,canStand:()=>false}).kind,'blocked');
 assert.equal(resolvePhysicalContactEpisode({...facts,contactReach:999,target:pt(43)}).kind,'approach');
});
test('UT5 GO rejects a stale custody order without editing the person or spending stock',()=>{
 const {s,a,c}=session();
 try{
  assert.equal(planCivilianInteraction(s,a.id,c.id,'restrain'),true);
  c.carriedById='moss';
  const order=a.plan[0],events=[];
  const handler=createInteractionOrderHandler({notify:(_s,msg)=>events.push(msg),
   battleEvent:()=>{},approach:()=>true,hear:()=>{},liveVisibility:()=>true,movePhysicalProp:()=>false});
  handler(s,a,order,1/60);
  assert.equal(c.restrained,false);assert.equal(a.plan.length,0);
  assert.equal(a.failedOrders,1);
  assert.ok(events.some(e=>e.includes('NO LONGER AVAILABLE')));
 }finally{activateSite(null);}
});
test('UT5 recent impact interrupts unfinished physical contact',()=>{
 const {s,a,c}=session();
 try{
  assert.equal(planCivilianInteraction(s,a.id,c.id,'restrain'),true);
  a.actionTimer=.5;s.seconds=3;a.lastHitAt=3;
  const handler=createInteractionOrderHandler({notify:()=>{},battleEvent:()=>{},
   approach:()=>true,hear:()=>{},liveVisibility:()=>true,movePhysicalProp:()=>false});
  handler(s,a,a.plan[0],1/60);
  assert.equal(a.actionTimer,0);assert.equal(c.restrained,false);
 }finally{activateSite(null);}
});
test('UT5 real GO records successful civilian interaction and replay retains restraint',()=>{
 const {s,a,c}=session();
 try{
  a.restraintRemaining=0;
  assert.equal(planCivilianInteraction(s,a.id,c.id,'restrain'),true);
  toggling(s);
  for(let i=0;i<150&&s.phase==='running'&&!c.restrained;i++)stepSession(s,1/60);
  assert.equal(c.restrained,true);assert.equal(a.restraintRemaining,0);
  assert.equal(s.battleEvents.filter(e=>e.meta?.action==='civilian-restrained'&&e.meta.targetId===c.id).length,1);
  const frame=snapshot(s);c.restrained=false;applyReplayFrame(s,frame);
  assert.equal(s.civilians.find(x=>x.id===c.id).restrained,true);
 }finally{activateSite(null);}
});
test('UT5 manual closeout message is defined and rescue handover is not extraction',()=>{
 const {s,c}=session();
 try{
  s.manualCloseout=true;s.mission='extract';s.phase='planning';s.started=true;
  assert.match(missionText(s),/^OBJECTIVE SECURED · (KNOWN AREAS SURVEYED|SECURITY UNCONFIRMED) · HANDOVER AVAILABLE$/);
  c.rescueTarget=true;s.missionType='rescue';s.rescue={p:{...c.p},following:null,trail:[]};
  s.phase='won';s.mission='done';s.handoverCompleted=true;
  const handover=debrief(s);
  assert.equal(handover.rescueDisposition,'handed-over');
  assert.equal(handover.rescueExtracted,false);
  s.handoverCompleted=false;
  assert.equal(debrief(s).rescueDisposition,'extracted');
  s.phase='lost';assert.equal(debrief(s).rescueDisposition,'not-extracted');
 }finally{activateSite(null);}
});
