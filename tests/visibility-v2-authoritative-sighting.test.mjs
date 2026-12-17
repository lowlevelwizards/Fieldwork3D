import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,notify,team,enemies,personDetected,isDetected,isSeen,
 inSight,geometricallyVisible} from '../src/breach-game.ts';
import {stage1ContactSite} from './fixtures/breach-stage1-contract-runner.mjs';
import {presentActor} from '../src/rendering/breach-3d-disclosure-presenter.ts';
import {scanEnemyVisualEvidence} from '../src/breach-ai-visual-evidence.ts';

test('V2 real session shows unidentified person without granting target ID',()=>{
 const s=newSession(0,undefined,'true-blind','small','hold',
  stage1ContactSite());
 const friendly=team(s)[0],hostile=enemies(s)[0];
 friendly.heading=Math.atan2(hostile.p.y-friendly.p.y,
   hostile.p.x-friendly.p.x);
 hostile.heading=Math.atan2(friendly.p.y-hostile.p.y,
   friendly.p.x-hostile.p.x);
 assert.ok(geometricallyVisible(friendly,hostile,s),
  'known fixture has an actual unobstructed forward sightline');
 friendly.awareness.visualProgress[hostile.id]=.20;
 assert.ok(personDetected(friendly,hostile,s));
 assert.ok(isDetected(s,hostile));
 assert.ok(presentActor(s,hostile,false,null),
  'live renderer may show a physically sighted unidentified silhouette');
 assert.equal(inSight(friendly,hostile,s),false);
 assert.equal(isSeen(s,hostile),false,
  'the same silhouette cannot grant acquired enemy intelligence');
 friendly.heading+=Math.PI;
 assert.equal(personDetected(friendly,hostile,s),false,
  'a stored progress value cannot reveal a shape through the rear cone');
});

test('V2 disclosure skips optical probes for a pair below the requested threshold',()=>{
 const s=newSession(0,undefined,'true-blind','small','hold',stage1ContactSite());
 const friendly=team(s)[0],hostile=enemies(s)[0];
 const position=hostile.p;
 friendly.heading=Math.atan2(position.y-friendly.p.y,position.x-friendly.p.x);
 let probes=0;
 Object.defineProperty(hostile,'p',{get(){probes++;return position;}});
 assert.equal(personDetected(friendly,hostile,s),false);
 assert.equal(inSight(friendly,hostile,s),false);
 assert.equal(probes,0,'no geometry read for an unacquired subject');
 friendly.awareness.visualProgress[hostile.id]=.20;
 assert.equal(inSight(friendly,hostile,s),false);
 assert.equal(probes,0,'an unidentified silhouette needs no additional confirmation ray');
 assert.equal(personDetected(friendly,hostile,s),true);
 assert.ok(probes>0,'detected silhouettes still require a current sightline');
});

test('V2 enemy sees a silhouette without fabricating confirmed contact',()=>{
 const s=newSession(0,undefined,'true-blind','small','hold',
  stage1ContactSite());
 const guard=enemies(s)[0],friendly=team(s)[0];
 guard.heading=Math.atan2(friendly.p.y-guard.p.y,
   friendly.p.x-guard.p.x);
 guard.awareness.visualProgress[friendly.id]=.25;
 const confirmed=scanEnemyVisualEvidence(s,guard,1/60,inSight);
 assert.deepEqual(confirmed,[]);
 assert.equal(guard.lastVisualSuspicionId,'silhouette/'+friendly.id);
 assert.equal(guard.suspicion.stage,'curious');
 assert.equal(guard.suspicion.pressure<.3,true,
  'an unknown silhouette cannot trigger confirmed target-level alert');
});

import {commitSuspectSurrender} from '../src/breach-suspect-compliance.ts';

test('surrender reaches the live HUD/audio only with a current identified friendly witness',()=>{
 for(const observed of [false,true]){
  const s=newSession(0,undefined,'full-view','small','hold',stage1ContactSite());
  const friendly=team(s)[0],hostile=enemies(s)[0],telemetry=[];
  friendly.heading=Math.atan2(hostile.p.y-friendly.p.y,hostile.p.x-friendly.p.x);
  friendly.awareness.visualProgress[hostile.id]=observed?1:.20;
  assert.equal(inSight(friendly,hostile,s),observed);
  assert.equal(commitSuspectSurrender(s,hostile,notify,(_s,kind)=>telemetry.push(kind)),true);
  assert.equal(s.events.some(message=>message.includes('SURRENDERED')),observed);
  assert.equal(s.semanticAudioEvents.some(event=>event.text.includes('SURRENDERED')),observed);
  assert.deepEqual(telemetry,['surrender']);
 }
});
