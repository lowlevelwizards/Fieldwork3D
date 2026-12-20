import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {COMPACT_SHOULDERS,compactElbowViolation} from '../src/breach-carry-elbow.ts';
import {carryElbowViolation,equipmentStockPush} from '../src/breach-anatomy.ts';
import {assessVisualCompactFit,fitWeaponPose} from '../src/breach-weapon-pose.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {hasShoulderStock,weaponLandmarks} from '../src/breach-weapon-presentation.ts';
import {muzzleAtShot} from '../src/breach-muzzle.ts';

const eq=armor=>({slots:{armor}});
const config=(weapon,preset)=>selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),preset);
const base={x:0,z:0,heading:0,weaponYaw:0,weapon:'carbine',aim:0,velocity:0,recoil:0,
 posture:'stand',handlingIntent:'look'};
const wall=(x,from=-60,to=60)=>({a:{x,y:from},b:{x,y:to}});
const decision=(x,{facts={},doors=[],overhead=[],previousShortRoute,end=60,view='display'}={})=>
 resolveHandlingDecision({...base,...facts},doors,[],x?[wall(x,-60,end)]:[],[],
  {view,overhead,previousShortRoute});
const fit=(facts,p)=>fitWeaponPose({weapon:facts.weapon??base.weapon,
 configuration:facts.weaponConfiguration,handling:'short',shortFrom:p.shortFrom,
 yaw:-(facts.weaponYaw??0),recoil:0,aimBlend:0,visualCompact:true,
 shortCompression:p.compression,shortRoute:p.shortRoute,shoulderPullback:p.shoulderPullback,
 armorPush:equipmentStockPush(facts.equipment)});

test('nearly equal fits retain a live route; a better or newly required route can replace it',()=>{
 const open=decision(14,{end:7}).placement;
 const retained=decision(14,{end:7,previousShortRoute:'over'}).placement;
 assert.equal(open.shortRoute,'under');
 assert.equal(retained.shortRoute,'over');
 assert.equal(retained.blocked,false);
 const ceiling=[{x:16,y:3,w:48,h:60,bottom:32,top:43}];
 const switched=decision(14,{end:7,previousShortRoute:'over',overhead:ceiling}).placement;
 assert.equal(switched.shortRoute,'under');assert.equal(switched.blocked,false);
 const jamb=decision(13,{facts:{weaponYaw:.16},end:7,previousShortRoute:'under'}).placement;
 assert.equal(jamb.shortRoute,'over');assert.equal(jamb.blocked,false);
 const leaf={...wall(23,-16,15),id:'leaf',open:false};
 const door=decision(undefined,{doors:[leaf]}).placement;
 assert.equal(door.encountered,'door');
 assert.equal(door.visualCompact,true);
});

test('the displayed compact fit keeps both real contacts in a valid bend corridor across families and gear',()=>{
 const arsenal=[
  [{weapon:'carbine',weaponConfiguration:config('carbine','ar-m4a1'),equipment:eq('armor-carrier')},[31,26,21]],
  [{weapon:'rifle',weaponConfiguration:config('rifle','ak-akm'),equipment:eq('armor-soft')},[33,31,29]],
  [{weapon:'smg',equipment:eq('armor-carrier')},[24,22,20]],
  [{weapon:'shotgun',equipment:eq('armor-soft')},[29,28.5,28]]
 ];
 for(const [facts,positions] of arsenal)for(const x of positions){
  const placement=decision(x,{facts}).placement;
  assert.equal(placement.visualCompact,true,facts.weapon+' @ '+x);
  assert.equal(placement.blocked,false);
  const f=fit(facts,placement);
  const a=assessVisualCompactFit({weapon:facts.weapon,configuration:facts.weaponConfiguration,
   armorPush:equipmentStockPush(facts.equipment)},f);
  assert.ok(a);
  for(const [i,arm] of a.arms.entries()){
   assert.ok(arm.effector.distanceTo(i===0?f.support:f.primary)<1e-5);
   assert.ok(compactElbowViolation(COMPACT_SHOULDERS[i],arm.joint,i===0?-1:1)<1e-3);
  }
 }
});

test('stockless and folded models keep their cap forward; a pistol draws in without a shoulder route',()=>{
 for(const weaponConfiguration of [config('smg','hk-mp5k'),
  {...config('smg','hk-mp5k-pdw'),stockPosition:'folded'}]){
  assert.equal(hasShoulderStock(weaponConfiguration),false);
  const facts={weapon:'smg',weaponConfiguration};
  const p=decision(16,{facts,previousShortRoute:'over'}).placement;
  assert.equal(p.visualCompact,true);assert.equal(p.shortRoute,'under');
  assert.ok(fit(facts,p).stock.x>=3);
 }
 const facts={secondaryWeapon:'glock-g19-gen3'};
 const shallow=decision(20,{facts}).placement,deep=decision(15,{facts}).placement;
 assert.ok(deep.pistolCompact>shallow.pistolCompact);
 assert.ok(deep.muzzle.x<shallow.muzzle.x-4);
 assert.equal(deep.shortRoute,undefined);
 assert.equal(deep.visualCompact,undefined);
 const shot={...base,...facts,aim:.9,handlingIntent:'engage'};
 assert.deepEqual(muzzleAtShot({...shot,pistolCompact:1}),muzzleAtShot(shot));
 assert.deepEqual(decision(15,{facts,view:'shot',previousShortRoute:'over'}),
  decision(15,{facts,view:'shot'}));
});

test('a primed live rig retargets from its visible intermediate and preserves both palms',()=>{
 const rig=createOperatorRig('stage5-bridge','blue');
 const facts={weapon:'carbine',weaponConfiguration:config('carbine','ar-m4a1')};
 const modelTip=weaponLandmarks(facts.weapon,facts.weaponConfiguration).muzzle;
 const artTip=new Vector3(modelTip.x,modelTip.y,modelTip.z);
 const pose=(t,d)=>{
  poseOperator(rig,{...base,...facts,handlingDecision:d,seconds:t,stride:0,injury:0,
    lastDoorAt:-100,lastThrowAt:-100,reload:0,reloadDuration:2,aimBlend:0,
    shotHeading:0,travelYaw:0,aiming:false,firing:false,down:false,surrender:false,
    turning:0,poseContactAudit:true,
    poseSolids:{doors:[],world:{someWallNearPoint:()=>false,someCoverNearPoint:()=>false}}},1/60);
  const report=rig.root.userData.fieldHandling.compactFit;
  assert.ok(report,'mounted rig must use the validated rigid fit');
  for(const [i,key] of ['support','primary'].entries()){
   const wrist=new Vector3(...report[key]);
   assert.ok(rig.arms[i].hand.position.distanceTo(wrist)<.10,
    key+' error '+rig.arms[i].hand.position.distanceTo(wrist));
   assert.ok(!rig.arms[i].outOfReach);
  }
  return {tip:artTip.clone().multiply(rig.weapon.scale).applyEuler(rig.weapon.rotation).add(rig.weapon.position),
   q:new Quaternion().setFromEuler(rig.weapon.rotation),stock:new Vector3(...report.stock),
   bends:rig.arms.map(a=>a.bend.clone()),bridge:report.bridge};
 };
 try{
  const under=decision(25,{facts}),over=decision(31,{facts});
  assert.equal(under.placement.shortRoute,'under');
  assert.equal(over.placement.shortRoute,'over');
  const a=pose(1,under);
  const b=pose(1+1/60,over);
  assert.ok(b.bridge);
  assert.ok(b.tip.distanceTo(a.tip)<.2);
  const middle=pose(1.065,over);
  assert.ok(middle.tip.distanceTo(a.tip)>.1);
  const back=pose(1.085,under);
  assert.ok(back.bridge);
  assert.ok(back.tip.distanceTo(middle.tip)<.2);
  assert.ok(back.q.angleTo(middle.q)<.03);
  for(let i=0;i<2;i++)assert.ok(back.bends[i].angleTo(middle.bends[i])<.5);
  const end=pose(1.26,under);
  assert.ok(end.tip.distanceTo(a.tip)<.2);
 }finally{rig.dispose();}
});

test('a finite wall edge cannot force a backward elbow when final mesh fit rejects a tuck',()=>{
 const facts={weapon:'rifle',weaponConfiguration:config('rifle','ak-akm')};
 const rig=createOperatorRig('jamb-tuck-regression','blue');
 try{
  for(const deterministic of [false,true])for(const x of [15,18,21]){
   const edge=wall(x,-60,5);
   const d=decision(x,{end:5,facts});
   assert.equal(d.handling,'short','the shared clearance probe requests a tuck');
   const world={someWallNearPoint:(_point,_reach,visit)=>visit(edge),someCoverNearPoint:()=>false};
   const seconds=(deterministic?50:1)+x;
   for(const t of [seconds,seconds+.25])poseOperator(rig,{
    ...base,...facts,seconds:t,handlingDecision:d,deterministic,posePeople:[],
    stride:0,injury:0,lastDoorAt:-100,lastThrowAt:-100,reload:0,reloadDuration:2,
    aimBlend:0,shotHeading:0,travelYaw:0,aiming:false,firing:false,down:false,surrender:false,
    turning:0,poseContactAudit:true,poseSolids:{doors:[],world}
   },1/60);
   for(const [i,{upper,outOfReach}] of rig.arms.entries()){
    const half=new Vector3(0,upper.scale.y/2,0).applyQuaternion(upper.quaternion);
    const shoulder=upper.position.clone().sub(half),elbow=upper.position.clone().add(half);
    assert.ok(!outOfReach);
    const check=rig.root.userData.fieldHandling.renderedCarry==='short'?compactElbowViolation:carryElbowViolation;
    assert.ok(check(shoulder,elbow,i===0?-1:1)<.001,
     `elbow ${i} at wall ${x}, deterministic=${deterministic}: ${elbow.toArray()}`);
   }
  }
 }finally{rig.dispose();}
});
