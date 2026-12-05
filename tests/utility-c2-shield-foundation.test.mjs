import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {initialEquipmentLoadout,readEquipmentLoadout,setShieldIssue,totalEquipmentMass,loadMovementScale} from '../src/equipment-loadouts.ts';
import {SHIELD_PROFILES,readShieldIssue} from '../src/equipment-shields.ts';
import {initialShieldState,requestShieldState,advanceShieldState,shieldIsReady,shieldIsHeld,releaseShield,applyShieldWear,shieldAllowsTask} from '../src/breach-shield-state.ts';
import {createOperatorShield,SHIELD_VISUAL_SIZE} from '../src/operator-shield-visuals.ts';
import {newSession,team,planShieldControl,toggling,stepSession} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {activateSite} from '../src/breach-core.ts';

const facts={available:true,handsCompatible:true,groundReachable:true,placementClear:true};
const p={x:100,y:100};
const base=()=>initialShieldState({model:'compact',condition:6});
test('UT6 shield is independent of armor, utility, NVG, medical and sidearm issue',()=>{
 const kit=initialEquipmentLoadout();
 const compact=setShieldIssue(kit,'compact'),heavy=setShieldIssue(kit,'heavy');
 assert.deepEqual(compact.slots,kit.slots);
 assert.equal(compact.secondary,kit.secondary);
 assert.equal(compact.fieldInventory,kit.fieldInventory);
 assert.equal(kit.shield,undefined);
 assert.equal(totalEquipmentMass(compact)-totalEquipmentMass(kit),SHIELD_PROFILES.compact.massKg);
 assert.ok(loadMovementScale(heavy)<=loadMovementScale(compact));
 assert.deepEqual(readEquipmentLoadout(JSON.parse(JSON.stringify(heavy)),'carbine').shield,heavy.shield);
 assert.deepEqual(setShieldIssue(compact,null),kit);
 assert.equal(readEquipmentLoadout(kit,'carbine').shield,undefined);
});
test('UT6 malformed shield saves fail closed and existing condition cannot be refreshed by same choice',()=>{
 assert.equal(readShieldIssue({model:'unknown',condition:5}),undefined);
 assert.equal(readShieldIssue({model:'compact',condition:Infinity}),undefined);
 assert.equal(readShieldIssue({model:'heavy',condition:999}).condition,SHIELD_PROFILES.heavy.integrity);
 assert.equal(readShieldIssue({model:'compact',condition:-1}).condition,0);
 const worn={...initialEquipmentLoadout(),shield:{model:'compact',condition:1}};
 assert.equal(setShieldIssue(worn,'compact'),worn);
});
test('UT6 lifecycle commits on fixed ticks, not when commands are requested',()=>{
 let s=base();
 const requested=requestShieldState(s,'lower',facts);
 assert.equal(s.mode,'ready');assert.equal(requested.mode,'ready');
 assert.equal(shieldIsReady(requested),false);
 s=advanceShieldState(requested,.35,facts,p);
 assert.equal(s.mode,'lowered');assert.equal(shieldIsHeld(s),true);
 const down=requestShieldState(s,'set-down',facts);
 assert.equal(down.ground,null);
 s=advanceShieldState(down,.65,facts,p);
 assert.equal(s.mode,'grounded');assert.deepEqual(s.ground,p);
 assert.equal(shieldIsHeld(s),false);
 assert.equal(requestShieldState(s,'retrieve',{...facts,groundReachable:false}),s);
 const retrieval=requestShieldState(s,'retrieve',facts);
 assert.equal(retrieval.mode,'grounded');
 s=advanceShieldState(retrieval,.65,facts,p);
 assert.equal(s.mode,'lowered');assert.equal(s.ground,null);
 s=advanceShieldState(requestShieldState(s,'raise',facts),.35,facts,p);
 assert.equal(shieldIsReady(s),true);
});
test('UT6 invalid and interrupted transitions retain one owned object',()=>{
 let s=base();
 assert.equal(requestShieldState(s,'set-down',{...facts,placementClear:false}),s);
 s=requestShieldState(s,'set-down',facts);
 assert.equal(advanceShieldState(s,NaN,facts,p),s);
 s=advanceShieldState(s,.65,{...facts,placementClear:false},p);
 assert.equal(s.mode,'ready');assert.equal(s.transition,null);
 const dropped=releaseShield(s,p);
 assert.equal(dropped.mode,'grounded');assert.equal(releaseShield(dropped,{x:0,y:0}),dropped);
 assert.equal(dropped.issue,s.issue);
});
test('UT6 abstract wear and hand compatibility are independent of rendering',()=>{
 const s=base();
 assert.equal(shieldAllowsTask(undefined,'two-hand'),true);
 assert.equal(shieldAllowsTask(s,'voice'),true);
 assert.equal(shieldAllowsTask(s,'two-hand'),false);
 const broken=applyShieldWear(s,6);
 assert.equal(broken.mode,'disabled');assert.equal(shieldIsReady(broken),false);
 assert.equal(applyShieldWear(broken,1),broken);
 assert.equal(shieldAllowsTask(releaseShield(broken,p),'transport'),true);
});
test('UT6 both visual silhouettes share a single explicit grip and finite geometry',()=>{
 const material=new THREE.MeshBasicMaterial();
 try{
  for(const model of ['compact','heavy']){
   const mesh=createOperatorShield(model,material,material,material);
   assert.ok(mesh.getObjectByName('rear-grip'));
   assert.ok(mesh.getObjectByName('viewport'));
   assert.equal(mesh.userData.supportGrip.length,3);
   const bounds=new THREE.Box3().setFromObject(mesh),size=bounds.getSize(new THREE.Vector3());
   assert.ok(size.y>=SHIELD_VISUAL_SIZE[model].height);
   assert.ok(size.z>=SHIELD_VISUAL_SIZE[model].width);
   mesh.traverse(n=>{if(n.isMesh)n.geometry.dispose()});
  }
 }finally{material.dispose()}
});
test('UT6 snapshot detaches shield state and old frames restore absence',()=>{
 const s=newSession(0,4),a=team(s)[0];
 try{
  const legacy=snapshot(s);a.shieldState=base();
  const frame=snapshot(s);
  a.shieldState=releaseShield(a.shieldState,p);
  applyReplayFrame(s,frame);
  assert.equal(team(s)[0].shieldState?.mode,'ready');
  applyReplayFrame(s,legacy);
  assert.equal(team(s)[0].shieldState,undefined);
 }finally{activateSite(null)}
});

test('UT6 real authored GO commands lower, set down and retrieve the same shield',()=>{
 const s=newSession(0,4),a=team(s)[0];
 try{
  a.shieldState=base();
  assert.equal(planShieldControl(s,a.id,'lower'),true);
  assert.equal(planShieldControl(s,a.id,'set-down'),true);
  assert.equal(planShieldControl(s,a.id,'retrieve'),true);
  assert.equal(a.shieldState.mode,'ready');
  toggling(s);
  for(let i=0;i<180&&s.phase==='running'&&a.plan.length;i++)stepSession(s,1/60);
  assert.equal(a.plan.length,0);
  assert.equal(a.shieldState.mode,'lowered');
  assert.equal(a.shieldState.ground,null);
  assert.equal(a.shieldState.issue.condition,6);
 }finally{activateSite(null)}
});

test('UT6 shield impact and archive state are deterministic game outcomes',async()=>{
 const {resolveShieldGameImpact}=await import('../src/breach-shield-impact.ts');
 const {readShieldState}=await import('../src/breach-shield-state.ts');
 const state=base();
 const hit={hit:true,facingContact:true,region:'torso',busy:false};
 const resolved=resolveShieldGameImpact(state,hit);
 assert.equal(resolved.stopped,true);
 assert.equal(resolved.state.issue.condition,state.issue.condition-1);
 assert.equal(state.issue.condition,6);
 assert.equal(resolveShieldGameImpact(state,{...hit,hit:false}).state,state);
 assert.equal(resolveShieldGameImpact(state,{...hit,busy:true}).state,state);
 assert.deepEqual(readShieldState(state),state);
 assert.equal(readShieldState({...state,ground:p}),undefined);
 assert.equal(readShieldState({...state,issue:{model:'unknown',condition:5}}),undefined);
 assert.deepEqual(readShieldState(releaseShield(state,p)),releaseShield(state,p));
});
test('UT6 campaign stock exchange and settlement preserve worn equipment',async()=>{
 const {quoteShieldExchange,settledShieldIssue,readShieldStock}=await import('../src/equipment-shields.ts');
 const worn={model:'compact',condition:2};
 const returned=quoteShieldExchange(worn,null,[]);
 assert.deepEqual(returned.stock,[worn]);
 assert.equal(returned.cost,0);
 const reissued=quoteShieldExchange(undefined,'compact',returned.stock);
 assert.deepEqual(reissued.issue,worn);
 assert.deepEqual(reissued.stock,[]);
 assert.equal(reissued.cost,0);
 assert.deepEqual(settledShieldIssue(worn,{model:'compact',condition:6}),worn);
 assert.deepEqual(settledShieldIssue(worn,{model:'compact',condition:1}),{model:'compact',condition:1});
 assert.equal(settledShieldIssue(worn,null),undefined);
 assert.equal(settledShieldIssue(undefined,worn),undefined);
 assert.deepEqual(readShieldStock([worn,{model:'invalid',condition:5}]),[worn]);
});

test('UT6 grounded primary cannot be recovered while a shield owns the hand',async()=>{
 const {advanceGroundRecovery}=await import('../src/breach-grounded-primary.ts');
 const s=newSession(0,4),a=team(s)[0];
 try{
  a.shieldState=base();a.groundedPrimaryId=123;
  s.droppedFirearms.push({id:123,ownerId:a.id,p:{...a.p},heading:a.heading,at:0,weapon:a.weapon,loadedRounds:3,reserveRounds:0,magazineId:a.insertedMagazineId,status:'loose',temporaryPlacement:true});
  assert.equal(advanceGroundRecovery(s,a,1),false);
  assert.equal(a.groundedPrimaryId,123);
  assert.equal(s.droppedFirearms.at(-1).status,'loose');
  a.shieldState=releaseShield(a.shieldState,a.p);
  assert.equal(advanceGroundRecovery(s,a,1),true);
  assert.equal(a.groundedPrimaryId,null);
  assert.equal(s.droppedFirearms.at(-1).status,'retrieved');
 }finally{activateSite(null)}
});
test('UT6 shield impact presentation stays reversible and does not invent wound evidence',async()=>{
 const {shieldImpactAccent,readShieldState}=await import('../src/breach-shield-state.ts');
 const {replayArchiveAnatomyIsValid}=await import('../src/breach-replay-archive.ts');
 const {shotOutcome}=await import('../src/breach-after-action-report.ts');
 const worn={...base(),issue:{model:'compact',condition:2},lastImpactAt:4};
 assert.equal(shieldImpactAccent(worn,3.99),0);
 assert.ok(shieldImpactAccent(worn,4.08)>0);
 assert.equal(shieldImpactAccent(worn,4.25),0);
 assert.deepEqual(readShieldState(worn),worn);
 assert.equal(readShieldState({...worn,lastImpactAt:NaN}),undefined);
 const stop={hit:true,surface:'metal',healthBefore:4,healthAfter:4,shieldStopped:true};
 assert.equal(shotOutcome(stop),'shield-stopped');
 assert.equal(replayArchiveAnatomyIsValid([stop]),true);
 assert.equal(replayArchiveAnatomyIsValid([{...stop,hitRegion:'torso'}]),false);
 assert.equal(replayArchiveAnatomyIsValid([{...stop,healthAfter:3}]),false);
});
test('UT6 shared shield mesh retains grip through reaction and ground/held rewind',async()=>{
 const {presentOperatorShield}=await import('../src/operator-shield-presentation.ts');
 const root=new THREE.Group(),chest=new THREE.Group(),hand=new THREE.Group();
 root.add(chest);chest.add(hand);hand.position.set(8,-4,-3);
 const m=new THREE.MeshBasicMaterial();
 const rig={root,chest,arms:[{hand}],weaponDark:m,weaponSteel:m,weaponLensMaterial:m};
 try{
  const worn={...base(),issue:{model:'compact',condition:2},lastImpactAt:4};
  presentOperatorShield(rig,worn,true,4.08);
  const mesh=root.getObjectByName('fieldwork-shield-compact');
  assert.ok(mesh?.visible);assert.equal(mesh.parent,chest);
  const grip=new THREE.Vector3(...mesh.userData.supportGrip);
  assert.ok(grip.applyQuaternion(mesh.quaternion).add(mesh.position).distanceTo(hand.position)<1e-8);
  assert.equal(mesh.getObjectByName('condition-mark-0').visible,true);
  presentOperatorShield(rig,releaseShield(worn,p),false,5);
  assert.equal(mesh.parent,root);
  assert.ok(mesh.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(p.x,1,p.y))<1e-8);
  presentOperatorShield(rig,base(),true,0);
  assert.equal(mesh.parent,chest);assert.equal(mesh.getObjectByName('condition-mark-0').visible,false);
  presentOperatorShield(rig,undefined,false,0);
  assert.equal(mesh.visible,false);
 }finally{root.traverse(n=>{if(n.isMesh)n.geometry.dispose()});m.dispose()}
});

test('UT6 campaign authority charges once, reissues worn stock and settles actual condition',async()=>{
 const {newCampaign,readCampaign,equipCampaignShield,acceptContract,resolveOperation}=await import('../src/campaign-state.ts');
 const {SHIELD_GAME_PRICE}=await import('../src/equipment-shields.ts');
 let c=newCampaign(11);const funds=c.funds;
 c=equipCampaignShield(c,'rook','compact');
 assert.equal(c.funds,funds-SHIELD_GAME_PRICE.compact);
 assert.equal(c.operators.find(o=>o.id==='rook').loadout.shield.condition,6);
 assert.equal(equipCampaignShield(c,'rook','compact'),c);
 const job=c.contracts[0];
 c=acceptContract(c,job.id);
 assert.equal(equipCampaignShield(c,'rook',null),c);
 const report={id:'ut6-wear',contractId:job.id,day:c.day,outcome:'failure',grade:'C',elapsed:15,objective:false,
  participatingIds:['rook'],casualties:[],events:[],shieldRemaining:{rook:{model:'compact',condition:2}}};
 c=resolveOperation(c,report);
 assert.equal(c.operators.find(o=>o.id==='rook').loadout.shield.condition,2);
 assert.equal(resolveOperation(c,report),c);
 c=equipCampaignShield(c,'rook',null);
 assert.deepEqual(c.inventory.shields,[{model:'compact',condition:2}]);
 const restored=readCampaign(JSON.stringify(c));
 assert.deepEqual(restored.inventory.shields,c.inventory.shields);
 const reissued=equipCampaignShield(restored,'rook','compact');
 assert.equal(reissued.funds,restored.funds);
 assert.equal(reissued.operators.find(o=>o.id==='rook').loadout.shield.condition,2);
 assert.deepEqual(reissued.inventory.shields,[]);
});
