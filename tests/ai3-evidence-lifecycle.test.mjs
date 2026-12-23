import test from 'node:test';
import assert from 'node:assert/strict';
import {freshEvidenceAt} from '../src/breach-awareness.ts';
import {preferNpcSound,pendingNpcSoundFor,freshNpcReport,selectNpcReport,npcReportDisposition} from '../src/breach-npc-evidence-lifecycle.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';
import {commitNpcJob} from '../src/breach-ai-task-state.ts';
import {reportToListener} from '../src/breach-communication.ts';

const P=(x,y)=>({x,y});
const sound=(id,at,intensity,kind='door')=>({id,at,intensity,kind,estimate:P(10,20),uncertainty:25});
const report=(id,at,estimate=P(100,100),uncertainty=25,sourceAt=at)=>({id,at,sourceAt,estimate,uncertainty,role:'investigate'});
const controller=()=>createEnemyDecisionController({
 approach(){},cachedEnemyRoute(){return [];},requestClearFireStep(){return false;},
 inSight(){return false;},enemies,hear(){},battleEvent(){}
});

test('AI3 evidence ages without being converted into fabricated new observations',()=>{
 assert.equal(freshEvidenceAt(5,6,1),true);
 assert.equal(freshEvidenceAt(5,6.001,1),false);
 assert.equal(freshEvidenceAt(7,6,2),false);
 assert.equal(freshEvidenceAt(NaN,6,2),false);
 assert.equal(freshEvidenceAt(5,6,2,5),false);
 const noisy=sound(1,5,.7),weaker=sound(2,5.2,.3);
 assert.equal(preferNpcSound(noisy,weaker),noisy);
 const fresh=sound(3,5.3,.7);
 assert.equal(preferNpcSound(noisy,fresh),fresh);
 assert.equal(pendingNpcSoundFor(6,-1,noisy,weaker),noisy);
 assert.equal(pendingNpcSoundFor(8,-1,noisy,weaker),null);
 assert.equal(pendingNpcSoundFor(5.1,5,noisy,weaker),null,'exhausted and future cues cannot reopen work');
});

test('AI3 original report time and receipt time bound the same proposal',()=>{
 assert.equal(freshNpcReport(report(1,10.8,P(20,20),30,10),11.4),true);
 assert.equal(freshNpcReport(report(1,10.8,P(20,20),30,10),11.6),false);
 assert.equal(freshNpcReport(report(1,12),11.6),false);
 const old=report(1,10,P(20,20),20),sameWeak=report(2,10.2,P(22,21),45);
 assert.equal(selectNpcReport(old,sameWeak,10.2,-1),old);
 assert.equal(selectNpcReport(old,report(3,10.3,P(21,22),10),10.3,-1).id,3);
 assert.equal(selectNpcReport(old,report(4,10.3,P(200,200),45),10.3,-1).id,4);
 assert.equal(selectNpcReport(old,sameWeak,12,-1),undefined);
 assert.equal(reportToListener({id:1,senderId:'a',at:12,origin:P(0,0),estimate:P(0,0),uncertainty:20,deliveredTo:[]},'b',P(20,0),[],[],11),null);
});

test('AI3 a real decision retains a valid proposal through a physical pause and then admits it once',()=>{
 const s=newSession(),a=enemies(s)[0];s.seconds=10;
 a.encounterGroupId='g';a.pendingNpcReport=report(19,10,P(a.p.x+50,a.p.y));
 a.alert='idle';a.contact=null;a.heard=null;a.nav=[];a.contacted=false;
 a.flashUntil=10.5;
 const ai=controller();
 ai.decide(s,a,1/60);
 assert.equal(a.pendingNpcReport.id,19);
 assert.equal(a.coordinationRole,null);
 s.seconds=10.6;ai.decide(s,a,1/60);
 assert.equal(a.pendingNpcReport,undefined);
 assert.equal(a.coordinationRole,'investigate');
 assert.equal(a.intent.reason,'heard local warning');
 assert.equal(a.intent.chosenAt,10.6);
});

test('AI3 same-area warning preserves a live inspection, while a genuinely new report uses the existing owner',()=>{
 const s=newSession(),a=enemies(s)[0];s.seconds=10;
 const origin=P(a.p.x+70,a.p.y),destination=P(a.p.x+100,a.p.y);
 a.alert='investigating';a.contact={...destination};a.heard={...origin};
 a.searchOrigin={...origin};a.searchQueue=[];a.nav=[{...destination}];a.lastNoiseAt=9;
 a.contacted=true;a.flashUntil=0;
 commitNpcJob(s,a,'investigate','existing observation',true);const old=a.intent;
 const p=report(20,10,P(origin.x+3,origin.y+2));
 assert.equal(npcReportDisposition(a,p,10,false,false),'discard');
 a.pendingNpcReport=p;
 const ai=controller();ai.decide(s,a,1/60);
 assert.equal(a.intent,old);assert.deepEqual(a.contact,destination);
 assert.equal(a.pendingNpcReport,undefined);
 const newCue=report(21,10.1,P(origin.x+170,origin.y+160));
 assert.equal(npcReportDisposition(a,newCue,10.1,false,false),'accept');
 // Expiration or direct observation must not be delayed behind a report.
 assert.equal(npcReportDisposition(a,newCue,11.7,false,false),'discard');
 assert.equal(npcReportDisposition(a,newCue,10.1,true,false),'discard');
 assert.equal(npcReportDisposition(a,newCue,10.1,false,true),'discard');
});

test('AI3 expired queued report cannot keep a sheltered commitment alive or resume later',()=>{
 const s=newSession(),a=enemies(s)[0];s.seconds=10;
 a.pendingNpcReport=report(25,8,P(a.p.x+50,a.p.y));a.flashUntil=12;
 controller().decide(s,a,1/60);
 assert.equal(a.pendingNpcReport,undefined);
 assert.equal(a.coordinationRole,null);
});

import {inspectionEvidenceEpoch,rememberChecked,recentlyChecked,resumeInspectionCursor} from '../src/breach-ai-search-memory.ts';
import {newSuspicion,observeSuspicion} from '../src/breach-ai-suspicion.ts';
test('AI3 checked-area memory follows an accepted inspection episode rather than incidental weak evidence',()=>{
 const suspicion=newSuspicion(),job={kind:'investigate',chosenAt:5,reason:'local observation'};
 observeSuspicion(suspicion,{id:'actual',at:5,kind:'investigate',cause:'real cue'});
 const checked=[];
 assert.equal(rememberChecked(checked,P(2,3),7,inspectionEvidenceEpoch(job,suspicion),'personal'),true);
 observeSuspicion(suspicion,{id:'faint',at:8,kind:'orient',cause:'faint cue'});
 assert.equal(suspicion.lastEvidenceAt,8,'perception history still updates');
 assert.equal(recentlyChecked(checked,P(2,3),9,inspectionEvidenceEpoch(job,suspicion)),true);
 assert.equal(recentlyChecked(checked,P(2,3),9,inspectionEvidenceEpoch({...job,chosenAt:9},suspicion)),false);
});

test('AI3 probe progress belongs only to the active episode and identical geometry',()=>{
 const job={kind:'investigate',chosenAt:5,reason:'local cue'};
 const prior={origin:P(1,2),target:P(3,4),revision:5,mode:'approach',cursor:8,job};
 assert.equal(resumeInspectionCursor(prior,job,P(1,2),P(3,4),5,'approach'),8);
 assert.equal(resumeInspectionCursor(prior,{...job,chosenAt:6},P(1,2),P(3,4),5,'approach'),0);
 assert.equal(resumeInspectionCursor(prior,job,P(1,2),P(3,4),6,'approach'),0);
 job.outcome='failed';
 assert.equal(resumeInspectionCursor(prior,job,P(1,2),P(3,4),5,'approach'),0);
});

test('AI3 physically deferred proposals retain their original lifetime and active coordination is not overwritten',()=>{
 const s=newSession(),a=enemies(s)[0];s.seconds=10;
 const p=report(20,10,P(a.p.x+50,a.p.y));
 a.alert='idle';a.traversalPending={};
 assert.equal(npcReportDisposition(a,p,10,false,false),'defer');
 a.traversalPending=null;a.coordinationRole='watch';a.coordinationUntil=10.7;
 assert.equal(npcReportDisposition(a,p,10.2,false,false),'defer');
 assert.equal(npcReportDisposition(a,p,11.51,false,false),'discard');
 a.coordinationRole=null;
 assert.equal(npcReportDisposition(a,p,10.8,false,false),'accept');
});
