import test from 'node:test';
import assert from 'node:assert/strict';
import {moraleResponse,challengeCompliance} from '../src/breach-ai-morale.ts';
import {suspectMoraleContext,challengeSuspectDecision,commitSuspectSurrender} from '../src/breach-suspect-compliance.ts';
import {newAwareness} from '../src/breach-awareness.ts';
import {newSession,enemies,team} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {applyCloseContact,SUSPECT_PUSH_RANGE} from '../src/breach-close-contact.ts';
import {nearestSuspectContext} from '../src/breach-personnel-context.ts';
import {contextActionChoices} from '../src/ui/context-actions.ts';
import {defensiveContactEvidence} from '../src/breach-fire-urgency.ts';
import {liveAudioCuesForEvent} from '../src/breach-audio-event-cues.ts';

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

test('SC-D: Push is contextual, range-limited, and cannot select a surrendered or concealed suspect',()=>{
 const a=actor('b','blue',0,0),b=actor('r','red',SUSPECT_PUSH_RANGE-1,0);
 const choice=(observed=true,clear=true)=>nearestSuspectContext([b],a,a.p,'push',()=>observed,()=>clear);
 assert.equal(choice(),b);assert.equal(choice(false),null);assert.equal(choice(true,false),null);
 b.p.x=SUSPECT_PUSH_RANGE+1;assert.equal(choice(),null);
 b.p.x=10;b.surrendered=true;assert.equal(choice(),null);
 const actions=contextActionChoices({door:false,node:false,flashRemaining:0,posture:'stand',pace:'walk',firePolicy:'hold',reserve:0,magazine:0,nearPushableSuspect:true});
 assert.ok(actions.some(x=>x.id==='ctxPushSuspect'));
});
test('SC-E: existing semantic audio pipeline recognizes command, refusal and push',()=>{
 assert.ok(liveAudioCuesForEvent('ROOK CHALLENGED GUARD').some(x=>x.id==='people.operator_contact'));
 assert.ok(liveAudioCuesForEvent('GUARD REFUSED CHALLENGE').some(x=>x.id==='people.enemy_callout'));
 assert.ok(liveAudioCuesForEvent('ROOK PUSHED GUARD').some(x=>x.id==='combat.melee'));
});
test('SC-D: contact action cannot push an incapacitated or surrendered target',()=>{
 const s=newSession(0,4),a=team(s)[0],b=enemies(s)[0];
 try{b.surrendered=true;const before={...b.p};assert.equal(applyCloseContact(s,a,b,()=>{}),false);assert.deepEqual(b.p,before);
 b.surrendered=false;b.health=0;assert.equal(applyCloseContact(s,a,b,()=>{}),false);
 }finally{activateSite(null);}
});

test('Patrol B: defensive contact uses recent incident evidence, not just personal injury',()=>{
 const calm={suppression:0,lastHitAt:-100};
 assert.equal(defensiveContactEvidence(10,calm,{lastShotAt:9}),true);
 assert.equal(defensiveContactEvidence(10,calm,{lastShotAt:2}),false);
 assert.equal(defensiveContactEvidence(10,calm,{lastShotAt:11}),false);
 assert.equal(defensiveContactEvidence(10,{...calm,lastHitAt:9},{lastShotAt:-100}),true);
 assert.equal(defensiveContactEvidence(10,{...calm,suppression:.2},{lastShotAt:-100}),true);
});
test('Patrol B: contextual labels expose Challenge and Defensive',()=>{
 const actions=contextActionChoices({door:false,node:false,flashRemaining:0,posture:'stand',pace:'walk',firePolicy:'return',reserve:0,magazine:0,nearSuspect:true});
 assert.equal(actions.find(x=>x.id==='ctxChallengeSuspect')?.label,'CHALLENGE');
 assert.equal(actions.find(x=>x.id==='ctxFire')?.label,'DEFENSIVE');
});

test('ERR: command response describes bounded existing reaction, not a new pause',()=>{
 const suspect={...actor('r','red',0,0),encounterReactionUntil:11};
 assert.equal(challengeSuspectDecision(suspect,10,{surprised:true,perceivedPressure:.05}),'hesitate');
 assert.equal(challengeSuspectDecision(suspect,12,{surprised:true,perceivedPressure:.05}),'refuse');
 assert.equal(challengeSuspectDecision({...suspect,encounterReactionUntil:Infinity},10,{surprised:true,perceivedPressure:.05}),'refuse');
});
