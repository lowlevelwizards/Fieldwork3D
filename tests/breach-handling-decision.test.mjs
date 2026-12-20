import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';
import {prepareShotSight,matchingShotSight} from '../src/breach-fire-preflight.ts';
import {directOperatorPose} from '../src/breach-pose-director.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {weaponLandmarks} from '../src/breach-weapon-presentation.ts';
import {Vector3} from 'three';

const input={x:0,z:0,heading:0,weaponYaw:0,weapon:'carbine',aim:0,
 velocity:24,recoil:0,posture:'stand',handlingIntent:'look'};
const display=(facts={},walls=[],context={},friends=[])=>
 resolveHandlingDecision({...input,...facts},[],[],walls,friends,{view:'display',...context});
const wall=(x,from,to)=>({a:{x,y:from},b:{x,y:to}});
const basePose={seconds:1,lastDoorAt:-10,lastThrowAt:-10,reload:0,reloadDuration:0,
 weapon:'carbine',x:0,z:0,heading:0,aimBlend:0,velocity:24};
const poseContext={moving:.3,downProgress:0,pushActive:false,receivingBash:false,previousHandlingAt:0};

test('watch intent stays ready and its heading is distinct from interpolated muzzle direction',()=>{
 const clear=display({},[],{attentionYaw:.6});
 assert.equal(clear.handling,'ready');assert.equal(clear.desiredYaw,.6);
 assert.notEqual(clear.placement.muzzle.yaw,clear.desiredYaw);
 assert.equal(clear.reason,'watch');
 assert.equal(display({handlingIntent:'move'}).handling,'low');
 assert.equal(directOperatorPose({...basePose,handlingIntent:'move',handlingDecision:clear},poseContext).handling,'ready');
});

test('incapacitation and busy hands outrank watch, stale aim and local clearance',()=>{
 for(const action of ['incapacitated','busy-hands']){
  const sampled=display({aim:1,threatRange:35},[wall(8,-50,50)],{action});
  assert.equal(sampled.handling,'low');assert.equal(sampled.reason,action);
  assert.equal(sampled.validFiringAngle,false);
 }
});

test('a passive wall approach keeps ready until contact, pulls back, then increases short-stock compression',()=>{
 assert.equal(display({},[wall(34,-60,60)]).placement.shoulderPullback,undefined);
 const pull=display({weapon:'smg'},[wall(26,-60,60)]);
 assert.equal(pull.handling,'ready');
 assert.ok(pull.placement.shoulderPullback>1&&pull.placement.shoulderPullback<3.2);
 const sequence=Array.from({length:41},(_,i)=>display({weapon:'smg'},[wall(23.5-i*.25,-60,60)]));
 // The straight wall still favors a tuck while the hands and elbows
 // can reach it. An extreme overlap may now choose tilt rather than
 // leaving the formerly accepted but anatomically invalid deep tuck.
 const compact=sequence.filter(d=>d.placement.visualCompact&&!d.placement.blocked);
 assert.ok(compact.length>12);
 for(let i=1;i<sequence.length;i++){
  const prev=sequence[i-1].placement,next=sequence[i].placement;
  if(!prev.visualCompact||!next.visualCompact||prev.shortRoute!==next.shortRoute)continue;
  const increment=next.compression-prev.compression;
  assert.ok(increment>=-.003&&increment<.12,`sample ${i}: ${increment}`);
 }
 assert.ok(sequence.some(d=>d.placement.progressiveReady&&!d.placement.blocked));
 assert.equal(display({},[wall(5,-60,60)]).validFiringAngle,false);
});

test('geometry uses the actual span: nearby jamb stays ready and a small offset avoids a tuck',()=>{
 const nonIntersecting=display({},[wall(18,-30,-7)]);
 assert.equal(nonIntersecting.handling,'ready');
 assert.equal(nonIntersecting.placement.encountered,undefined);
 const jamb=wall(7,-60,4);
 const old=weaponClearance({...input,weaponYaw:-.5},[],[],[jamb]);
 assert.equal(old.carryOverride,'short');
 const adjusted=display({weaponYaw:-.5},[jamb]);
 assert.equal(adjusted.handling,'ready');
 assert.ok(adjusted.placement.shoulderOffset>0);
 assert.equal(adjusted.placement.compression,0);
 const shape=wall(29,-60,60);
 assert.equal(display({weapon:'smg'},[shape]).placement.encountered,undefined);
 assert.equal(display({weapon:'rifle'},[shape]).handling,'short');
 // At this distance a nominally clear muzzle can be on the wrong
 // side of the wall. Stage 4 must also keep both arms on this side.
 assert.equal(display({weapon:'smg'},[wall(5,-60,60)]).placement.blocked,true);
});

test('a watched corner can need a side shift and pullback together to stay ready',()=>{
 for(const [jambX,jambEnd,side] of [[12,1.93,-1],[20,1.02,1]]){
  const walls=[wall(jambX,jambEnd,jambEnd-side*80),wall(30.4,-60,60)];
  const facts={weaponYaw:-.2,velocity:0};
  const decision=display(facts,walls,{attentionYaw:-.2});
  assert.equal(decision.handling,'ready');
  assert.equal(decision.placement.encountered,'wall');
  assert.equal(decision.placement.blocked,false);
  assert.equal(decision.placement.compression,0);
  assert.equal(Math.sign(decision.placement.shoulderOffset),side);
  assert.ok(decision.placement.shoulderPullback>0);
  assert.equal(decision.desiredYaw,-.2);
  assert.notEqual(display(facts,walls,{view:'correction'}).handling,'ready',
   'the motor does not mistake a display-only adjustment for a clear landing');
  const shot=prepareShotSight({...input,...facts,aim:.9,threatRange:80},[],[],walls,[]);
  assert.equal(shot.clearance.shoulderOffset,undefined,'display adjustment is not inherited by shot preflight');
 }
});

test('person crossing has immediate precedence, even with active aim and an intervening wall',()=>{
 const friend={x:31,y:5,posture:'stand'};
 for(const facts of [{},{aim:.9,threatRange:75,handlingIntent:'engage'}]){
  const swept=display(facts,[],{},[{...friend,y:-20}]);
  assert.notEqual(swept.reason,'friendly');
  const nearby=display(facts,[],{},[friend]);
  assert.equal(nearby.handling,'high');
  assert.equal(nearby.reason,'friendly');
  assert.equal(nearby.validFiringAngle,false);
  assert.equal(nearby.placement.compression,0);
  assert.equal(display(facts,[wall(29,-60,60)],{},[friend]).reason,'friendly');
 }
 const aiming={...input,aim:.9,threatRange:80,handlingIntent:'engage'};
 const check=prepareShotSight(aiming,[],[],[],[friend]);
 assert.equal(check.clearance.blocker,'friendly');
 assert.equal(check.clearance.blocked,true);
});

test('preflight shares a result but does not change fixed-tick shot clearance or reuse across inputs',()=>{
 const aimed={...input,handlingIntent:undefined,aim:.9,threatRange:80};
 const doors=[],cover=[],walls=[wall(18,-60,60)],friends=[];
 const legacy=weaponClearance(aimed,doors,cover,walls,friends);
 const preflight=prepareShotSight(aimed,doors,cover,walls,friends);
 assert.deepEqual(preflight.clearance,legacy);
 assert.equal(preflight.clearance,preflight.decision.placement);
 assert.equal(matchingShotSight(preflight,aimed,doors,cover,walls,friends),preflight.clearance);
 assert.equal(matchingShotSight(preflight,{...aimed,weaponYaw:.1},doors,cover,walls,friends),null);
});

test('hand-only brace is not a weapon rest and motor correction is read-only',()=>{
 const point=Object.freeze({x:0,y:4});
 const anchor=Object.freeze({target:'surface',id:'fixture',point:{x:4,y:21,z:0},normal:{x:-1,y:0,z:0}});
 const contact=Object.freeze({intent:'brace',limb:'support-hand',anchor,startedAt:0,releasedAt:null});
 const correction=Object.freeze({point,reason:'lateral-left'});
 const d=display({},[],{coverContact:contact,correction});
 assert.equal(d.coverRest,null);assert.equal(d.correction,correction);
 assert.equal(display({},[],{coverContact:{...contact,releasedAt:1}}).coverRest,null);
 assert.equal(display().correction,null);
});


test('the live rig raises the actual model on the first frame of a crossing',()=>{
 const rig=createOperatorRig('stage3-crossing','blue');
 const art=weaponLandmarks('carbine');
 try{
  const draw=(seconds,friends)=>{
   const decision=display({velocity:0},[],{},friends);
   poseOperator(rig,{...basePose,velocity:0,seconds,heading:0,shotHeading:0,travelYaw:0,
    handlingIntent:'look',handlingDecision:decision,aimBlend:0,stride:0,injury:0,
    posture:'stand',poseContactAudit:true,turning:0,aiming:false,firing:false,down:false,surrender:false,
    poseSolids:{doors:[],world:{someWallNearPoint:()=>false,someCoverNearPoint:()=>false}}},1/60);
   rig.root.updateMatrixWorld(true);
   return rig.weapon.localToWorld(new Vector3(art.muzzle.x,art.muzzle.y,art.muzzle.z)).y;
  };
  const before=draw(1,[]);
  const raised=draw(1+1/60,[{x:31,y:5,posture:'stand'}]);
  assert.equal(rig.root.userData.fieldHandling.renderedCarry,'high');
  assert.ok(raised-before>8,`actual muzzle heights ${before} then ${raised}`);
 }finally{rig.dispose();}
});

test('the rear character visibly raises before the nearby lead is in barrel contact',()=>{
 const team=[{x:45,y:0,posture:'stand'}];
 const facts={velocity:0,handlingIntent:'hold',friendlyAhead:true,friendlyNear:true};
 const decision=display(facts,[],{},team);
 assert.equal(decision.handling,'high');
 assert.equal(decision.validFiringAngle,false);
 assert.notEqual(display({...facts,friendlyAhead:false},[],{},[{...team[0],y:20}]).handling,'high');
 assert.notEqual(display(facts,[],{view:'correction'},team).handling,'high');
 assert.notEqual(display(facts,[],{overhead:[{x:14,y:0,w:35,h:30,bottom:39,top:54}]},team).handling,'high');
 const rig=createOperatorRig('rear-character','blue');
 const art=weaponLandmarks('carbine');
 try{
  const draw=(seconds,decision,posePeople)=>{
   poseOperator(rig,{...basePose,velocity:0,seconds,heading:0,shotHeading:0,travelYaw:0,
    handlingIntent:'hold',handlingDecision:decision,posePeople,aimBlend:0,stride:0,injury:0,
    posture:'stand',poseContactAudit:true,turning:0,aiming:false,firing:false,down:false,surrender:false,
    poseSolids:{doors:[],world:{someWallNearPoint:()=>false,someCoverNearPoint:()=>false}}},1/60);
   rig.root.updateMatrixWorld(true);
   return rig.weapon.localToWorld(new Vector3(art.muzzle.x,art.muzzle.y,art.muzzle.z)).y;
  };
  const before=draw(1,display({velocity:0,handlingIntent:'hold'}),[]);
  const up=draw(1+1/60,decision,team);
  assert.equal(rig.root.userData.fieldHandling.renderedCarry,'high');
  assert.ok(up-before>5,`first-frame muzzle heights ${before} then ${up}`);
  assert.ok(draw(1.25,decision,team)-before>8);
 }finally{rig.dispose();}
});

test('display can clear either edge with extra side room without widening preflight',()=>{
 for(const [yaw,x,end,sign] of [[0,8,3.75,-1],[-.5,18,-1.25,1]]){
  const facts={weaponYaw:yaw,velocity:0};
  const walls=[wall(x,end,end-sign*70)];
  const d=display(facts,walls);
  assert.equal(d.handling,'ready');
  assert.equal(d.placement.shoulderOffset,sign*4.4);
  assert.equal(d.placement.blocked,false);
  assert.ok(Math.abs(display(facts,walls,{view:'correction'}).placement.shoulderOffset??0)<=3.2);
  const shot=prepareShotSight({...input,...facts,aim:.9,threatRange:80},[],[],walls,[]);
  assert.ok(Math.abs(shot.clearance.shoulderOffset??0)<=3.2);
 }
 const friend={x:16,y:-8.25,posture:'stand'};
 const d=display({weaponYaw:-.5,velocity:0},[],{
  overhead:[{x:16,y:0,w:40,h:45,bottom:35,top:62}]
 },[friend]);
 assert.equal(d.handling,'ready');
 assert.equal(d.placement.shoulderOffset,4.4);
 assert.equal(d.placement.blocker,'friendly');
 assert.equal(d.validFiringAngle,false);
});
