import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createReplayPresentationOptions,replayReviewPresentation,replayReviewOutlineColor} from '../src/breach-replay-presentation-options.ts';
import {newSession} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {createBreach2DActorRenderer} from '../src/breach-2d-actor-renderer.ts';
import {presentActor,presentCivilian} from '../src/rendering/breach-3d-disclosure-presenter.ts';
import {recordedReplayKnowledge} from '../src/breach-replay-visibility.ts';
test('review controls are independent, reset on mission entry and never become live settings',()=>{
 const state=createReplayPresentationOptions();state.resetForReplay();
 state.patch({replayReviewLighting:'nvg',replayActorOutlines:true});
 assert.deepEqual(replayReviewPresentation(state.options,true),{lighting:'nvg',outlines:true});
 assert.deepEqual(replayReviewPresentation(state.options,true,true),{lighting:'nvg',outlines:false});
 assert.deepEqual(replayReviewPresentation(state.options,false),{lighting:'recorded',outlines:false});
 assert.equal(state.applyPreset('movement').replayReviewLighting,'nvg');
 state.resetForReplay();assert.deepEqual(replayReviewPresentation(state.options,true),{lighting:'recorded',outlines:false});
});
test('replay lighting/outline preferences never change actual actor or civilian disclosure',()=>{
 const s=newSession(0,78220,'floor-plan','medium','clear',undefined,{},8);
 const f=snapshot(s);applyReplayFrame(s,f);
 const state=createReplayPresentationOptions(),observerId=s.operators.find(a=>a.side==='blue').id;
 const knowledge=recordedReplayKnowledge(s);
 const digest=()=>['full','team','operator'].map(mode=>{
  const policy=mode==='operator'?{mode,observerId}:{mode};
  return [...s.operators.map(a=>presentActor(s,a,mode==='full',policy)),...s.civilians.map(c=>presentCivilian(s,c,mode==='full',policy))];
 });
 const before=digest(),world=JSON.stringify([s.sitePower,s.doors,s.coverState,s.lightingMode,s.seconds]);
 for(const lighting of ['recorded','nvg','bright']){
  state.patch({replayReviewLighting:lighting,replayActorOutlines:true});
  assert.deepEqual(digest(),before);
  assert.equal(recordedReplayKnowledge(s),knowledge);
  assert.equal(JSON.stringify([s.sitePower,s.doors,s.coverState,s.lightingMode,s.seconds]),world);
 }
 assert.equal(new Set(['red','blue','civilian'].map(replayReviewOutlineColor)).size,3);
});
test('review menu and both render paths are wired to the shared settings',()=>{
 const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 for(const lighting of ['recorded','nvg','bright'])assert.ok(source('index.html').includes('data-review-lighting="'+lighting+'"'));
 assert.match(source('src/breach-3d.ts'),/if\(rig\?\.root\.visible\)this\.outlineActors\.push/);
 assert.match(source('src/breach-3d.ts'),/this\.localIllumination\.update\(s,!brightReview&&!personalDisclosure/);
 assert.match(source('src/breach-2d-world-renderer.ts'),/getReviewLighting\(\)!=='recorded'/);
 assert.match(source('src/breach-2d-actor-renderer.ts'),/reviewRing\(a\.p,a\.side/);
 assert.match(source('src/breach-style.css'),/body\.replaying\.replay-nvg-review #breach3dCanvas/);
});
