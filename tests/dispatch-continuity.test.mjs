import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchCaseCloseout} from '../src/dispatch-case-closeout.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,standDownCampaignDay} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {dispatchContinuity,recordedOperationTitle,dispatchOutcomeStory,dispatchInvestigationSubjects} from '../src/briefing/dispatch-continuity.ts';

test('F1: prior operation identity and only the receipt authorizing a branch survive reload',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const next=resolveOperation(active,{id:'f-source',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:60,
  participatingIds:c.squadIds,casualties:[],objective:true,events:[],
  recoveredEvidence:[{id:'f-records',kind:'documents',model:'folder'},{id:'f-contact',kind:'communications',model:'phone'}]});
 const linked=next.contracts.find(x=>x.graph?.sources.some(s=>s.receiptId));
 assert.ok(linked);
 const links=dispatchContinuity(next,linked),verified=links.find(x=>x.provenance==='verified');
 assert.ok(verified);assert.equal(verified.title,k.narrative.title);
 assert.ok(verified.evidenceSummary);
 assert.doesNotMatch(verified.evidenceSummary,verified.trigger==='records'?/phone/:/folder/);
 const restored=readCampaign(JSON.stringify(next));assert.ok(restored);
 assert.deepEqual(dispatchContinuity(restored,linked),links);
 const report=next.history.find(r=>r.contractId===k.id);
 assert.equal(recordedOperationTitle({...next,contracts:[]},report),k.narrative.title);
 const unavailable=dispatchContinuity({...next,history:[]},linked);
 assert.ok(unavailable.every(l=>l.provenance==='unavailable'&&l.outcome==='unrecorded'&&!l.evidenceSummary));
 assert.equal(dispatchContinuity({...next,rules:undefined},linked).length,0);
});

test('F1: unrelated recovered evidence cannot authorize a graph report',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const next=resolveOperation(active,{id:'f-source-2',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:60,
  participatingIds:c.squadIds,casualties:[],objective:true,events:[],
  recoveredEvidence:[{id:'f-records',kind:'documents'},{id:'f-contact',kind:'communications'}]});
 const linked=next.contracts.find(x=>x.graph?.sources.some(s=>s.receiptId));
 assert.ok(linked);
 const missing={...next,history:next.history.map(r=>({...r,recoveredEvidence:[{id:'unrelated',kind:'documents'}]}))};
 const before=JSON.stringify(missing);
 assert.ok(dispatchContinuity(missing,linked).every(l=>l.provenance==='unavailable'&&!l.evidenceSummary));
 assert.equal(JSON.stringify(missing),before);
});

test('F3: retrospective narrative uses settled record, never detached claims',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const report={id:'f-outcome',contractId:k.id,day:c.day,outcome:'failure',disposition:'withdrawn',grade:'C',elapsed:60,
 participatingIds:c.squadIds,casualties:[],objective:false,events:[],recoveredEvidence:[{id:'f-doc',kind:'documents',model:'folder'}]};
 assert.deepEqual(dispatchOutcomeStory(active,report),[]);
 const next=resolveOperation(active,report),stored=next.history.at(-1);
 const story=dispatchOutcomeStory(next,stored).join(' ');
 assert.match(story,/withdrew/);assert.match(story,/not recorded complete/);assert.match(story,/folder/);
 assert.doesNotMatch(story,/Confirmed deceased|Missing operator recovered/);
 assert.deepEqual(dispatchOutcomeStory(next,{...stored,objective:true}),dispatchOutcomeStory(next,stored));
});
test('F4: long-run recorded identities and verified links remain consistent across saves',()=>{
 let samples=0;
 for(let seed=920;seed<926;seed++){
  let c=newDispatchPatrolCareer(seed);
  for(let day=0;day<20;day++){
   const k=calendarProjection(c).actionable[0];
   if(!k){c=standDownCampaignDay(c);continue;}
   const active=acceptContract(c,k.id);assert.equal(active.activeContractId,k.id);
   c=resolveOperation(active,{id:'f-long-'+seed+'-'+day,contractId:k.id,day:c.day,outcome:'success',grade:'B',
   elapsed:60,participatingIds:c.squadIds,casualties:[],objective:true,events:[],
   recoveredEvidence:[{id:'records-'+day,kind:'documents'},{id:'contact-'+day,kind:'communications'}]});
   const restored=readCampaign(JSON.stringify(c));assert.ok(restored);
   for(const job of c.contracts.filter(x=>x.followUpOf)){
    const links=dispatchContinuity(c,job);
    assert.deepEqual(dispatchContinuity(restored,job),links);
    for(const link of links)if(link.provenance==='verified')assert.ok(c.history.some(r=>r.contractId===link.contractId));
   }
   const last=c.history.at(-1);
   assert.equal(recordedOperationTitle(c,last),k.narrative.title);
   assert.deepEqual(dispatchOutcomeStory(restored,last),dispatchOutcomeStory(c,last));
   c=restored;samples++;
  }
 }
 assert.ok(samples>=100);
 console.log('F long-run settled operations',samples);
});

test('F2: recurring record subjects remain scoped, named recovery remains exact, and prior records do not assert current presence',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const next=resolveOperation(active,{id:'f-affiliation',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:60,
 participatingIds:c.squadIds,casualties:[],objective:true,events:[],
 recoveredEvidence:[{id:'f-records',kind:'documents',evidence:{topic:'affiliation',group:'organised-criminals'}},
 {id:'f-contact',kind:'communications',evidence:{topic:'associates',group:'organised-criminals'}}]});
 const linked=next.contracts.find(x=>x.graph?.sources.some(s=>s.receiptId));
 assert.ok(linked);
 const subjects=dispatchInvestigationSubjects(next,linked);
 assert.equal(subjects.affiliationRecords.length,1);
 assert.equal(subjects.affiliationRecords[0].records,2);
 assert.equal(subjects.affiliationRecords[0].sourceOperations,1);
 assert.match(subjects.notes.join(' '),/current presence unconfirmed/);
 assert.ok(subjects.place);
 const unrelated=next.contracts.find(x=>x.graph?.rootId!==linked.graph.rootId&&!x.followUpOf);
 assert.ok(unrelated);
 assert.equal(dispatchInvestigationSubjects(next,unrelated).affiliationRecords.length,0);
 const restored=readCampaign(JSON.stringify(next));assert.ok(restored);
 assert.deepEqual(dispatchInvestigationSubjects(restored,linked),subjects);
 const missing=next.operators[0],recovery={...linked,id:'f-recovery',graph:undefined,recoveryOperatorId:missing.id,followUpOf:k.id};
 const retry={...recovery,id:'f-retry',followUpOf:recovery.id};
 const withRecovery={...next,contracts:[...next.contracts,recovery,retry]};
 assert.equal(dispatchInvestigationSubjects(withRecovery,recovery).person.id,missing.id);
 assert.deepEqual(dispatchInvestigationSubjects(withRecovery,recovery).person,dispatchInvestigationSubjects(withRecovery,retry).person);
});

test('F0: original reported lead survives contract archival; V1 historical saves stay valid',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0];
 const next=resolveOperation(acceptContract(c,k.id),{id:'f-archive',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:60,
 participatingIds:c.squadIds,casualties:[],objective:true,events:[]});
 const stored=next.history.at(-1);
 assert.equal(stored.narrativeSnapshot.version,2);
 assert.equal(dispatchCaseCloseout({...next,contracts:[]},stored).reported,k.narrative.lead);
 const {reportedLead,...prior}=stored.narrativeSnapshot;
 const legacy={...next,history:next.history.map(r=>r===stored?{...r,narrativeSnapshot:{...prior,version:1}}:r)};
 assert.ok(readCampaign(JSON.stringify(legacy)));
 const forged={...next,history:next.history.map(r=>r===stored?{...r,narrativeSnapshot:{...r.narrativeSnapshot,reportedLead:''}}:r)};
 assert.equal(readCampaign(JSON.stringify(forged)),null);
});
