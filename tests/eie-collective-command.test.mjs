import test from 'node:test';
import assert from 'node:assert/strict';
import {challengeSuspectDecision,recordCompletedChallenge,SUSPECT_CHALLENGE_COOLDOWN,commitSuspectSurrender} from '../src/breach-suspect-compliance.ts';
import {moraleResponse} from '../src/breach-ai-morale.ts';
import {newSession,enemies,team} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {createInteractionOrderHandler} from '../src/breach-order-interactions.ts';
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

test('EIE: production interaction handler records distinct completed commands, not queued ones',()=>{
 const pt=(x,y)=>({x,y});
 const site={seed:59129,name:'collective command fixture',layout:'corridor',
  rooms:[{id:'floor',x:80,y:140,w:420,h:160,kind:'room',purpose:'floor',tone:1}],
  roomCount:1,walls:[],cover:[],doors:[],windows:[],
  enemies:[pt(470,200)],spawn:[pt(300,200),pt(300,230),pt(300,260),pt(300,290)],entrance:pt(290,200),
  objective:pt(120,200),extract:pt(470,200),bounds:{minX:0,minY:0,maxX:640,maxY:740}};
 const s=newSession(0,59129,'full-view','small','hold',site);
 try{
  s.manualCloseout=true;
  const [a,b]=team(s),suspect=enemies(s)[0],events=[];
  suspect.morale=1;suspect.suppression=0;suspect.personality='aggressor';
  suspect.encounterReadiness='prepared';suspect.encounterReactionUntil=0;
  a.heading=0;b.heading=0;a.weaponYaw=Math.PI;b.weaponYaw=Math.PI;
  a.p=pt(300,200);b.p=pt(300,230);suspect.p=pt(470,200);
  const makeOrder=(op,id)=>({id,kind:'interact',p:{...op.p},interaction:'challenge-suspect',objectId:'suspect:'+suspect.id});
  const na=makeOrder(a,99001),nb=makeOrder(b,99002);a.plan=[na];b.plan=[nb];
  const interact=createInteractionOrderHandler({notify(){},battleEvent:(_s,kind,_actor,_at,_message,meta)=>events.push({kind,meta}),hear(){},approach:()=>true,inSight:()=>false,liveVisibility:()=>true,movePhysicalProp:()=>false});
  assert.equal(suspect.challengeEpisode,undefined,'queued commands do not count');
  for(let i=0;i<120&&a.plan.length;i++){s.seconds=i/60;interact(s,a,na,1/60);}
  assert.equal(suspect.surrendered,false,'fixture must exercise second completion');
  assert.deepEqual(suspect.challengeEpisode?.contributors,[a.id]);
  for(let i=120;i<240&&b.plan.length;i++){s.seconds=i/60;interact(s,b,nb,1/60);}
  assert.deepEqual(events.filter(x=>x.meta?.action==='suspect-challenge').map(x=>x.meta.contributorId),[a.id,b.id]);
  assert.equal(b.plan.length,0);
  assert.ok(suspect.surrendered||suspect.challengeEpisode?.contributors.includes(b.id));
 }finally{activateSite(null);}
});
