import test from 'node:test';
import assert from 'node:assert/strict';
import {assessOperation,OPERATION_KINDS} from '../src/breach-operations.ts';
import {newOperationsCampaign,acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {newSession,debrief,team,enemies} from '../src/breach-game.ts';
import {GRADE_CONSEQUENCES,validOperationScoreBreakdown} from '../src/breach-operation-grade.ts';
const base={assessmentVersion:3,kind:'intel',outcome:'success',objective:true,teamSize:4,casualties:0,shots:0,hits:0,elapsed:120,extracted:4};
const assess=(extras={})=>assessOperation({...base,...extras},true);
test('fixed ledger: routine A, earned S, identical values across modes and mission sizes',()=>{
 for(const kind of OPERATION_KINDS)for(const teamSize of [2,4,8])for(const dispatch of [false,true]){
  const clean=assess({kind,teamSize,dispatch});assert.equal(clean.score,90);assert.equal(clean.grade,'A');
  assert.equal(assess({kind,teamSize,dispatch,lightlyWounded:1}).score,87);
  assert.equal(assess({kind,teamSize,dispatch,heavilyWounded:1}).score,84);
  const excellent=assess({kind,teamSize,dispatch,recoveredIntel:2,optionalSuspectsExtracted:1});
  assert.equal(excellent.score,98);assert.equal(excellent.grade,'S');
  assert.ok(validOperationScoreBreakdown(excellent.scoreComponents,excellent.score));
 }
});
test('withdrawal, objective failure, minor/major harm and distinct personnel consequences',()=>{
 assert.equal(assess({casualties:1,evacuatedCasualties:1}).score,82);
 assert.equal(assess({casualties:1,missingOperators:1}).score,72);
 assert.equal(assess({casualties:1,deceasedOperators:1}).score,66);
 assert.equal(assess({outcome:'failure',objective:false,disposition:'withdrawn'}).score,55);
 assert.equal(assess({outcome:'failure',objective:false}).grade,'F');
 assert.equal(assess({civilianPlayerInjured:1}).score,78);
 assert.equal(assess({civilianPlayerDown:1,recoveredIntel:2,optionalSuspectsExtracted:3}).score,54);
 assert.equal(assess({restrainedSuspectImpacts:1,recoveredIntel:2,optionalSuspectsExtracted:3}).score,54);
 assert.equal(assess({kind:'capture',captureOutcome:'critical'}).score,78);
 assert.equal(assess({kind:'capture',captureOutcome:'stabilized'}).score,90);
});
test('no grinding shots, kills, treatment, elapsed time, or discovered evidence; finite earned bonus',()=>{
 const routine=assess();
 assert.equal(assess({shots:300,hits:300,elapsed:3600,kills:99,personsStabilized:30,promptCareEpisodes:30,careEpisodes:30,evidenceAvailable:6,weaponsAvailable:300,civilianTotal:50}).score,routine.score);
 assert.equal(assess({recoveredIntel:100,weaponsSecured:100,optionalCiviliansRecovered:100,optionalSuspectsRestrained:100,optionalSuspectsExtracted:100}).score,100);
 assert.equal(assess({handover:true,unsecuredSurrenders:2}).score,84);
 assert.equal(assess({handover:true,handoverUnresolvedThreats:2}).score,70);
 assert.equal(assess({handover:false,unsecuredSurrenders:2}).score,90);
});
test('authoritative session debrief deduplicates secured suspect evidence and retains no-op reporting for accuracy',()=>{
 const s=newSession(0,48151,'full-view','small','clear');
 s.phase='won';s.mission='done';s.squadExtractionRequired=false;
 const a=team(s)[0],e=enemies(s)[0];assert.ok(e);
 const item={id:1,physicalId:'test',ownerId:e.id,status:'secured',securedById:a.id};
 s.droppedFirearms=[item,{...item,id:2},{...item,id:3,physicalId:'friendly',ownerId:a.id},{...item,id:4,physicalId:'temporary',temporaryPlacement:true}];
 // A restricted operator enters with existing stage 2 but no new wounds.
 a.injuryStage=2;a.health=2;
 const clean=debrief(s);
 assert.equal(clean.score,91);assert.equal(clean.grade,'A');
 assert.equal(clean.interventionCounts.weaponsSecured,1);
 assert.ok(validOperationScoreBreakdown(clean.scoreComponents,clean.score));
 const repeated=debrief(s);
 assert.deepEqual(clean.scoreComponents,repeated.scoreComponents);
});
test('live ledger survives campaign settlement and reload without recalculating historical grades',()=>{
 let c=newOperationsCampaign(517,'western');
 const k=c.contracts.find(k=>k.status==='available');
 c=acceptContract(c,k.id);
 const score=assess({recoveredIntel:2,optionalSuspectsExtracted:1});
 const report={id:'score-v3',contractId:k.id,day:c.day,outcome:'success',grade:score.grade,operationScore:score.score,operationScoreBreakdown:score.scoreComponents,
  elapsed:120,participatingIds:c.squadIds,objective:true,casualties:[],events:[],extractedIds:c.squadIds};
 const next=resolveOperation(c,report);assert.notEqual(next,c);
 assert.equal(next.history.at(-1).commandReceipt.meritDelta,GRADE_CONSEQUENCES.S.merit);
 const loaded=readCampaign(JSON.stringify(next));assert.ok(loaded);
 assert.deepEqual(loaded.history.at(-1).operationScoreBreakdown,score.scoreComponents);
 const tampered=structuredClone(next);tampered.history.at(-1).operationScoreBreakdown[0].amount++;
 assert.equal(readCampaign(JSON.stringify(tampered)),null);
 const historical=structuredClone(next);delete historical.history.at(-1).operationScoreBreakdown;
 assert.ok(readCampaign(JSON.stringify(historical)));
 assert.equal(resolveOperation(next,report),next);
});

test('restrained-person incidents deduplicate repeated event representations; civilian severity is attributable and exclusive',()=>{
 const s=newSession(0,48151,'full-view','small','clear');
 s.phase='won';s.mission='done';s.squadExtractionRequired=false;
 const event={meta:{conductImpact:{shotId:55,restrainedSuspect:true}}};
 s.battleEvents.push(event,{...event});
 let stats=debrief(s);
 assert.equal(stats.conductTiming.restrainedSuspectImpacts,1);
 assert.equal(stats.scoreComponents.find(c=>c.label.startsWith('RESTRAINED PERSON HARM')).amount,-40);
 s.battleEvents.push({meta:{conductImpact:{shotId:56,restrainedSuspect:true}}});
 stats=debrief(s);assert.equal(stats.conductTiming.restrainedSuspectImpacts,2);
 s.civilianHarmEvents.push(
  {sourceSide:'blue',victimId:'a',severity:'injured'},
  {sourceSide:'blue',victimId:'a',severity:'incapacitated'},
  {sourceSide:'red',victimId:'b',severity:'incapacitated'});
 stats=debrief(s);
 assert.equal(stats.civilianPlayerInjured,0);assert.equal(stats.civilianPlayerDown,1);
 assert.ok(stats.scoreComponents.some(c=>c.label.startsWith('SQUAD-ATTRIBUTED CIVILIAN INCAPACITATION')&&c.amount===-35));
});
