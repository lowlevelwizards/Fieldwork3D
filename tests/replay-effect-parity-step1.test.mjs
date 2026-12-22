import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newSession,team,observerPointVisible} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {applyReplayKnowledge} from '../src/breach-replay-visibility.ts';
import {captureEffectEvidence,effectSampleAllows,recordedEffectAllows,groundEffectRow,
 shotEffectRow,smokeEffectRow,utilityEffectRow,burstEffectRow,magazineEffectRow,
 EFFECT_SAMPLE_POINT_LIMIT,EFFECT_SAMPLE_OBSERVER_LIMIT} from '../src/breach-replay-effect-evidence.ts';
import {createBreach2DActorRenderer} from '../src/breach-2d-actor-renderer.ts';
import {BreachCombatEffectsPresenter} from '../src/rendering/breach-combat-effects-presenter.ts';

const session=()=>newSession(0,78220,'floor-plan','medium','clear',undefined,{},8);
const knowledge=effectEvidence=>({visibleActorIds:[],visibleCivilianIds:[],discoveredBodyIds:[],effectEvidence});
const samples=(s,count)=>{
 const at=(id,kind)=>({id,p:{x:100+id,y:100+kind*50},age:.1});
 s.seconds=1;
 s.shots=Array.from({length:count},(_,id)=>({id,side:'red',shooterId:'test',start:{x:20,y:50},end:at(id,0).p,age:.1}));
 s.smokeRegions=Array.from({length:count},(_,id)=>({...at(id,1),ownerSide:'blue'}));
 s.impactMarks=Array.from({length:count},(_,id)=>({...at(id,2),surface:'blood',bloodAmount:1}));
 s.flashBursts=Array.from({length:count},(_,id)=>at(id,3));
 s.grenades=Array.from({length:count},(_,id)=>({...at(id,4),from:{x:90,y:100},to:{x:150,y:100},fuse:1,utilityItem:'flashbang'}));
 s.dropped=Array.from({length:count},(_,id)=>({...at(id,5),side:'blue'}));
};
test('eight real deployment identities and six effect families share a fixed, fair budget',()=>{
 const s=session();samples(s,20);const all=team(s);assert.equal(all.length,8);
 let probes=0;
 const sample=captureEffectEvidence(s,undefined,(_s,a)=>{probes++;return a.id===all[7].id;});
 assert.equal(sample.version,2);
 assert.equal(sample.rows.length,EFFECT_SAMPLE_POINT_LIMIT);
 assert.equal(sample.observers.length,EFFECT_SAMPLE_OBSERVER_LIMIT);
 assert.ok(probes<=30*8);
 const counts={};
 for(const row of sample.rows){
  counts[row[0]]=(counts[row[0]]??0)+1;
  assert.equal(effectSampleAllows(sample,1,all[7].id,row),true);
  assert.equal(effectSampleAllows(sample,1,all[0].id,row),false);
 }
 for(const kind of ['impact','ground','smoke','utility','burst','magazine'])assert.equal(counts[kind],5);
 assert.equal(effectSampleAllows(sample,1.2,all[7].id,sample.rows[0]),false);
 assert.equal(effectSampleAllows(sample,1,all[7].id,[...sample.rows[0].slice(0,2),999,...sample.rows[0].slice(3)]),false);
 const old={version:1,at:1,rows:[shotEffectRow(s.shots[0],'impact')],observers:[[all[0].id,1]]};
 assert.equal(effectSampleAllows(old,1,all[0].id,old.rows[0]),true);
 assert.equal(effectSampleAllows(old,1,all[7].id,old.rows[0]),false);
 assert.equal(effectSampleAllows({...sample,version:1},1,all[7].id,sample.rows[0]),false);
});
test('real capture and rewind preserve only the point the eighth operator witnessed',()=>{
 const s=session(),all=team(s),observer=all[7];
 // This is a genuine Session visibility query, not a full-view bypass.
 const points=[12,20,30,40,50,70].map(d=>({x:observer.p.x+Math.cos(observer.heading)*d,y:observer.p.y+Math.sin(observer.heading)*d}));
 const p=points.find(p=>observerPointVisible(s,observer,p));
 assert.ok(p,'generated staging has a visible point ahead');
 s.seconds=1;s.impactMarks=[{id:55,p,surface:'blood',bloodAmount:1,age:0}];
 const row=groundEffectRow(s.impactMarks[0]),frame=snapshot(s);
 assert.equal(effectSampleAllows(frame.knowledge.effectEvidence,1,observer.id,row),true);
 for(const a of all)assert.equal(effectSampleAllows(frame.knowledge.effectEvidence,1,a.id,row),observerPointVisible(s,a,p));
 applyReplayFrame(s,frame);
 assert.equal(recordedEffectAllows(s,observer.id,row),true);
 applyReplayFrame(s,{...frame,knowledge:undefined});
 assert.equal(recordedEffectAllows(s,observer.id,row),false);
 applyReplayFrame(s,frame);
 assert.equal(recordedEffectAllows(s,observer.id,row),true);
});
test('2D and 3D show witnessed utility, burst and magazines but never unrecorded or changed identities',()=>{
 const s=session(),observer=team(s)[7];samples(s,1);
 s.shots=[];s.impactMarks=[];s.smokeRegions=[];s.droppedFirearms=[];s.casings=[];
 const sample=captureEffectEvidence(s,undefined,(_s,a)=>a.id===observer.id);
 applyReplayKnowledge(s,knowledge(sample));
 const current={omniscient:false,observerId:observer.id};
 const root=new THREE.Group(),presenter=new BreachCombatEffectsPresenter(root,[],false);
 const calls=[],draw={globalAlpha:1};
 const renderer=createBreach2DActorRenderer({draw,rect:(...a)=>calls.push(a),circle:(...a)=>calls.push(a),
 line:()=>{},colorFor:()=>'',worldToScreen:p=>p,replayKnowledge:current,
 getFrame:()=>({state:s,replaying:true,replayAnalysis:false,replayContactMarkers:false,viewMode:'plan2d'}),
 executionProblemStatus:()=>null,executionMarkerPoint:a=>a.p});
 renderer.contacts();assert.equal(calls.length,3);
 presenter.update(s,false,true,()=>{throw Error('personal live LOS');},observer.id);
 assert.equal(presenter.stats().magazines,1);
 assert.equal(presenter.thrown.get(0).visible,true);
 assert.equal(presenter.detonations.get(0).visible,true);
 // No stale evidence may reveal a changed object, a later position or another observer.
 const row=utilityEffectRow(s.grenades[0]);
 assert.equal(effectSampleAllows(sample,1,observer.id,row),true);
 s.grenades[0].p.x+=1;assert.equal(recordedEffectAllows(s,observer.id,utilityEffectRow(s.grenades[0])),false);
 current.observerId=team(s)[0].id;calls.length=0;renderer.contacts();assert.equal(calls.length,0);
 presenter.update(s,true,true,()=>{throw Error('personal live LOS');},current.observerId);
 assert.equal(presenter.stats().magazines,0);
 assert.equal(presenter.thrown.get(0).visible,false);
 assert.equal(presenter.detonations.get(0).visible,false);
 assert.equal(effectSampleAllows({...sample,version:1,rows:[burstEffectRow(s.flashBursts[0])],observers:[[observer.id,1]]},1,observer.id,burstEffectRow(s.flashBursts[0])),false);
 presenter.dispose();
});
import {MissionRecorder} from '../src/breach-replay.ts';
import {captureReplayArchive,restoreReplayArchive} from '../src/breach-replay-archive.ts';
import {exportPortableReplay,importPortableReplay} from '../src/breach-replay-portable.ts';
test('new eight-person evidence survives portable replay export/import',async()=>{
 const s=session(),observer=team(s)[7];samples(s,8);
 const rec=new MissionRecorder();rec.capture(s,true);s.seconds=1.05;rec.capture(s,true);
 const recorded=rec.frames[0].knowledge.effectEvidence;
 assert.equal(recorded.version,2);
 assert.equal(recorded.observers.length,8);
 const archive=restoreReplayArchive(await importPortableReplay(
  await exportPortableReplay(captureReplayArchive(rec,'effect-parity',123456))));
 const restored=archive.frames[0].knowledge.effectEvidence;
 assert.deepEqual(restored,recorded);
 for(const row of recorded.rows)assert.equal(
  effectSampleAllows(restored,1,observer.id,row),
  effectSampleAllows(recorded,1,observer.id,row));
});
