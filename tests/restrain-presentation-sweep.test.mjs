import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {indexSuspectRestraintProgress,suspectRestraintFrame} from '../src/breach-equipment-interaction-pose.ts';
import {RESTRAINT_CONTACT_SECONDS} from '../src/equipment-interaction-timings.ts';

const pose={x:0,z:0,heading:0,velocity:0,seconds:5,stride:0,posture:'stand',injury:0,
 weapon:'carbine',reload:0,reloadDuration:0,lastDoorAt:-100,lastThrowAt:-100,
 down:false,surrender:true,downProgress:1,aiming:false,firing:false,turning:0,
 deterministic:true,npcHistory:false,equipment:initialEquipmentLoadout('carbine')};
const wrists=r=>r.arms.map(a=>a.hand.position.clone());
test('restraint staging is time-addressable and uses the same settled silhouette',()=>{
 const rig=createOperatorRig('test-subject','red',true);
 try{
  const at=(t,restrained=false)=>{poseOperator(rig,{...pose,
   seconds:5+t*RESTRAINT_CONTACT_SECONDS,
   suspectRestraintProgress:t,restrained},0);return wrists(rig);};
  poseOperator(rig,pose,0);
  const raised=wrists(rig);
  const first=at(0),mid=at(.40),last=at(1);
  assert.ok(first.every((v,i)=>v.distanceTo(raised[i])<1e-5));
  const bound=at(1,true);
  assert.ok(first[0].distanceTo(mid[0])>2);
  assert.ok(first[1].distanceTo(mid[1])<.01);
  assert.ok(last.every((p,i)=>p.distanceTo(bound[i])<1e-5));
  const replay=at(.4);
  assert.ok(replay.every((p,i)=>p.distanceTo(mid[i])<1e-5));
  let previous=at(0),max=0;
  for(let i=1;i<=70;i++){
   const curr=at(i/70);
   max=Math.max(max,...curr.map((v,j)=>v.distanceTo(previous[j])));
   previous=curr;
  }
  console.log('maximum wrist movement per simulated frame',max);
  assert.ok(max<3);
 }finally{rig.dispose();}
});
test('only an elapsed committed suspect gesture drives the presentation index',()=>{
 const actor={id:'blue',side:'blue',health:100,plan:[{kind:'interact',
  interaction:'restrain-suspect',objectId:'suspect:red'}],actionTimer:RESTRAINT_CONTACT_SECONDS*.5};
 const before=structuredClone(actor);
 const index=indexSuspectRestraintProgress([actor]);
 assert.equal(index.get('red'),.5);
 assert.deepEqual(actor,before);
 assert.equal(indexSuspectRestraintProgress([{...actor,actionTimer:0}],index).size,0);
 assert.equal(indexSuspectRestraintProgress([{...actor,health:0}],index).size,0);
 assert.equal(suspectRestraintFrame(1,-1).contact,0);
 assert.equal(suspectRestraintFrame(1,1).fold,1);
});

import {newSession,enemies,team,planSuspectRestraint,toggling,stepSession} from '../src/breach-game.ts';
import {commitSuspectSurrender} from '../src/breach-suspect-compliance.ts';
import {activateSite} from '../src/breach-core.ts';
import {MissionRecorder,applyReplayFrame} from '../src/breach-replay.ts';
test('actual GO and historical midpoint reconstruct the same action progress without early custody',()=>{
 const s=newSession(0,4);
 try{
  const a=team(s)[0],target=enemies(s)[0];
  for(const blue of team(s))if(blue!==a)blue.health=0;
  for(const red of enemies(s))if(red!==target)red.health=0;
  target.p={x:a.p.x+15,y:a.p.y};target.priorP={...target.p};
  a.heading=0;a.weaponYaw=0;target.heading=0;
  a.awareness.visualProgress[target.id]=1;
  commitSuspectSurrender(s,target,()=>{},()=>{});
  assert.equal(planSuspectRestraint(s,a.id,target.id),true);
  const rec=new MissionRecorder();rec.capture(s,true);toggling(s);
  for(let i=0;i<130&&s.phase==='running'&&!target.restrained;i++){
   stepSession(s,1/60);rec.capture(s);
  }
  assert.equal(target.restrained,true);
  const pair=rec.frames.findIndex((f,i)=>i>0&&
   (rec.frames[i-1].actors.find(o=>o.id===a.id)?.actionTimer??0)>.2&&
   (f.actors.find(o=>o.id===a.id)?.actionTimer??0)>.2);
  assert.ok(pair>0);
  const one=rec.frames[pair-1],two=rec.frames[pair];
  const t1=one.actors.find(o=>o.id===a.id).actionTimer,t2=two.actors.find(o=>o.id===a.id).actionTimer;
  assert.ok(t2>t1);
  const sample=rec.sample((one.t+two.t)*.5);
  applyReplayFrame(s,sample);
  assert.ok(Math.abs(indexSuspectRestraintProgress(s.operators).get(target.id)-
   (t1+t2)*.5/RESTRAINT_CONTACT_SECONDS)<1e-6);
  assert.equal(enemies(s).find(o=>o.id===target.id).restrained,false);
 }finally{activateSite(null);}
});
test('paired operator gesture visibly stages the two hands and eases away before completion',()=>{
 const rig=createOperatorRig('test-helper','blue',true);
 try{
  const at=t=>{
   poseOperator(rig,{...pose,surrender:false,downProgress:0,suspectRestraintActor:true,
    seconds:5+t*RESTRAINT_CONTACT_SECONDS,restraintPoint:{x:15,y:0,height:13},
    equipmentInteraction:{item:'zip-tie',location:'belt',duration:RESTRAINT_CONTACT_SECONDS,
     elapsed:t*RESTRAINT_CONTACT_SECONDS,progress:t}},0);
   return wrists(rig);
  };
  const initial=at(.01),early=at(.27),later=at(.76),end=at(1);
  assert.ok(initial[0].distanceTo(early[0])>2);
  assert.ok(initial[1].distanceTo(early[1])<.01);
  assert.ok(initial[1].distanceTo(later[1])>2);
  assert.ok(initial.every((v,i)=>v.distanceTo(end[i])<.2));
 }finally{rig.dispose();}
});
