import test from 'node:test';
import assert from 'node:assert/strict';
import {moraleResponse,challengeCompliance} from '../src/breach-ai-morale.ts';
import {suspectMoraleContext,challengeSuspectDecision,commitSuspectSurrender} from '../src/breach-suspect-compliance.ts';
import {newAwareness} from '../src/breach-awareness.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';

test('SC: healthy suspects may submit without changing their underlying morale',()=>{
 const ctx={perceivedPressure:.82,surprised:true,recentlySeenThreats:1};
 assert.equal(moraleResponse(1,0,0,'guard',ctx),'surrender');
 assert.equal(moraleResponse(1,0,0,'guard',{}),'hold');
 assert.equal(moraleResponse(1,0,0,'aggressor',{perceivedPressure:.55}),'hold');
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{perceivedPressure:.70},'guard'),true);
});
test('SC: same command, different perceived social context and disposition',()=>{
 const ctx={perceivedPressure:.72,recentlySeenThreats:3,identity:{composure:.8,loyalty:1}};
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,ctx,'guard'),true);
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{...ctx,nearbyAllies:2},'guard'),false);
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{perceivedPressure:.59},'cautious'),true);
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{perceivedPressure:.59},'aggressor'),false);
});
const actor=(id,side,x,y)=>({id,side,p:{x,y},health:4,surrendered:false,
 encounterGroupId:side==='red'?'g':undefined,awareness:newAwareness(),aim:.8,
 weaponYaw:Math.PI,aimInstruction:null,personality:'guard',morale:1,
 suppression:0,injuryStage:0,encounterReadiness:'relaxed',encounterReactionUntil:Infinity,
 lastBashAt:-100,lastBashRole:null,alert:'idle',blockedTime:0});
test('SC: current perception, validated speaker, geometry and active peers own context',()=>{
 const suspect=actor('r','red',0,0),blue=actor('b','blue',30,0),
  second=actor('c','blue',40,0),peer=actor('r2','red',10,0);
 const s={seconds:1,operators:[suspect,blue,second,peer]};
 const clear=()=>true;
 assert.equal(suspectMoraleContext(s,suspect,clear).perceivedPressure,0);
 suspect.awareness.visualProgress.b=1;
 const first=suspectMoraleContext(s,suspect,clear);
 assert.equal(first.recentlySeenThreats,1);
 assert.equal(first.nearbyAllies,1);
 assert.equal(first.surprised,true);
 const withSpeaker=suspectMoraleContext(s,suspect,clear,s.operators,second);
 assert.equal(withSpeaker.recentlySeenThreats,2);
 assert.ok(withSpeaker.perceivedPressure>first.perceivedPressure);
 assert.equal(suspectMoraleContext(s,suspect,()=>false).perceivedPressure,0);
 peer.surrendered=true;
 assert.equal(suspectMoraleContext(s,suspect,clear).nearbyAllies,0);
 blue.health=0;
 assert.equal(suspectMoraleContext(s,suspect,clear).perceivedPressure,0);
});
test('SC: refusal cooldown does not lock autonomous reconsideration',()=>{
 const suspect={...actor('r','red',0,0),lastChallengeAt:1};
 assert.equal(challengeSuspectDecision(suspect,2,{perceivedPressure:1}),'cooldown');
 assert.equal(moraleResponse(suspect.morale,0,0,'guard',{perceivedPressure:1}),'surrender');
});
test('SC: contextual decision reuses living surrender and existing event owner',()=>{
 const s=newSession(0,4),a=enemies(s)[0];
 try{
  a.morale=1;a.suppression=0;a.injuryStage=0;
  const health=a.health,events=[];
  assert.equal(challengeSuspectDecision(a,8,{perceivedPressure:1,surprised:true}),'surrender');
  assert.equal(commitSuspectSurrender(s,a,()=>{},(_s,kind)=>events.push(kind),'challenge'),true);
  assert.equal(a.health,health);assert.equal(a.injuryStage,0);
  assert.equal(a.surrendered,true);assert.ok(a.releasedWeaponId!=null);
  assert.equal(commitSuspectSurrender(s,a,()=>{},()=>{}),false);
  assert.deepEqual(events,['surrender']);
 }finally{activateSite(null);}
});
