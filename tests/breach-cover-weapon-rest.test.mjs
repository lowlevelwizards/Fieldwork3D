import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {createA3Session,DEFAULT_A3_CONFIG} from '../src/a3-physicality-scenarios.ts';
import {team,enemies,stepSession} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {sampleCoverWeaponRest,coverRestAtShot,COVER_REST_SPREAD_REDUCTION}
 from '../src/breach-cover-weapon-rest.ts';
import {REST_GRIP_HEIGHT} from '../src/breach-cover-rest-fit.ts';
import {advanceContextualSupportContacts} from '../src/breach-contextual-support-contact.ts';
import {physicalContactWeight,releasePhysicalContact} from '../src/breach-physical-contact-anchor.ts';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

function fixture(fixture='counter'){
 const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'brace-cover',operators:1,intent:'hold'});
 const a=team(s)[0],enemy=enemies(s)[0],top=s.coverState[0];
 Object.assign(top,{x:172.15,w:22,topHeight:27,fixture});s.objectRevision++;
 a.aimInstruction={mode:'track',point:{x:255,y:223}};
 return {s,a,enemy,top,world:sessionWorldGeometry(s)};
}
function walkClock(s,n){for(let i=0;i<n;i++)stepSession(s,1/60);}
function readyContact(f){walkClock(f.s,100);return f.a.physicalContact;}
function setTarget({a,enemy}){
 enemy.p={x:250,y:223};enemy.priorP={...enemy.p};enemy.nav=[];
 enemy.health=100;enemy.encounterReactionUntil=Infinity;
 a.firePolicy='engage';a.aim=1;a.targetId=enemy.id;a.fireCd=.8;
}
function renderedPose({s,a,world},rig,active=false){
 const aim=active?a.aim:0;
 const p={x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:a.weaponYaw,shotHeading:a.weaponYaw,
  velocity:a.velocity,seconds:s.seconds,stride:a.stride,posture:a.posture,
  injury:0,weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,
  reload:0,reloadDuration:1,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,
  aiming:active,firing:false,aim,aimBlend:aim,turning:0,
  coverStanceDrop:a.coverStanceDrop,threatRange:active?105:null,
  deterministic:true,poseV3Preview:true,poseDiagnostics:true,
  handlingIntent:active?'engage':'look',physicalContact:a.physicalContact,
  poseSolids:{world,doors:s.doors}};
 p.handlingDecision=resolveHandlingDecision({...p,recoil:0},s.doors,world.cover,world.walls,[],
   {view:'display',coverContact:a.physicalContact});
 poseOperator(rig,p,0);
 const fit=rig.root.userData.presentedWeaponFit;
 return {seated:rig.root.userData.fieldHandling.coverRestSeated,
   support:rig.chest.localToWorld(fit.support.clone()),
   supportGap:rig.arms[0].hand.position.distanceTo(fit.support),
   firingGap:rig.arms[1].hand.position.distanceTo(fit.primary),
   decision:p.handlingDecision};
}

test('fixed-step WATCH and ADS visibly seat the same rigid model and preserve both grips',()=>{
 const f=fixture(),{s,a,top}=f;
 const rig=createOperatorRig('weapon-rest','blue',true);
 const scene=new Group();scene.position.set(a.p.x,0,a.p.y);scene.add(rig.root);
 try{
  const contact=readyContact(f);
  assert.equal(contact?.intent,'weapon-rest');
  assert.equal(physicalContactWeight(contact,s.seconds),1);
  for(const active of [false,true]){
   if(active){setTarget(f);walkClock(s,20);}
   const p=renderedPose(f,rig,active);
   assert.equal(p.decision.coverRest?.id,contact.anchor.id);
   assert.equal(p.seated,true,active?'ADS':'WATCH');
   assert.ok(Math.abs(p.support.y-top.topHeight-REST_GRIP_HEIGHT)<.05);
   assert.ok(p.support.x>top.x-top.w/2&&p.support.x<top.x+top.w/2);
   assert.ok(p.supportGap<.08&&p.firingGap<.08,'both wrists stay on the rigid fit');
  }
 }finally{rig.dispose();}
});

test('real direct-fire tick applies a capped ADS benefit; same shape without rest stays normal',()=>{
 const samples=[fixture(),fixture('locker')];
 for(const f of samples){
  readyContact(f);setTarget(f);
  for(let i=0;i<60&&f.s.shots.length===0;i++)stepSession(f.s,1/60);
  assert.equal(f.s.shots.length,1);
  assert.equal(f.s.shots[0].mode,'ads');
 }
 const [on,off]=samples.map(f=>f.s.shots[0]);
 assert.ok(Math.abs(on.spread/off.spread-(1-COVER_REST_SPREAD_REDUCTION))<1e-6);
 assert.ok(on.spread>0);
 assert.equal(on.ignitionEvidence.recoil,off.ignitionEvidence.recoil);
 assert.equal(on.ignitionEvidence.loadedAfter,off.ignitionEvidence.loadedAfter);
 assert.ok(on.muzzleHeight>samples[0].top.topHeight);
});

test('no rest on merely nearby, obstructed, excessively tall, broken or displaced cover',()=>{
 for(const variant of ['nearby','tall','glass','broken','toppled','closed door','person']){
  const f=fixture(),{s,a,enemy,world,top}=f;
  readyContact(f);setTarget(f);walkClock(s,15);
  assert.ok(coverRestAtShot(s,a,enemy),variant+' control');
  if(variant==='nearby')top.y+=30;
  if(variant==='tall')top.topHeight=39;
  if(variant==='glass')top.fixture='glass-barrier';
  if(variant==='broken')top.destroyed=true;
  if(variant==='toppled')top.toppled=true;
  if(variant==='closed door')s.doors.push({id:'rest-block',a:{x:201,y:195},b:{x:201,y:250},
    open:false,openedAt:-1,kind:'hinged',hinge:'a',swing:1,style:'wood'});
  if(variant==='person'){
   const peer=team(s)[1];peer.health=100;peer.p={x:194,y:225};
  }
  s.objectRevision++;
  assert.equal(coverRestAtShot(s,a,enemy),null,variant+' immediately disables shot bonus');
  assert.equal(sampleCoverWeaponRest(s,a,world,null,enemy),null,variant+' cannot acquire');
  a.fireCd=0;walkClock(s,1);
  if(variant==='person'||variant==='closed door')assert.equal(s.shots.length,0,'rest never overrides safety');
 }
});

test('motion, arc, exclusive hands and small ledge movement release the clock without rewriting WATCH',()=>{
 for(const release of ['motion','turn','reload','sidearm','prop moved']){
  const f=fixture(),{s,a,top}=f;
  const started=readyContact(f);
  assert.ok(started);
  const order=a.aimInstruction;
  if(release==='motion')a.velocity=4;
  if(release==='turn'){a.heading=.44;a.weaponYaw=.44;}
  if(release==='reload')a.reload=.7;
  if(release==='sidearm')a.secondarySwitch={active:'secondary',desired:'secondary',fraction:1};
  if(release==='prop moved'){top.x+=.2;s.objectRevision++;}
  s.seconds+=1/60;advanceContextualSupportContacts(s);
  const ended=a.physicalContact;
  assert.equal(ended?.releasedAt,s.seconds,release);
  assert.equal(a.aimInstruction,order);
  assert.equal(physicalContactWeight(ended,s.seconds+.17),0);
 }
});

test('release cannot increase a partly seated weight, and replay seeks restore recorded anchors',()=>{
 const f=fixture(),{s,a}=f;const c=readyContact(f);
 const partial={...c,startedAt:s.seconds-.1};
 const released=releasePhysicalContact(partial,s.seconds);
 assert.ok(physicalContactWeight(released,s.seconds+.04)<physicalContactWeight(released,s.seconds));
 const frame=snapshot(s);a.physicalContact=null;
 applyReplayFrame(s,frame);
 assert.deepEqual(team(s)[0].physicalContact,c);
 assert.equal(physicalContactWeight(team(s)[0].physicalContact,s.seconds),1);
});
