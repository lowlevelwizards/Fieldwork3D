import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {sampleWeaponSpan} from '../src/breach-muzzle.ts';
import {hitsReadyOverhead,readyDoorLintel,siteReadyOverhead} from '../src/breach-clearance-overhead.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {weaponLandmarks} from '../src/breach-weapon-presentation.ts';
import {Vector3} from 'three';

const base={x:0,z:0,heading:0,weaponYaw:0,aim:0,velocity:0,recoil:0,
 posture:'stand',weapon:'carbine',handlingIntent:'look'};
const beam={x:13,y:0,w:40,h:46,bottom:41,top:80};
const person=(x,y=5)=>({x,y,posture:'stand'});
const scene=({facts={},people=[],overhead=[],doors=[],walls=[]}={})=>
 resolveHandlingDecision({...base,...facts},doors,[],walls,people,{view:'display',overhead});

test('a nearby person selects the smallest usable raise, increasing smoothly toward steep ready',()=>{
 const approach=Array.from({length:49},(_,i)=>scene({people:[person(39-i*.5)]}));
 assert.ok(approach.every(d=>d.handling==='high'&&d.placement.blocked&&!d.validFiringAngle));
 for(let i=1;i<approach.length;i++){
  const step=approach[i].highReady-approach[i-1].highReady;
  assert.ok(step>=-.002&&step<.06,`sample ${i}: ${step}`);
 }
 assert.ok(approach[0].placement.muzzle.pitch<.65);
 assert.ok(approach.at(-1).placement.muzzle.pitch>1.2);
 const departed=scene({people:[person(31,40)]});
 assert.deepEqual(departed,scene());
});

test('close stack uses a proportional courtesy fit without changing the authored watch direction',()=>{
 const facts={handlingIntent:'stack',friendlyNear:true,friendlyAhead:true};
 const beside=scene({facts,people:[person(20,22)]});
 assert.equal(beside.handling,'ready');
 const together=scene({facts,people:[person(29)]});
 assert.equal(together.handling,'high');
 assert.ok(together.highReady>0&&together.highReady<1);
 assert.equal(together.desiredYaw,base.weaponYaw);
});

test('an overhead beam switches a crossing response to controlled low, deeper as space tightens',()=>{
 for(const weapon of ['carbine','smg','rifle','shotgun']){
  const facts={weapon};
  const high=scene({facts,people:[person(26)]});
  const low=scene({facts,people:[person(26)],overhead:[beam]});
  const deep=scene({facts,people:[person(20)],overhead:[beam]});
  assert.equal(high.handling,'high',weapon);
  assert.equal(low.handling,'low',weapon);
  assert.equal(deep.handling,'low',weapon);
  assert.ok(deep.placement.muzzle.pitch<low.placement.muzzle.pitch-.2,weapon);
  assert.ok(deep.placement.muzzle.y>=.85,weapon);
  assert.equal(deep.validFiringAngle,false);
 }
 const calm=scene({facts:{handlingIntent:'move',velocity:24}});
 assert.equal(calm.handling,'low');
 assert.equal(calm.placement.progressiveReady,undefined);
 assert.equal(calm.placement.carryBlend,undefined);
 assert.equal(scene({people:[person(31)],overhead:[{...beam,y:65}]}).handling,'high');
});

test('a crouched display rejects a steep low candidate crossing the floor',()=>{
 const facts={posture:'crouch',weapon:'carbine'};
 const target={x:20,y:5,posture:'crouch'};
 const nominal=sampleWeaponSpan({...base,...facts,carryOverride:'low',
  carryFrom:'ready',carryBlend:1,progressiveReady:true},true,true);
 assert.ok(nominal.y<.85);
 const decision=scene({facts,people:[target],overhead:[{...beam,bottom:34}]});
 assert.ok(decision.placement.muzzle.y>=.85);
 assert.equal(decision.validFiringAngle,false);
});

test('authored lintel and generated overhang use their actual footprints',()=>{
 const lintel=readyDoorLintel({id:'HALL',a:{x:9,y:-20},b:{x:9,y:20}});
 assert.ok(hitsReadyOverhead({x:5,y:2},47,{x:13,y:2},54,lintel));
 assert.equal(hitsReadyOverhead({x:5,y:2},25,{x:13,y:2},48,lintel),false);
 assert.equal(hitsReadyOverhead({x:5,y:32},47,{x:13,y:32},54,lintel),false);
 const site={seed:23,archetype:'retail',rooms:[{x:100,y:100,w:100,h:100}],
  windows:[{id:'window',x:150,y:100,width:40,style:'storefront'}]};
 const overhang=siteReadyOverhead(site);
 assert.equal(overhang.length,1);
 assert.ok(hitsReadyOverhead({x:150,y:96},49,{x:150,y:88},55,overhang[0]));
 assert.equal(siteReadyOverhead(site),overhang);
});

test('a drawn pistol uses progressive clearance without changing shot geometry',()=>{
 const facts={secondaryWeapon:'glock-g19-gen3'};
 const shallow=scene({facts,people:[person(32)]});
 const deep=scene({facts,people:[person(21)]});
 assert.equal(shallow.handling,'high');
 assert.equal(deep.handling,'high');
 assert.ok(deep.placement.muzzle.pitch>shallow.placement.muzzle.pitch+.5);
 assert.equal(deep.validFiringAngle,false);
 const shot=resolveHandlingDecision({...base,...facts},[],[],[],[],{view:'shot'});
 assert.equal(shot.placement.progressiveReady,undefined);
});

test('the operator rig preserves shallow and deep vertical fit on the rendered model',()=>{
 const rig=createOperatorRig('stage4-model','blue');
 const art=weaponLandmarks('carbine'),tip=new Vector3(art.muzzle.x,art.muzzle.y,art.muzzle.z);
 try{
  const render=(x,overhead)=>{
   const decision=scene({people:[person(x)],overhead});
   poseOperator(rig,{...base,handlingDecision:decision,shotHeading:0,travelYaw:0,aimBlend:0,
    seconds:1,stride:0,injury:0,lastDoorAt:-99,lastThrowAt:-99,reload:0,reloadDuration:1.8,
    poseContactAudit:true,turning:0,aiming:false,firing:false,down:false,surrender:false,
    deterministic:true,poseSolids:{doors:[],world:{
      someWallNearPoint:()=>false,someCoverNearPoint:()=>false
    }}},1/60);
   assert.equal(rig.root.userData.fieldHandling.renderedCarry,decision.handling);
   rig.root.updateMatrixWorld(true);
   return rig.weapon.localToWorld(tip.clone()).y;
  };
  const high=render(17,[]),low=render(29,[beam]),deep=render(20,[beam]);
  assert.ok(high>low+10&&low>deep+8&&deep>=.85,`muzzle heights high ${high}, low ${low}, deep ${deep}`);
 }finally{rig.dispose();}
});
