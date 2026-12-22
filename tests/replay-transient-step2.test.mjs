import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newSession,team} from '../src/breach-game.ts';
import {MissionRecorder,applyReplayFrame} from '../src/breach-replay.ts';
import {ReplayPlaybackController} from '../src/breach-replay-playback-controller.ts';
import {captureEffectEvidence,recordedEffectAllows,utilityEffectRow} from '../src/breach-replay-effect-evidence.ts';
import {visualReplayAge,visualReplayEffect,visualReplayUtility} from '../src/breach-replay-transients.ts';
import {BreachCombatEffectsPresenter} from '../src/rendering/breach-combat-effects-presenter.ts';
import {createBreach2DActorRenderer} from '../src/breach-2d-actor-renderer.ts';
import {smokeRegionRadius} from '../src/breach-utility-smoke.ts';
import {captureReplayArchive,restoreReplayArchive} from '../src/breach-replay-archive.ts';
import {exportPortableReplay,importPortableReplay} from '../src/breach-replay-portable.ts';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function fixture(){
 const s=newSession(0,78220,'floor-plan','medium','clear',undefined,{},8);
 const observers=team(s),rec=new MissionRecorder(),p={x:100,y:100};
 const capture=(show)=>{
  rec.capture(s,true);
  const f=rec.frames.at(-1);
  rec.frames[rec.frames.length-1]={...f,knowledge:{...f.knowledge,
   effectEvidence:captureEffectEvidence(s,undefined,(_s,a)=>show.includes(a.id))}};
 };
 s.seconds=1;
 s.grenades=[{id:1,p,from:p,to:{x:140,y:100},age:.1,fuse:1,utilityItem:'flashbang'}];
 s.flashBursts=[{id:2,p:{x:200,y:100},age:.1}];
 s.smokeRegions=[{id:3,p:{x:300,y:100},age:.3,ownerSide:'blue'}];
 s.dropped=[{id:4,p:{x:400,y:100},age:.1,side:'blue'}];
 capture([observers[7].id,observers[6].id]);
 s.seconds=1.05;
 s.grenades=[{...s.grenades[0],p:{x:110,y:100},age:.15},
  {...s.grenades[0],id:5,p:{x:500,y:100},age:0}];
 s.flashBursts=[{...s.flashBursts[0],age:.15},{id:6,p:{x:500,y:100},age:0}];
 s.smokeRegions=[{...s.smokeRegions[0],age:.35}];s.dropped=[{...s.dropped[0],age:.15}];
 capture([observers[7].id]);
 s.seconds=1.1;s.grenades=[];s.flashBursts=[];s.smokeRegions=[];s.dropped=[];
 capture([observers[7].id]);
 return {s,rec,observers};
}
test('subframe visuals advance on film time while historical state and birth/removal stay exact',()=>{
 const {s,rec,observers}=fixture(),p=new ReplayPlaybackController();
 const archived=JSON.stringify(rec.frames);
 for(const time of [1.025,1.04,1,1.025,1.05,1.1,1.025]){
  p.seek(time,rec.duration);p.applyRecordedFrame(rec,s);
  if(time===1.1){assert.equal(s.grenades.length,0);continue;}
  if(time===1.05){assert.equal(s.grenades.length,2);continue;}
  near(s.grenades[0].p.x,100);near(s.grenades[0].age,.1);
  near(visualReplayUtility(s,s.grenades[0]).p.x,100+200*(time-1));
  near(visualReplayAge(s,s.flashBursts[0].age),.1+time-1);
  near(visualReplayEffect(s,s.smokeRegions[0]).age,.3+time-1);
  assert.equal(s.flashBursts.length,1);
  assert.equal(recordedEffectAllows(s,observers[7].id,utilityEffectRow(s.grenades[0])),true);
  near(visualReplayUtility(s,s.grenades[0],observers[7].id).p.x,100+200*(time-1));
  near(visualReplayUtility(s,s.grenades[0],observers[6].id).p.x,100);
 }
 assert.equal(JSON.stringify(rec.frames),archived);
 // Reset to an exact old sample; no stale presentation survives.
 applyReplayFrame(s,rec.frames[0]);near(visualReplayAge(s,.1),.1);
 const sparse={...rec.frames[1],t:1.5};
 rec.frames.splice(1,rec.frames.length-1,sparse);
 applyReplayFrame(s,rec.sample(1.25));near(visualReplayAge(s,.1),.1);
});
test('actual 2D and 3D presenters move witnessed utility and age smoke/burst at the same midpoint',()=>{
 const {s,rec,observers}=fixture(),observerId=observers[7].id;
 applyReplayFrame(s,rec.sample(1.025));
 const root=new THREE.Group(),presenter=new BreachCombatEffectsPresenter(root,[],false);
 const current={omniscient:false,observerId},calls=[],draw={globalAlpha:1,save(){},restore(){},setLineDash(){},beginPath(){},arc(){},stroke(){}};
 const renderer=createBreach2DActorRenderer({draw,rect:(...a)=>calls.push(a),circle:(...a)=>calls.push(a),
 line:()=>{},colorFor:()=>'',worldToScreen:p=>p,replayKnowledge:current,
 getFrame:()=>({state:s,replaying:true,replayAnalysis:false,replayContactMarkers:false,viewMode:'plan2d'}),
 executionProblemStatus:()=>null,executionMarkerPoint:a=>a.p});
 renderer.contacts();
 assert.ok(calls.some(a=>Math.abs(a[0]-105)<1e-8&&a[1]===100&&a[2]===3));
 const radius=smokeRegionRadius({...s.smokeRegions[0],age:.325});
 assert.ok(calls.some(a=>a[0]===300&&Math.abs(a[2]-radius)<1e-8));
 presenter.update(s,false,true,()=>{throw Error('personal live LOS');},observerId);
 near(presenter.thrown.get(1).position.x,105);
 near(presenter.smokeMeshes.get(3).scale.x,radius);
 const burst=presenter.detonations.get(2);assert.ok(burst.visible);
 const opacity=burst.material.opacity;
 applyReplayFrame(s,rec.sample(1.04));
 presenter.update(s,false,true,()=>{throw Error('personal live LOS');},observerId);
 near(presenter.thrown.get(1).position.x,108);
 assert.ok(burst.material.opacity<opacity);
 // A left-only witness freezes motion; an unobserving operator sees nothing.
 presenter.update(s,false,true,()=>{throw Error('personal live LOS');},observers[6].id);
 near(presenter.thrown.get(1).position.x,100);
 presenter.update(s,true,true,()=>{throw Error('personal live LOS');},observers[0].id);
 assert.equal(presenter.thrown.get(1).visible,false);
 presenter.dispose();
});
test('portable archives need no new stored fields; 0.5x, 1x, 2x and rewind sample identical visual time',async()=>{
 const {s,rec}=fixture();
 const archive=captureReplayArchive(rec,'transient-step2',123456);
 assert.ok(!JSON.stringify(archive).includes('transientPresentation'));
 const restored=restoreReplayArchive(await importPortableReplay(await exportPortableReplay(archive)));
 for(const rate of [.5,1,2]){
  const p=new ReplayPlaybackController();p.seek(1,restored.duration);p.rate=p.effectiveRate=rate;p.playing=true;
  p.advanceAndApply(.025/rate,restored,s,{director:false,videoActive:false,tempoEdits:[]});
  near(s.seconds,1.025);near(visualReplayUtility(s,s.grenades[0]).p.x,105);
  p.pause();p.seek(1,restored.duration);p.applyRecordedFrame(restored,s);
  near(visualReplayUtility(s,s.grenades[0]).p.x,100);
 }
});
