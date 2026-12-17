import assert from 'node:assert/strict';
const step2=process.argv.includes('--step2');
import {sessionWorldGeometry} from '../../src/breach-world-context.ts';
import {wallSafeFall} from '../../src/breach-ground-geometry.ts';
import {issueStarterWeapon} from '../../src/breach-weapon-issue.ts';
import {releaseDownedSuspectWeapons} from '../../src/breach-suspect-weapons.ts';
// CPU geometry witness. Samples production meshes without requiring a GPU.
import {Box3,Scene,Vector3} from 'three';
import {createA3Session,DEFAULT_A3_CONFIG} from '../../src/a3-physicality-scenarios.ts';
import {team,stepSession,planLook,toggling} from '../../src/breach-game.ts';
import {snapshot,MissionRecorder} from '../../src/breach-replay.ts';
import {weaponClearance} from '../../src/breach-weapon-clearance.ts';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {prepareGroundedPrimary} from '../../src/breach-grounded-primary.ts';
import {SurrenderedFirearmsPresenter} from '../../src/rendering/breach-surrendered-firearms-presenter.ts';
const session=scenario=>createA3Session({...DEFAULT_A3_CONFIG,scenario,operators:1,intent:'hold'});
const records=new WeakMap();
function tick(s){
 if(!records.has(s)){
  records.set(s,new MissionRecorder());
  records.get(s).capture(s,true);
 }
 stepSession(s,1/60);
 records.get(s).capture(s);
}
function playback(s,a,time=s.seconds){
 const frame=records.get(s).sample(time);
 const actor=frame.actors.find(v=>v.id===a.id);
 return witness({...s,seconds:frame.t},actor);
}
const round=n=>Number(n.toFixed(2));
function maxX(root){
 const box=new Box3();
 root.traverseVisible(o=>{if(o.isMesh)box.union(new Box3().setFromObject(o,true));});
 return box.isEmpty()?null:round(box.max.x);
}
function witness(s,a,progress=1,rig=createOperatorRig('audit','blue',true)){
 const {x,y:z}=a.p,heading=a.heading,handlingIntent='hold';
 const c=weaponClearance({x,z,heading,weaponYaw:a.weaponYaw,shoulderOffset:0,
  weapon:a.weapon,equipment:a.equipment,aim:0,velocity:0,recoil:0,posture:a.posture,
  coverStanceDrop:0,threatRange:Infinity,friendlyNear:false,friendlyAhead:false,handlingIntent},
  s.doors,s.coverState,s.site.walls,[]);
 rig.root.position.set(x,0,z);
 poseOperator(rig,{poseSolids:{world:sessionWorldGeometry(s),doors:s.doors},x,z,heading,velocity:0,seconds:s.seconds,stride:0,posture:a.posture,
  injury:a.injuryStage,weapon:a.weapon,equipment:a.equipment,wardrobe:a.wardrobe,
  reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:a.health<=0,
  surrender:false,aiming:false,firing:false,aimBlend:0,turning:0,deterministic:true,
  gait:'walk',hitAge:4,downPose:a.downPose,downClearance:a.downClearance,downProgress:a.health<=0?progress:0,poseV3Preview:true,poseV4ReloadPreview:true,shotHeading:a.weaponYaw,
  physicalContact:a.physicalContact,handlingIntent,shoulderPullback:c.shoulderPullback,
  obstruction:c.obstruction,clearanceCarry:c.carryOverride,clearanceShortFrom:c.shortFrom,
  clearanceBlend:c.carryBlend,clearanceRetraction:c.retraction,shortCompression:c.compression,
  clearanceBlocked:c.blocked,worldWeaponReleased:!!a.downWeaponsReleased,
  precontact:a.physicalContact?.intent==='brace'?'supported':undefined},0);
 rig.root.updateMatrixWorld(true);
 const target=a.physicalContact?.anchor.point;
 return {x,whole:maxX(rig.root),held:maxX(rig.weapon),chestTree:maxX(rig.chest),head:maxX(rig.head),
  contact:a.physicalContact?.intent,hands:rig.arms.map(({hand})=>{
   const p=hand.getWorldPosition(new Vector3());
   return [hand.visible,maxX(hand),target?round(p.distanceTo(target)):null];
  })};
}
for(const down of [false,true])for(const x of [145,151,153]){
 const s=session('brace-wall'),a=team(s)[0];
 a.p.x=x;a.priorP={...a.p};
 if(down){team(s)[1].health=100;a.health=0;a.injuryStage=3;}
 for(let i=0;i<60;i++)tick(s);
 const f=playback(s,a);
 const live=witness(s,a);
 if(step2&&!down){
  assert.equal(live.contact,undefined);
  assert.ok(live.held!=null&&live.held<=162.75);
  assert.deepEqual(live,f);
 }
 console.log('wall',down,s.seconds,JSON.stringify(live),JSON.stringify(f));
}
if(!step2)for(const manualCloseout of [false,true]){
 const s=session('clear'),a=team(s)[0];
 s.manualCloseout=manualCloseout;s.phase='planning';s.started=false;
 planLook(s,a.id,{x:a.p.x,y:a.p.y-80});toggling(s);
 for(let i=0;i<90;i++)tick(s);
 console.log('look',manualCloseout,a.aimInstruction,snapshot(s).actors.find(v=>v.id===a.id).aimInstruction);
}
if(!step2)for(const primary of [false,true])for(const high of [false,true]){
 const s=session('clear'),a=team(s)[0],p={x:a.p.x+9,y:a.p.y};
 const item={id:'test',p,discovered:true,collectedBy:null,collectedAt:null,
  ...(high?{surface:{p,height:19}}:{})};
 s.optionalIntel=primary?[]:[item];
 if(primary){s.missionType='intel';s.primaryIntel=item;s.scenario.objective=p;}
 let time,contact,at;
 for(let i=0;i<60;i++){
  tick(s);
  if(!contact&&a.physicalContact?.intent==='environment'&&item.collectedBy!=null){
   at=s.seconds;contact=witness(s,a);
  }
  if(!time&&item.collectedBy!=null)time=round(s.seconds);
 }
 console.log('intel',primary,high,time,JSON.stringify([contact,at&&playback(s,a,at)]));
}
{
 const s=session('brace-wall'),a=team(s)[0],scene=new Scene();
 Object.assign(a,issueStarterWeapon(a.id));
 for(let i=0;i<60&&!s.droppedFirearms.length;i++)prepareGroundedPrimary(s,a,1/60,true);
 new SurrenderedFirearmsPresenter(scene).update(s.droppedFirearms,()=>true);
 scene.updateMatrixWorld(true);
 if(step2)assert.ok(maxX(scene)!=null&&maxX(scene)<=162.75);
 console.log('placed',s.droppedFirearms[0]?.p,maxX(scene));
}
for(const x of [145,151,153]){
 const s=session('brace-wall'),a=s.operators.find(o=>o.side==='red'),scene=new Scene();
 Object.assign(a,{p:{x,y:223},heading:0,health:0,downedAt:0});
 releaseDownedSuspectWeapons(s,a);
 new SurrenderedFirearmsPresenter(scene).update(s.droppedFirearms,()=>true);
 scene.updateMatrixWorld(true);
 if(step2)assert.ok(maxX(scene)!=null&&maxX(scene)<=162.75);
 console.log('released',x,s.droppedFirearms.map(w=>w.p),maxX(scene));
}
if(!step2)for(const [x,y,heading,interrupted] of [
 [252,241,0],[252,241,Math.PI/2],[252,241,Math.PI],
 [288,241,Math.PI],[250,247,0],[248,239,0],[235,220,0],[252,241,0,true]
]){
 const s=session('doorway'),a=team(s)[0],d=s.doors[0];
 d.locked=true;
 Object.assign(a,{p:{x,y},priorP:{x,y},heading,weaponYaw:heading,lastHitAt:-100,
  plan:[{id:410,kind:'tool',doorId:d.id,toolMethod:'pick',p:{x,y}},
        {id:411,kind:'wait',duration:1,p:{x,y}}]});
 let missing=0,active=0,diverged=0,travel=0;
 for(let i=0;i<1080&&a.plan[0]?.id===410;i++){
  if(interrupted)a.lastHitAt=s.seconds;
  tick(s);
  travel=Math.max(travel,Math.hypot(a.p.x-x,a.p.y-y));
  if(a.actionTimer>0){
   active++;
   const c=a.physicalContact;
   if(c?.intent!=='tool'||c.releasedAt!==null)missing++;
   if(i%30===0&&snapshot(s).actors.find(v=>v.id===a.id).physicalContact?.intent!==c?.intent)diverged++;
  }
 }
 console.log('pick',x,y,round(heading),!!interrupted,round(s.seconds),d.locked,a.plan[0]?.id,active,missing,diverged,round(travel),a.p);
}
for(const degrees of [-75,-60,-45,-30,-15,15,30,45,60,75]){
 const s=session('brace-wall'),a=team(s)[0];
 a.p.x=153;a.priorP={...a.p};a.weaponYaw=a.heading=degrees*Math.PI/180;
 for(let i=0;i<30;i++)tick(s);
 const live=witness(s,a).held,replay=playback(s,a).held;
 if(step2){assert.equal(live,replay);assert.ok(live!=null&&live<=162.75);}
 console.log('angle',degrees,round(a.heading),live,replay);
}
{
 const s=session('brace-wall'),a=team(s)[0];
 a.health=0;a.injuryStage=3;a.downWeaponsReleased=true;s.seconds=1;

 for(const x of [145,153])for(const degrees of [0,45,90,135,180,-45,-90,-135]){
  a.p.x=x;a.heading=a.weaponYaw=degrees*Math.PI/180;
  const rig=createOperatorRig('fall-audit','blue',true);
  const rows=[];
  for(const preferred of ['forward','back','left','right','slump']){
   const fall=wallSafeFall(a.p,a.heading,preferred,s.site.walls);
   a.downPose=fall.pose;a.downClearance=fall.space;
   const r=witness(s,a,1,rig);
   if(step2){
    let worst=0;
    for(const t of [.125,.25,.375,.5,.625,.75,.875]){
     const mid=witness(s,a,t,rig);
     worst=Math.max(worst,mid.whole);
    }
    assert.ok(worst<=162.75&&r.whole<=162.75,
      'fall penetrates wall at '+[x,degrees,preferred,worst,r.whole].join(' '));
    console.log('sweep',x,degrees,preferred,worst,r.whole);
   }
   rows.push([preferred,fall.pose,r.head,r.whole]);
  }
  console.log('resolved',x,degrees,JSON.stringify(rows));
 }
}
