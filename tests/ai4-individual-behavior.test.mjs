import test from 'node:test';
import assert from 'node:assert/strict';
import {npcIdentity,npcSoundResponse,quietNpcOrientationSeconds,quietNpcInspectionOutcome} from '../src/breach-ai-identity.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {commitNpcJob} from '../src/breach-ai-task-state.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';
import {enableNpcJobTrace,readNpcJobTrace} from '../src/breach-npc-activity-diagnostics.ts';
import {challengeResolve} from '../src/breach-ai-morale.ts';

const base=npcIdentity(123,'quiet','occupants','occupant');
const composed={...base,composure:.95,curiosity:.2,patience:.3};
const wary={...base,composure:.1,curiosity:.8,patience:.75};
const facts={ordinaryOccupant:true,benignInspection:true,completed:true,pressure:.3,
 objectiveAttention:false,unsettledReport:false,seriousSuspicion:false};

test('AI4 existing deterministic traits produce distinct ordinary orientation and closure without new persona stats',()=>{
 const warm=quietNpcOrientationSeconds(composed),slow=quietNpcOrientationSeconds(wary);
 assert.ok(warm<slow);
 assert.equal(quietNpcOrientationSeconds(undefined),1.15);
 assert.ok(warm>=.75&&slow<=1.65);
 assert.equal(quietNpcInspectionOutcome({...facts,identity:composed}),'resume-routine');
 assert.equal(quietNpcInspectionOutcome({...facts,identity:wary}),'stay-attentive');
 assert.equal(npcSoundResponse('door',.4,composed),'orient');
 assert.equal(npcSoundResponse('door',.4,wary),'investigate');
 // Urgent classifications and ignored evidence are unchanged.
 assert.equal(npcSoundResponse('gunshot',.4,composed),'alarm');
 assert.equal(npcSoundResponse('gunshot',.4,wary),'alarm');
 assert.equal(npcSoundResponse('footstep',.01,wary),'ignore');
});

test('AI4 ordinary closure never overrides a failed or materially unresolved game episode',()=>{
 for(const change of [{ordinaryOccupant:false},{benignInspection:false},{completed:false},
  {pressure:.7},{objectiveAttention:true},{unsettledReport:true},{seriousSuspicion:true},{retainedObservedContact:true}]){
  assert.equal(quietNpcInspectionOutcome({...facts,...change,identity:composed}),'stay-attentive');
 }
 assert.equal(quietNpcInspectionOutcome({...facts,identity:undefined}),'stay-attentive');
});

function completedInspection(identity,reason='routine disturbance',objective=false){
 const s=newSession(),a=enemies(s)[0];s.seconds=10;s.missionType='intel';
 a.npcIdentity=identity;a.encounterGroupId='individual';a.encounterRole='occupant';
 a.encounterReadiness='relaxed';a.encounterActivity='idle';a.npcRoutineV2=true;
 a.alert='investigating';a.contact={...a.p};a.heard={...a.p};
 a.contacted=true;a.searchOrigin={...a.p};a.searchQueue=[];a.nav=[];
 a.lastNoiseAt=9;a.searchPauseUntil=9.9;a.suspicion.pressure=.3;a.suspicion.stage='suspicious';
 if(objective)a.objectivePressure={phase:'objective-threatened',until:20};
 commitNpcJob(s,a,'investigate',reason,true);enableNpcJobTrace(s);
 const old=a.intent;
 const ai=createEnemyDecisionController({approach(){},cachedEnemyRoute(){return [];},
  requestClearFireStep(){return false;},inSight(){return false;},enemies,hear(){},battleEvent(){}});
 for(let i=0;i<12&&!old.outcome;i++){s.seconds=10+i/60;ai.decide(s,a,1/60);}
 return {a,s,old,trace:readNpcJobTrace(s)};
}
test('AI4 actual NPC decision owner completes benign inspection then resumes or remains attentive',()=>{
 const calm=completedInspection(composed),cautious=completedInspection(wary);
 assert.equal(calm.old.outcome,'completed');
 assert.equal(calm.a.alert,'idle');
 assert.equal(calm.a.intent.kind,'routine');
 assert.equal(calm.a.intent.reason,'benign inspection resolved');
 assert.ok(calm.a.routinePauseUntil>calm.s.seconds);
 assert.ok(calm.trace.some(t=>t.event==='outcome'&&t.job.reason==='routine disturbance'));
 assert.equal(cautious.old.outcome,'completed');
 assert.equal(cautious.a.intent.kind,'hold');
 assert.equal(cautious.a.alert,'cover');
 for(const protectedCase of [completedInspection(composed,'credible local disturbance'),completedInspection(composed,'routine disturbance',true)])
  assert.equal(protectedCase.a.intent.kind,'hold');
});

test('AI4 seeded existing identities cover more than one benign closure and retain existing voluntary dialogue behavior',t=>{
 const identities=Array.from({length:128},(_,i)=>npcIdentity(567,'person-'+i,'occupants','occupant'));
 const choices=identities.map(identity=>quietNpcInspectionOutcome({...facts,identity}));
 const resumed=choices.filter(x=>x==='resume-routine').length;
 assert.ok(resumed>0&&resumed<128);
 t.diagnostic(JSON.stringify({sampled:128,resumed,stayed:128-resumed}));
 // Existing game dialogue stays identity-dependent, not a new AI4 modifier.
 const answers=identities.map(identity=>challengeResolve(.40,0,0,identity.motivation,identity,{identity}));
 assert.ok(new Set(answers).size>1);
});

test('AI4 a genuine mundane locally heard event enters the existing inspection job with benign provenance',()=>{
 const s=newSession(),a=enemies(s)[0];s.seconds=10;s.missionType='clear';
 a.npcIdentity=wary;a.encounterRole='occupant';a.encounterGroupId='individual';
 a.encounterReadiness='relaxed';a.encounterActivity='idle';a.personality='guard';a.morale=.85;
 a.alert='idle';a.contact=null;a.heard=null;a.contacted=false;a.nav=[];
 s.noise=[{id:123,time:s.seconds,p:{...a.p},radius:100,kind:'door'}];
 const ai=createEnemyDecisionController({approach(){},cachedEnemyRoute(){return [];},
  requestClearFireStep(){return false;},inSight(){return false;},enemies,hear(){},battleEvent(){}});
 ai.decide(s,a,1/60);
 assert.equal(a.intent.kind,'investigate');
 assert.equal(a.intent.reason,'routine disturbance');
 assert.ok(a.awareness.observations.some(e=>e.kind==='door'));
});
