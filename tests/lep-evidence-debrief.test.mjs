import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {debriefPortraitPose} from '../src/breach-debrief-pose.ts';
import {retainActorImpactArt,retainImpactMark} from '../src/breach-impact-evidence-buffer.ts';
import {ageImpactEvidence} from '../src/breach-blood-evidence.ts';
import {isGroundImpactMark,segmentAttachment,wallMarkPose} from '../src/breach-impact-surface.ts';
import {stainAlphaPixels,STAIN_CELL,STAIN_STYLE_COUNT,SINGLE_DAMAGE_STYLE_COUNT,damageVariant,damageRadius} from '../src/rendering/breach-stain-atlas.ts';
import {ActorMarkPoseResolver} from '../src/rendering/breach-actor-mark-pose.ts';
import {newSession} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
const actor={id:'bell',name:'BELL',side:'blue',appearanceSeed:12,weapon:'carbine',equipment:initialEquipmentLoadout('carbine')};
const proxy={schemaVersion:1,region:'torso',side:'unknown',source:'trajectory-proxy',lateral:0,forward:1};
test('LEP6 status-aware portrait poses clear terminal action and weapon state using real rig',()=>{
 const rig=createOperatorRig(actor.id,actor.side,true);
 try{
  const healthy=debriefPortraitPose(actor,'active');
  assert.equal(healthy.handlingOverride,'low');assert.equal(healthy.primaryGrounded,false);
  poseOperator(rig,{...healthy,down:true,primaryGrounded:true,worldWeaponReleased:true,seconds:1,hitAge:0},0);
  for(const status of ['heavy','incapacitated','unknown','stabilized','deceased']){
   const pose=debriefPortraitPose(actor,status);
   assert.equal(pose.unarmedPreview,true);assert.equal(pose.primaryGrounded,true);
   assert.equal(pose.down,false);assert.equal(pose.aiming,false);assert.equal(pose.reload,0);
   assert.equal(pose.transportedMode,undefined);assert.equal(pose.secondarySwitch,undefined);
   poseOperator(rig,pose,0);
   assert.equal(rig.weapon.visible,false);assert.equal(rig.droppedGun.visible,false);
   assert.ok(rig.arms.every(a=>a.hand.position.toArray().every(Number.isFinite)));
   assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(rig.root.quaternion).z<-.97);
  }
  poseOperator(rig,healthy,0);assert.equal(rig.weapon.visible,true);
 }finally{rig.dispose();}
});
test('LEP5 grouped material artwork retains old indices, bounded footprint and stable variants',()=>{
 const pixels=stainAlphaPixels(),n=STAIN_CELL;
 assert.equal(pixels.length,n*n*STAIN_STYLE_COUNT*4);assert.deepEqual(pixels,stainAlphaPixels());
 for(const surface of ['wood','stone','metal','glass','dust']){
  const single=damageVariant(surface,12,3),grouped=damageVariant(surface,12,3,'shotgun');
  assert.ok(single<SINGLE_DAMAGE_STYLE_COUNT&&grouped>=SINGLE_DAMAGE_STYLE_COUNT&&grouped<STAIN_STYLE_COUNT);
  assert.ok(damageRadius(surface,1,'shotgun')>damageRadius(surface));
  let visible=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const alpha=pixels[(y*n*STAIN_STYLE_COUNT+grouped*n+x)*4+3];
   if(Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1)>.91)assert.equal(alpha,0);
   if(alpha>180)visible++;
  }
  assert.ok(visible>40);
 }
});
test('LEP5 retains grouped material category on same face and no duplicate damage for same shot',()=>{
 const s={impactMarks:[]},wall={a:{x:20,y:-40},b:{x:20,y:40}};
 const ref=segmentAttachment('wall',0,undefined,wall,{x:0,y:0},{x:40,y:0},.5,25);
 const mark={id:1,shotId:3,p:{x:20,y:0},surface:'stone',age:0,surfaceRef:ref};
 retainImpactMark(s,mark);retainImpactMark(s,{...mark,id:2,shotId:4,impactArt:'shotgun'});
 retainImpactMark(s,{...mark,id:3,shotId:4,impactArt:'shotgun'});
 assert.equal(s.impactMarks.length,1);assert.equal(mark.damageCount,2);assert.equal(mark.impactArt,'shotgun');
 assert.ok(wallMarkPose(ref,wall,damageRadius('stone',2,'shotgun')).radius>5);
});
test('LEP5 actor marks are bounded, persistent, unambiguous and not ground evidence',()=>{
 const s={impactMarks:[]};
 retainActorImpactArt(s,'bell',{x:1,y:2},1,proxy,false,'shotgun');
 retainActorImpactArt(s,'bell',{x:1,y:2},1,proxy,false,'shotgun');
 assert.equal(s.impactMarks.length,1);assert.equal(s.impactMarks[0].damageCount,undefined);
 retainActorImpactArt(s,'bell',{x:1,y:2},2,proxy,false);
 assert.equal(s.impactMarks[0].damageCount,2);assert.equal(s.impactMarks[0].impactArt,'shotgun');
 retainActorImpactArt(s,'bell',{x:1,y:2},3,{...proxy,region:'arm'},false);
 retainActorImpactArt(s,'bell',{x:1,y:2},4,{...proxy,region:'head'},false);
 assert.equal(s.impactMarks.length,1);
 ageImpactEvidence(s.impactMarks,90);assert.equal(s.impactMarks.length,1);assert.equal(isGroundImpactMark(s.impactMarks[0]),false);
 for(let i=0;i<70;i++)retainActorImpactArt(s,'actor'+i,{x:0,y:0},10+i,proxy,false);
 assert.ok(s.impactMarks.filter(m=>m.actorMarkId).length<=32);
});
test('LEP5 same visible rig-local receiver follows pose movement and hides with actor',()=>{
 const rig=createOperatorRig(actor.id,actor.side,true),s={impactMarks:[]},resolver=new ActorMarkPoseResolver();
 try{
  retainActorImpactArt(s,actor.id,{x:0,y:0},1,{...proxy,region:'arm',side:'left',lateral:-.5},false,'shotgun');
  const mark=s.impactMarks[0],pose=debriefPortraitPose(actor,'incapacitated');
  poseOperator(rig,pose,0);const first=resolver.resolve(rig,mark);
  assert.ok(first,'visible garment receiver');
  // Isolate owner translation from foot anchoring and the fresh IK solve.
  rig.root.position.x+=20;rig.root.position.z+=15;
  const moved=resolver.resolve(rig,mark);
  assert.ok(moved);assert.ok(Math.abs(moved.x-first.x-20)<.001);assert.ok(Math.abs(moved.z-first.z-15)<.001);
  // An articulated receiver must also follow its actual upper-arm transform.
  const upper=rig.arms[0].upper;upper.position.y+=2;
  const articulated=resolver.resolve(rig,mark);assert.ok(articulated);
  assert.ok(Math.hypot(articulated.x-moved.x,articulated.y-moved.y,articulated.z-moved.z)>1.9);
  rig.root.visible=false;assert.equal(resolver.resolve(rig,mark),null);
 }finally{rig.dispose();}
});

test('LEP5 scalar actor mark evidence survives recorded frames without mutable aliasing or ground reveal',()=>{
 const s=newSession(0,23,'full-view','small','hold');
 retainActorImpactArt(s,'bell',{x:10,y:20},3,proxy,false,'shotgun');
 const frame=snapshot(s),mark=structuredClone(s.impactMarks[0]);
 s.impactMarks[0].impactArt=undefined;s.impactMarks[0].p.x=99;
 applyReplayFrame(s,frame);
 assert.deepEqual(s.impactMarks[0],mark);
 s.impactMarks[0].actorMarkId='other';
 assert.equal(frame.impactMarks[0].actorMarkId,'bell');
});
