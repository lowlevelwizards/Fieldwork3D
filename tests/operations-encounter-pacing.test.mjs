import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptContract,createContracts,newOperationsCampaign,readCampaign} from '../src/campaign-state.ts';
import {assignmentGeneration,validCampaignAssignment} from '../src/campaign-assignment-policy.ts';
import {chooseHostileBudget,operationsPopulationBonus} from '../src/worldgen/encounter-population.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';

test('Operations ramp is bounded, leaves opening and quiet orders alone, and does not change other modes',()=>{
 let byTwo=0,byThree=0;
 const rooms=Array.from({length:16},(_,i)=>({id:'r'+i,kind:'room',w:170,h:160}));
 const legacy={mission:'hold',risk:3,hostileLimit:10};
 for(let seed=1;seed<=64;seed++){
  const standard={seed,scale:'standard',rooms};
  const expanded={...standard,scale:'expanded'};
  assert.equal(chooseHostileBudget(standard,{...legacy,operationsPacing:'opening'},'guarded'),
   chooseHostileBudget(standard,legacy,'guarded'));
  assert.equal(chooseHostileBudget(standard,{...legacy,operationsPacing:'established'},'guarded'),
   chooseHostileBudget(standard,legacy,'guarded')+1);
  for(const premise of ['vacant','after-hours'])
   assert.equal(chooseHostileBudget(expanded,{...legacy,operationsPacing:'veteran'},premise),
    chooseHostileBudget(expanded,legacy,premise));
  assert.equal(chooseHostileBudget(expanded,{...legacy,risk:1,operationsPacing:'veteran'},'guarded'),
   chooseHostileBudget(expanded,{...legacy,risk:1},'guarded'));
  const context={...legacy,operationsPacing:'veteran'};
  const extra=operationsPopulationBonus(expanded,context,'guarded');
  if(extra===2)byTwo++;
  if(extra===3)byThree++;
  assert.equal(chooseHostileBudget(expanded,context,'guarded'),
   Math.min(12,chooseHostileBudget(expanded,legacy,'guarded')+extra));
  assert.equal(chooseHostileBudget(expanded,{...legacy,careerBand:0,operationsPacing:'veteran'},'guarded'),
   chooseHostileBudget(expanded,{...legacy,careerBand:0},'guarded'));
 }
 assert.ok(byTwo>0&&byThree>0);
});

test('new assignment pacing survives save/acceptance but legacy C1 offers stay legacy',()=>{
 const fresh=newOperationsCampaign(12,'western');
 const accepted=acceptContract(fresh,fresh.contracts[0].id);
 const loaded=readCampaign(JSON.stringify(accepted));
 const job=loaded.contracts.find(j=>j.id===loaded.activeContractId);
 assert.equal(job.assignment.encounterPacingV1,true);
 assert.equal(assignmentGeneration(job).operationsPacing,'opening');
 const legacy=structuredClone(loaded);
 const prior=legacy.contracts.find(j=>j.id===job.id);
 delete prior.assignment.encounterPacingV1;
 const old=readCampaign(JSON.stringify(legacy));
 assert.equal(assignmentGeneration(old.contracts.find(j=>j.id===job.id)).operationsPacing,undefined);
 assert.equal(validCampaignAssignment({...job.assignment,encounterPacingV1:2},job.kind),false);
});

test('same-count Operations encounter uses more zones without losing objective or actors',()=>{
 const state=newOperationsCampaign(12,'western');
 const job=state.contracts.find(j=>j.seed===3928667181);
 assert.equal(job.scale,'small');
 const {operationsPacing,archetype,propertyPlanV1,...policy}=assignmentGeneration(job);
 const options={archetype,propertyPlanV1,electricalInfrastructure:true};
 const context={...policy,mission:job.kind,risk:job.risk,forceContext:'military',operationsOpposition:'eastern',
  enableIncidentIntent:true,strictIncident:true};
 const before=generateSite(job.seed,job.scale,undefined,context,options);
 const after=generateSite(job.seed,job.scale,undefined,{...context,operationsPacing},options);
 assert.equal(after.enemies.length,before.enemies.length);
 assert.ok(after.encounter.diagnostics.occupiedZones>before.encounter.diagnostics.occupiedZones);
 assert.deepEqual(after.objective,before.objective);
 assert.deepEqual(auditSite(after).errors,[]);
});

test('a live Large veteran offer can add three without changing the map or objective',()=>{
 const fresh=newOperationsCampaign(15,'western');
 const state={...fresh,day:42,operationsSuccessfulCount:32,command:{...fresh.command,tier:5}};
 const board={...state,contracts:createContracts(15,42,[],state.regionalPressure,false,state)};
 const accepted=acceptContract(board,'ct-42-1-1ee6746');
 assert.equal(accepted.activeContractId,'ct-42-1-1ee6746');
 const job=accepted.contracts.find(j=>j.id===accepted.activeContractId);
 assert.equal(job.scale,'large');
 const {operationsPacing,archetype,propertyPlanV1,...policy}=assignmentGeneration(job);
 const context={...policy,mission:job.kind,risk:job.risk,forceContext:'military',operationsOpposition:'eastern',
  enableIncidentIntent:true,strictIncident:true};
 const options={archetype,propertyPlanV1,electricalInfrastructure:true};
 const before=generateSite(job.seed,job.scale,undefined,context,options);
 const after=generateSite(job.seed,job.scale,undefined,{...context,operationsPacing},options);
 assert.equal(after.enemies.length,before.enemies.length+3);
 assert.deepEqual(after.rooms,before.rooms);
 assert.deepEqual(after.objective,before.objective);
 const audit=auditSite(after);
 assert.deepEqual(audit.errors,[]);
 assert.equal(audit.designQuality.hardMobilityIssues??0,0);
});
