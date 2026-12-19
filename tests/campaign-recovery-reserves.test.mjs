import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptContract,assignOperatorToSlot,campaignSquadPresent,newOperationsCampaign,readCampaign,removeDeploymentMember,resolveOperation,standDownCampaignDay} from '../src/campaign-state.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {projectCareerTeam} from '../src/ui/campaign/team-summary.ts';

const operations=()=>{
 const c=newOperationsCampaign(211,'western');
 return c.squadIds.slice(2).reduce((next,id)=>removeDeploymentMember(next,id),c);
};

for(const [mode,start] of [
 ['Operations',operations],
 ['Dispatch',()=>newDispatchPatrolCareer(812)],
]){
 test(mode+' moves an evacuated operator to reserves while leaving restricted duty assigned',()=>{
  const c=start();
  const [patient,partner]=c.squadIds;
  const job=c.contracts.find(k=>k.status==='available');
  const active=acceptContract(c,job.id);
  assert.equal(active.activeContractId,job.id);
  const settled=resolveOperation(active,{id:'recovery-reserves',contractId:job.id,day:active.day,
   outcome:'failure',grade:'D',elapsed:60,objective:false,participatingIds:active.squadIds,
   events:[],casualties:[patient],criticalIds:[patient],evacuatedIds:[patient],extractedIds:[patient,partner],
   performance:[{id:partner,shots:0,hits:0,pointShots:0,aimedShots:0,longHits:0,injuryStage:1,survived:true,magazine:c.operators[1].magazine,reserve:c.operators[1].reserve}]});
  assert.notEqual(settled,active);
  assert.deepEqual(settled.squadIds,[partner]);
  const projection=projectCareerTeam(settled);
  assert.equal(projection.restricted,1);
  assert.equal(projection.ready,1);
  assert.deepEqual(projection.reserves.filter(o=>o.recoveryDays>0).map(o=>o.id),[patient]);
  assert.equal(assignOperatorToSlot(settled,1,patient),settled);
  assert.ok(campaignSquadPresent(settled));
  let next=settled;
  while(next.operators.find(o=>o.id===patient).recoveryDays>0)next=standDownCampaignDay(next);
  assert.deepEqual(next.squadIds,[partner],'no automatic re-assignment after recovery');
  assert.deepEqual(assignOperatorToSlot(next,1,patient).squadIds,[partner,patient]);
 });
}
test('Operations save migration vacates unavailable slots but leaves a committed roster untouched',()=>{
 const c=operations();
 const [patient,partner]=c.squadIds;
 const assigned={...c,operators:c.operators.map(o=>({...o,recoveryDays:o.id===patient?3:2}))};
 const loaded=readCampaign(JSON.stringify(assigned));
 assert.deepEqual(loaded?.squadIds,[partner]);
 assert.equal(projectCareerTeam(loaded).reserves[0].id,patient);
 assert.deepEqual(loaded.operators.find(o=>o.id===patient).loadout,c.operators.find(o=>o.id===patient).loadout);
 const allRecovering=readCampaign(JSON.stringify({...assigned,operators:assigned.operators.map(o=>({...o,recoveryDays:3}))}));
 assert.deepEqual(allRecovering?.squadIds,[]);
 const locked=acceptContract(c,c.contracts.find(k=>k.status==='available').id);
 assert.deepEqual(readCampaign(JSON.stringify({...locked,operators:assigned.operators}))?.squadIds,[patient,partner]);
});
