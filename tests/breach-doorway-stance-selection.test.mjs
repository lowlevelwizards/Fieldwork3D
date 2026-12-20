import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Ray,Vector3} from 'three';
import {weaponLandmarks} from '../src/breach-weapon-presentation.ts';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';
import {muzzleAtShot} from '../src/breach-muzzle.ts';
import {doorLeafSegment,segmentsCross} from '../src/breach-core.ts';
import {carryElbowViolation} from '../src/breach-anatomy.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';

const input={x:0,z:0,heading:0,weaponYaw:0,weapon:'rifle',aim:.22,
 velocity:0,recoil:0,posture:'stand',handlingIntent:'look'};
const span=(x,from,to)=>({a:{x,y:from},b:{x,y:to}});
const aperture=[span(10,-60,4),span(10,40,75)];
const probe=(sample,walls)=>weaponClearance(sample,[],[],walls);

test('an off-center clear barrel does not tuck merely because the actor-center ray hits a jamb',()=>{
 const free=muzzleAtShot(input);
 assert.ok(segmentsCross({a:{x:input.x,y:input.z},b:{x:free.x,y:free.z}},aperture[0]));
 for(const z of [0,15,32]){
  const sample={...input,z};
  const clear=probe(sample,aperture);
  assert.equal(clear.carryOverride,undefined,'clear aperture at actor position '+z);
  assert.equal(clear.blocked,false);
  assert.equal(clear.compression,0);
  const muzzle=muzzleAtShot(sample);
  assert.deepEqual([clear.muzzle.x,clear.muzzle.y,clear.muzzle.z],[muzzle.x,muzzle.y,muzzle.z]);
 }
});

test('a jamb intersecting the real off-center assembly cannot be ignored',()=>{
 const blocked=[span(10,-2,60)];
 const free=muzzleAtShot(input);
 assert.equal(segmentsCross({a:{x:0,y:0},b:{x:free.x,y:free.z}},span(10,3,60)),false,
   'the old proxy would miss a narrow real intersection');
 assert.equal(probe(input,[span(10,3,60)]).blocked,true);
 assert.equal(probe(input,blocked).carryOverride,'short');
 assert.equal(probe(input,blocked).blocked,true);
});

test('a usable tuck precedes either passive tilt and active aim never inherits a tilt',()=>{
 for(const [yaw,wall] of [[0,span(22,60,-8)],[-.5,span(7,-60,4)]]){
  const sample={...input,weapon:'carbine',aim:0,weaponYaw:yaw};
  const result=probe(sample,[wall]);
  assert.equal(result.carryOverride,'short');
  assert.ok(result.compression>0&&result.compression<=1);
  assert.equal(result.blocked,false);
  assert.equal(result.carryBlend,undefined);
  const exact=muzzleAtShot({...sample,carryOverride:'short',shortFrom:result.shortFrom,
   shortRoute:result.shortRoute,shortCompression:result.compression});
  assert.deepEqual([result.muzzle.x,result.muzzle.y,result.muzzle.z],[exact.x,exact.y,exact.z]);
  const aimed=probe({...sample,aim:.82,threatRange:50,handlingIntent:'engage'},[wall]);
  assert.notEqual(aimed.carryOverride,'high');
  assert.notEqual(aimed.carryOverride,'low');
 }
});

test('automatic tuck keeps rendered hands on the same rigid frame on representative full and compact builds',()=>{
 const rig=createOperatorRig('doorway-tuck','blue');
 try{
  for(const [weapon,preset] of [['carbine','ar-m4a1'],['rifle','ak-akm'],['shotgun'],['smg']]){
   const configuration=preset?selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),preset):undefined;
   for(const t of [.35,.7,1]){
    poseOperator(rig,{x:0,z:0,heading:0,travelYaw:0,weaponYaw:0,
      velocity:0,seconds:3+t,stride:0,posture:'stand',injury:0,
      weapon,weaponConfiguration:configuration,reload:0,reloadDuration:1.8,
      lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,
      aiming:false,firing:false,turning:0,deterministic:true,
      obstruction:true,clearanceCarry:'short',clearanceShortFrom:'ready',
      shortCompression:t},0);
    const fit=fitWeaponPose({weapon,configuration,handling:'short',
      shortFrom:'ready',shortCompression:t,yaw:0,recoil:0,aimBlend:0});
    for(const [i,wrist] of [[0,fit.support],[1,fit.primary]])
      assert.ok(rig.arms[i].hand.position.distanceTo(wrist)<.75,
        weapon+' arm '+i+' at '+t+' gap '+rig.arms[i].hand.position.distanceTo(wrist));
   }
  }
 }finally{rig.dispose();}
});


test('a full automatic tuck stays outboard even with the maximum inward shoulder adjustment',()=>{
 const settings={weapon:'carbine',handling:'short',shortFrom:'ready',shortCompression:1,yaw:.45,recoil:0};
 const neutral=fitWeaponPose(settings),shifted=fitWeaponPose({...settings,shoulderOffset:-3.2});
 assert.ok(shifted.stock.z>=7.6-1e-8);
 const delta=shifted.stock.z-neutral.stock.z;
 for(const socket of ['origin','primary','support'])
  assert.ok(Math.abs((shifted[socket].z-neutral[socket].z)-delta)<1e-8);
});

test('a blended high or low carry applies the shoulder adjustment once',()=>{
 const i={weapon:'carbine',handling:'high',blendFrom:'ready',blendAlpha:.33,yaw:0,recoil:0};
 const a=fitWeaponPose(i),b=fitWeaponPose({...i,shoulderOffset:1.2,shoulderPullback:.8});
 for(const key of ['origin','stock','primary','support']){
  assert.ok(Math.abs(b[key].z-a[key].z-1.2)<1e-8);
  assert.ok(Math.abs(b[key].x-a[key].x+.8)<1e-8);
 }
});

test('real cover height selects between underarm and over-shoulder while a hard wall still vetoes',()=>{
 const aimed={...input,aim:.82,handlingIntent:'engage',threatRange:80};
 const cover={x:16,y:0,w:2,h:80,topHeight:36};
 const under=probe(aimed,[span(26,-60,60)]);
 const over=weaponClearance(aimed,[],[cover],[]);
 assert.equal(under.shortRoute,'under');
 assert.equal(over.shortRoute,'over');
 assert.ok(over.muzzle.y>cover.topHeight);
 assert.ok(probe(aimed,[span(16,-60,60)]).blocked);
 for(const result of [under,over]){
  assert.equal(result.blocked,false);
  assert.equal(result.carryOverride,'short');
  const sample={...aimed,obstruction:true,shortRoute:result.shortRoute,
   carryOverride:result.carryOverride,shortFrom:result.shortFrom,shortCompression:result.compression};
  assert.deepEqual(result.muzzle,muzzleAtShot(sample));
 }
});

test('automatic short-stock keeps the rigid receiver outside the torso on WATCH turns',()=>{
 for(const weapon of ['carbine','smg','rifle','shotgun']){
  for(const shortRoute of ['under','over'])for(const yaw of [-.45,0,.45]){
   for(const t of [.4,.55,.75,1]){
    const fit=fitWeaponPose({weapon,shortRoute,handling:'short',shortFrom:'point',
      shortCompression:t,yaw,recoil:0,aimBlend:.82,shoulderOffset:-3.2});
    const {stock,origin}=fit;
    const edge=stock.z+(origin.z-stock.z)*(4-stock.x)/(origin.x-stock.x);
    assert.ok(Math.min(stock.z,edge)>=(shortRoute==='over'?6.5:7.25),
     [weapon,shortRoute,yaw,t,stock.z,edge].join(' '));
    if(shortRoute==='over')assert.ok(stock.y>8.5);
   }
  }
 }
});

test('standing teammates cannot be cleared by lifting or folding the stock',()=>{
 const sample={...input,aim:.82,handlingIntent:'engage',threatRange:80};
 const result=weaponClearance(sample,[],[],[],[{x:18,y:0,posture:'stand'}]);
 assert.equal(result.blocked,true);
 assert.equal(result.blocker,'friendly');
});

test('stationary WATCH does not tuck to clear a prop beside the real barrel',()=>{
 const sample={...input,aim:0,weaponYaw:-.7};
 const chair={x:9,y:-4,w:6,h:16,topHeight:32,fixture:'office-chair'};
 const result=weaponClearance(sample,[],[chair],[]);
 assert.equal(result.compression,0);
 assert.equal(result.carryOverride,undefined);
 assert.deepEqual(result.muzzle,muzzleAtShot(sample));
 const obstructed=weaponClearance(sample,[],[],[span(6,-75,75)]);
 assert.equal(obstructed.carryOverride,'short','real obstruction still requires clearance');
});

test('paused WATCH at an oblique office doorway keeps its rifle outside the torso and both wrists attached',()=>{
 const weapon='rifle';
 const configuration=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),'ar-m16a4');
 const sample={...input,weapon,weaponConfiguration:configuration,aim:0,weaponYaw:-1};
 const walls=[span(16,-65,-16),span(16,16,65)];
 const fit=probe(sample,walls);
 const rig=createOperatorRig('office-watch','blue');
 const art=weaponLandmarks(weapon,configuration);
 const V=(x,y,z)=>new Vector3(x,y,z);
 try{
  const draw=(seconds,phase)=> {
   poseOperator(rig,{...sample,seconds,stride:0,injury:0,reload:0,reloadDuration:1.8,
    lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,
    aimBlend:0,firing:false,turning:0,deterministic:true,contactTimeline:phase,
    shotHeading:sample.weaponYaw,attentionHeading:sample.weaponYaw,poseContactAudit:true,
    obstruction:fit.obstruction,clearanceBlocked:fit.blocked,clearanceCarry:fit.carryOverride,
    clearanceBlend:fit.carryBlend,clearanceFrom:fit.carryFrom,shortRoute:fit.shortRoute,
    shortCompression:fit.obstruction?fit.compression:undefined,
    poseSolids:{doors:[],world:{
     someWallNearPoint:(_p,_r,visit)=>walls.some(visit),someCoverNearPoint:()=>false
    }}},0);
   rig.root.updateMatrixWorld(true);
   const local=point=>rig.chest.worldToLocal(rig.weapon.localToWorld(V(point.x,point.y,point.z)));
   const stock=local(art.stock),muzzle=local(art.muzzle);
   const body=new Box3(V(-5.1,-6,-5.15),V(5.45,6.3,5.15));
   const along=muzzle.clone().sub(stock);
   const crossing=new Ray(stock,along.clone().normalize()).intersectBox(body,V(0,0,0));
   assert.ok(!body.containsPoint(stock)&&(!crossing||stock.distanceTo(crossing)>along.length()),
    'the published carry cannot cross the chest');
   const grip=rig.root.userData.fieldworkGripWitness;
   assert.ok(grip.supportGap!=null&&grip.supportGap<.15);
   assert.ok(grip.firingGap!=null&&grip.firingGap<.15);
   return [stock.toArray(),muzzle.toArray()];
  };
  assert.deepEqual(draw(13,'live'),draw(13,'replay'));
 }finally{rig.dispose();}
});

test('paused WATCH finds a raised two-hand pose by either wall edge and over nearby furniture',()=>{
 const weapon='rifle',art=weaponLandmarks(weapon);
 const rig=createOperatorRig('warehouse-watch','blue');
 const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
 // Finite left and right wall edges, then a waist-high solid. The old
 // torqued/downward fallback cannot be accepted merely because it fits.
 const cases=[
  {walls:[span(26,4,90)],cover:[]},
  {walls:[span(26,-90,8)],cover:[]},
  {walls:[],cover:[{x:24,y:0,w:10,h:42,topHeight:34,fixture:'cabinet'}]}
 ];
 const sample={...input,weapon,aim:0};
 try{
  for(const {walls,cover} of cases){
   const requested=weaponClearance(sample,[],cover,walls);
   assert.equal(requested.carryOverride,'short');
   const draw=contactTimeline=>{
    poseOperator(rig,{...sample,seconds:21,stride:0,injury:0,reload:0,reloadDuration:1.8,
     lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,aimBlend:0,
     firing:false,turning:0,deterministic:true,contactTimeline,shotHeading:0,attentionHeading:0,
     poseContactAudit:true,obstruction:requested.obstruction,clearanceBlocked:requested.blocked,
     clearanceCarry:requested.carryOverride,clearanceShortFrom:requested.shortFrom,
     shortRoute:requested.shortRoute,shortCompression:requested.compression,
     poseSolids:{doors:[],world:{
      someWallNearPoint:(_p,_r,visit)=>walls.some(visit),
      someCoverNearPoint:(_p,_r,visit)=>cover.some(visit)
     }}},0);
    rig.root.updateMatrixWorld(true);
    const muzzle=rig.weapon.localToWorld(V(art.muzzle.x,art.muzzle.y,art.muzzle.z));
    const stock=rig.weapon.localToWorld(V(art.stock.x,art.stock.y,art.stock.z));
    const along=muzzle.clone().sub(stock);
    const body=new Box3(V(-5.1,-6,-5.15),V(5.45,6.3,5.15));
    const local=rig.chest.worldToLocal(stock.clone());
    const relative=rig.chest.worldToLocal(muzzle.clone()).sub(local);
    const crossing=new Ray(local,relative.clone().normalize()).intersectBox(body,V());
    assert.ok(!body.containsPoint(local)&&(!crossing||local.distanceTo(crossing)>relative.length()));
    const grip=rig.root.userData.fieldworkGripWitness;
    assert.ok(grip.supportGap!=null&&grip.supportGap<.15,"support in "+JSON.stringify({walls,cover,grip}));
    assert.ok(grip.firingGap!=null&&grip.firingGap<.15);
    assert.ok(along.normalize().y>.45,'prefer a real raised pose to the old downward tuck');
    for(const wall of walls)rig.weapon.traverseVisible(mesh=>{
     const attr=mesh.geometry?.getAttribute('position');
     if(!attr)return;
     const p=V();
     for(let j=0;j<attr.count;j++){
      p.fromBufferAttribute(attr,j).applyMatrix4(mesh.matrixWorld);
      assert.ok(p.x<wall.a.x||p.z<wall.a.y||p.z>wall.b.y,'art cannot enter the wall');
     }
    });
    for(const c of cover)rig.weapon.traverseVisible(mesh=>{
     const attr=mesh.geometry?.getAttribute('position');
     if(!attr)return;
     const p=V();
     for(let j=0;j<attr.count;j++){
      p.fromBufferAttribute(attr,j).applyMatrix4(mesh.matrixWorld);
      assert.ok(p.y>c.topHeight||Math.abs(p.x-c.x)>c.w/2||Math.abs(p.z-c.y)>c.h/2,
       'art cannot enter the fixture');
     }
    });
    return [stock.toArray(),muzzle.toArray()];
   };
   assert.deepEqual(draw('live'),draw('replay'));
  }
 }finally{rig.dispose();}
});

test('an open door leaf allows a ready or raised carry where it fits, without a backward elbow',()=>{
 const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
 const cases=[
  {weapon:'rifle',handlingIntent:'look',x:24,z:2,yaw:0,level:true},
  {weapon:'rifle',handlingIntent:'move',x:24,z:2,yaw:.45,level:true},
  {weapon:'shotgun',handlingIntent:'look',x:24,z:5,yaw:.45,raised:true},
  {weapon:'smg',handlingIntent:'hold',x:16,z:5,yaw:.45},
  {weapon:'rifle',handlingIntent:'look',x:16,z:5,yaw:.45}
 ];
 for(const {weapon,handlingIntent,x,z,yaw,level,raised} of cases){
  const door={id:'open-leaf',a:{x,y:z},b:{x:x+60,y:z},
   hinge:'a',kind:'hinged',swing:-1,open:true,openFraction:1,openedAt:0};
  const doors=[door],leaf=doorLeafSegment(door),art=weaponLandmarks(weapon);
  const sample={...input,weapon,handlingIntent,aim:0,weaponYaw:yaw,
   velocity:handlingIntent==='move'?11:0};
  const c=weaponClearance(sample,doors,[],[]);
  assert.equal(c.carryOverride,'short');
  const rig=createOperatorRig('door-leaf-'+weapon,'blue');
  try{
   const draw=contactTimeline=>{
    poseOperator(rig,{...sample,seconds:21,stride:0,injury:0,reload:0,reloadDuration:1.8,
     lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,aimBlend:0,
     firing:false,turning:0,deterministic:true,contactTimeline,shotHeading:yaw,attentionHeading:yaw,
     poseContactAudit:true,obstruction:c.obstruction,clearanceBlocked:c.blocked,
     clearanceCarry:c.carryOverride,clearanceShortFrom:c.shortFrom,shortRoute:c.shortRoute,
     shortCompression:c.compression,poseSolids:{doors,world:{
      someWallNearPoint:()=>false,someCoverNearPoint:()=>false
     }}},0);
    rig.root.updateMatrixWorld(true);
    const point=a=>rig.weapon.localToWorld(V(a.x,a.y,a.z));
    const stock=point(art.stock),muzzle=point(art.muzzle);
    const along=muzzle.clone().sub(stock).normalize();
    if(level||raised){
     assert.ok(level?Math.abs(along.y)<.17:along.y>.45,
      `${weapon} ${handlingIntent} should ${level?'stay level':'raise'} beside the leaf`);
     assert.equal(segmentsCross({a:{x:stock.x,y:stock.z},b:{x:muzzle.x,y:muzzle.z}},leaf),false,
      'the ready or raised model does not cross the open leaf');
    }
    const elbows=rig.arms.map((arm,i)=>{
     const joint=arm.lower.position.clone().multiplyScalar(2).sub(arm.hand.position);
     const shoulder=arm.upper.position.clone().multiplyScalar(2).sub(joint);
     assert.ok(carryElbowViolation(shoulder,joint,i===0?-1:1)<.015,
      `${weapon} ${handlingIntent}, elbow ${i}: ${joint.toArray()}`);
     assert.ok(Math.abs(joint.distanceTo(shoulder)-10)<.05);
     assert.ok(Math.abs(joint.distanceTo(arm.hand.position)-10)<.05);
     return joint.toArray();
    });
    const grip=rig.root.userData.fieldworkGripWitness;
    assert.ok(grip.supportGap!=null&&grip.supportGap<.15);
    assert.ok(grip.firingGap!=null&&grip.firingGap<.15);
    return [stock.toArray(),muzzle.toArray(),elbows];
   };
   assert.deepEqual(draw('live'),draw('replay'));
  }finally{rig.dispose();}
 }
});
