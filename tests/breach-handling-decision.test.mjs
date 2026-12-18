import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';
import {prepareShotSight,matchingShotSight} from '../src/breach-fire-preflight.ts';
import {directOperatorPose} from '../src/breach-pose-director.ts';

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

test('free raised fit before short stock, a valid compact fit before high/low fallback',()=>{
 const clear=display();assert.equal(clear.placement.compression,0);
 for(const [wallShape,yaw,oldCarry] of [[wall(22,60,-8),0,'high'],[wall(7,-60,4),-.5,'low']]){
  const legacy=weaponClearance({...input,weaponYaw:yaw},[],[],[wallShape]);
  assert.equal(legacy.carryOverride,oldCarry);
  const compact=display({weaponYaw:yaw},[wallShape]);
  assert.equal(compact.handling,'short');assert.equal(compact.placement.blocked,false);
  assert.ok(compact.placement.compression>0);assert.equal(compact.reason,'wall');
  assert.ok(['under','over'].includes(compact.placement.shortRoute));
 }
 const hard=display({},[wall(5,-60,60)]);
 assert.equal(hard.validFiringAngle,false);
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

test('diagnostics consume motor-owned correction and real cover contact without authoring either',()=>{
 const point=Object.freeze({x:0,y:4});
 const anchor=Object.freeze({target:'surface',id:'fixture',point:{x:4,y:21,z:0},normal:{x:-1,y:0,z:0}});
 const contact=Object.freeze({intent:'brace',limb:'support-hand',anchor,startedAt:0,releasedAt:null});
 const correction=Object.freeze({point,reason:'lateral-left'});
 const d=display({},[],{coverContact:contact,correction});
 assert.equal(d.coverRest,anchor);assert.equal(d.correction,correction);
 assert.equal(display({},[],{coverContact:{...contact,releasedAt:1}}).coverRest,null);
 assert.equal(display().correction,null);
});
