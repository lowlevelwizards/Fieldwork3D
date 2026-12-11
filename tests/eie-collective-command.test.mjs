import test from 'node:test';
import assert from 'node:assert/strict';
import {challengeSuspectDecision,recordCompletedChallenge,SUSPECT_CHALLENGE_COOLDOWN,commitSuspectSurrender} from '../src/breach-suspect-compliance.ts';
import {moraleResponse} from '../src/breach-ai-morale.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
const npc=()=>({health:4,surrendered:false,morale:1,suppression:0,injuryStage:0,personality:'guard'});
test('EIE: one completed game command starts a bounded episode; duplicates do not extend it',()=>{
 const a=npc();
 assert.equal(challengeSuspectDecision(a,10,{},'one'),'refuse');
 recordCompletedChallenge(a,10,'one');
 assert.equal(challengeSuspectDecision(a,10.1,{},'one'),'cooldown');
 const before=JSON.stringify(a);
 recordCompletedChallenge(a,10.2,'one');
 assert.equal(JSON.stringify(a),before);
 assert.equal(challengeSuspectDecision(a,10.1,{},'two'),'refuse');
 recordCompletedChallenge(a,10.1,'two');
 assert.deepEqual(a.challengeEpisode,{startedAt:10,contributors:['one','two']});
 assert.equal(challengeSuspectDecision(a,10+SUSPECT_CHALLENGE_COOLDOWN,{},'three'),'cooldown');
 assert.equal(challengeSuspectDecision(a,17,{},'three'),'refuse');
 recordCompletedChallenge(a,17,'three');
 assert.deepEqual(a.challengeEpisode,{startedAt:17,contributors:['three']});
});
test('EIE: a distinct command can change game compliance without random rolls or changing health',()=>{
 let changed=0;
 for(let i=0;i<=100;i++){
  const a=npc(),context={perceivedPressure:i/100,directedCommand:true};
  const first=challengeSuspectDecision(a,10,context,'one');
  recordCompletedChallenge(a,10,'one');
  const snapshot=JSON.stringify(a);
  const next=challengeSuspectDecision(a,10.1,context,'two');
  assert.notEqual(next,'cooldown');
  assert.equal(challengeSuspectDecision(a,10.1,context,'two'),next);
  assert.equal(JSON.stringify(a),snapshot);
  if(first==='surrender')assert.equal(next,'surrender');
  if(first!=='surrender'&&next==='surrender')changed++;
 }
 assert.ok(changed>0);
 assert.equal(moraleResponse(1,0,0,'guard',{perceivedPressure:.2,collectiveCommandCount:8}),moraleResponse(1,0,0,'guard',{perceivedPressure:.2}));
});
test('EIE: legacy cooldown and protected target exclusions are retained',()=>{
 assert.equal(challengeSuspectDecision({...npc(),lastChallengeAt:10},11,{},'new'),'cooldown');
 const a=npc();recordCompletedChallenge(a,10,'one');
 assert.equal(challengeSuspectDecision(a,11,{}),'cooldown');
 assert.equal(challengeSuspectDecision({...a,health:0},11,{},'two'),'ineligible');
 assert.equal(challengeSuspectDecision({...a,surrendered:true},11,{},'two'),'ineligible');
});
test('EIE: actual living surrender clears the episode and remains idempotent',()=>{
 const s=newSession(0,4),a=enemies(s)[0];
 try{
  const health=a.health,events=[];
  recordCompletedChallenge(a,1,'one');recordCompletedChallenge(a,1.1,'two');
  assert.equal(commitSuspectSurrender(s,a,()=>{},(_s,kind)=>events.push(kind),'challenge','two'),true);
  assert.equal(a.health,health);assert.equal(a.challengeEpisode,undefined);
  assert.equal(commitSuspectSurrender(s,a,()=>{},()=>{}),false);
  assert.deepEqual(events,['surrender']);
 }finally{activateSite(null);}
});
