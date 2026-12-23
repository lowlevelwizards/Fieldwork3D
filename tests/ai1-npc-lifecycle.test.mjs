import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,enemies} from '../src/breach-game.ts';
import {npcJobPhase} from '../src/breach-ai-policy.ts';
import {commitNpcJob,maintainNpcJob,finishNpcJob,markNpcJobAction,settleNpcJob,resetNpcJobSettling,retryNpcJob,transitionNpcJob,interruptUnavailableNpc,retireNpcJob} from '../src/breach-ai-task-state.ts';
import {enableNpcJobTrace,readNpcJobTrace} from '../src/breach-npc-activity-diagnostics.ts';
import {reconcileEnemyIntent} from '../src/breach-ai-reconciliation.ts';
import {addObservation} from '../src/breach-awareness.ts';

test('AI1 terminal same-kind episodes can restart on explicit new reasons, but not maintenance',()=>{
 const s=newSession(),a=enemies(s)[0];enableNpcJobTrace(s);s.seconds=1;
 commitNpcJob(s,a,'hold','first observation',true);
 const first=a.intent;
 finishNpcJob(s,a,'completed','settled');s.seconds=3;
 maintainNpcJob(s,a,'hold','steady observation');
 assert.equal(a.intent,first);
 commitNpcJob(s,a,'hold','new observation');
 assert.notEqual(a.intent,first);
 assert.equal(a.intent.reason,'new observation');
 assert.equal(npcJobPhase(a.intent),'entered');
 assert.equal(first.outcome,'completed');
 assert.equal(first.endedAt,1);
 assert.equal(readNpcJobTrace(s).filter(r=>r.event==='chosen').length,2);
 // A repeated explicit request while active is not another transition.
 commitNpcJob(s,a,'hold','new observation');
 assert.equal(readNpcJobTrace(s).filter(r=>r.event==='chosen').length,2);
});

test('AI1 observed action, settled dwell, interruptions and outcomes are owned once',()=>{
 const s=newSession(),a=enemies(s)[0];enableNpcJobTrace(s);s.seconds=10;
 commitNpcJob(s,a,'hold','watch established',true);
 markNpcJobAction(s,a);markNpcJobAction(s,a);
 assert.equal(npcJobPhase(a.intent),'active');
 settleNpcJob(s,a,true);assert.equal(npcJobPhase(a.intent),'settled');
 s.seconds=10.2;resetNpcJobSettling(a);
 assert.equal(npcJobPhase(a.intent),'active');
 s.seconds=11;settleNpcJob(s,a,true);
 s.seconds=11.4;settleNpcJob(s,a,true);
 assert.equal(npcJobPhase(a.intent),'completed');
 finishNpcJob(s,a,'failed','late duplicate');
 assert.equal(a.intent.outcome,'completed');
 const trace=readNpcJobTrace(s);
 assert.equal(trace.filter(x=>x.event==='first-action').length,1);
 assert.equal(trace.filter(x=>x.event==='outcome').length,1);
 assert.equal(trace.at(-1).phase,'completed');
});

test('AI1 transition releases only old execution adapters; retry belongs to an active episode',()=>{
 const s=newSession(),a=enemies(s)[0];enableNpcJobTrace(s);s.seconds=5;
 commitNpcJob(s,a,'investigate','local observation',true);
 assert.equal(retryNpcJob(s,a),true);
 assert.equal(a.intent.routeRetries,1);
 assert.equal(retryNpcJob(s,a),false);
 const old=a.intent;const evidence=a.awareness;
 a.nav=[{x:1,y:2}];a.contact={x:10,y:10};
 transitionNpcJob(s,a,'hold','search fallback',{alert:'cover',nav:[],contact:null},
  {outcome:'failed',reason:'no route'});
 assert.equal(old.outcome,'failed');
 assert.equal(a.intent.kind,'hold');
 assert.equal(a.intent.retryAt,undefined);
 assert.equal(a.contact,null);
 assert.deepEqual(a.nav,[]);
 assert.equal(a.awareness,evidence);
 finishNpcJob(s,a,'completed','settled');
 assert.equal(retryNpcJob(s,a),false,'a finished job cannot acquire retry work');
});

test('AI1 evidence expiry closes the investigation and does not erase evidence history',()=>{
 const s=newSession(),a=enemies(s)[0];enableNpcJobTrace(s);s.seconds=40;
 a.alert='investigating';a.lastNoiseAt=-100;a.contact={x:2,y:3};a.nav=[];
 a.searchOrigin=null;a.searchQueue=[];a.contacted=true;
 addObservation(a.awareness,{id:'old',observerId:a.id,subjectId:'person',at:1,
  source:'visual',estimate:{x:2,y:3},uncertainty:0,kind:'contact'});
 commitNpcJob(s,a,'investigate','old observation',true);
 const old=a.intent;
 assert.equal(reconcileEnemyIntent(s,a,0),true);
 assert.equal(old.outcome,'interrupted');assert.equal(old.outcomeReason,'evidence expired');
 assert.equal(a.intent.kind,'routine');assert.equal(a.alert,'idle');
 assert.equal(a.contact,null);assert.equal(a.awareness.observations.length,1);
 assert.equal(reconcileEnemyIntent(s,a,0),false);
 assert.equal(readNpcJobTrace(s).filter(x=>x.event==='outcome').length,1);
});

test('AI1 retiring a job and repeated unavailable ticks preserve the custody motor',()=>{
 const s=newSession(),a=enemies(s)[0];enableNpcJobTrace(s);
 commitNpcJob(s,a,'orient','local sound',true);
 retireNpcJob(s,a,'surrendered');
 assert.equal(a.intent,null);
 a.surrendered=true;a.escortLeaderId='existing escort';a.nav=[{x:12,y:14}];
 interruptUnavailableNpc(s,a,'surrendered');interruptUnavailableNpc(s,a,'surrendered');
 assert.equal(a.escortLeaderId,'existing escort');
 assert.deepEqual(a.nav,[{x:12,y:14}]);
 assert.equal(readNpcJobTrace(s).filter(x=>x.event==='outcome').length,1);
});

import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';
test('AI1 live decision does not overwrite a committed inspection destination on later no-contact ticks',()=>{
 const s=newSession(),a=enemies(s)[0];s.seconds=10;
 const previous={x:a.p.x+40,y:a.p.y},destination={x:a.p.x+100,y:a.p.y};
 a.alert='investigating';a.alertUntil=0;a.contact={...destination};a.heard={...previous};
 a.searchOrigin={...previous};a.searchQueue=[];a.nav=[{...destination}];a.blockedTime=0;
 a.contacted=true;a.lastNoiseAt=9;commitNpcJob(s,a,'investigate','valid existing inspection',true);
 const job=a.intent;
 const controller=createEnemyDecisionController({
  approach(){},cachedEnemyRoute(){return [];},requestClearFireStep(){return false;},
  inSight(){return false;},enemies,hear(){},battleEvent(){}
 });
 controller.decide(s,a,1/60);
 assert.deepEqual(a.contact,destination);
 assert.equal(a.intent,job);
 assert.deepEqual(a.nav,[destination]);
});
