import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchPresetDraft,createDispatchSetup} from '../src/dispatch-campaign-setup.ts';
import {dispatchCreationReview} from '../src/dispatch-campaign-review.ts';
import {createDispatchCareerFromDraft} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,hireRecruit,campaignRecruitBlock} from '../src/campaign-state.ts';
import {responseIsActionable} from '../src/dispatch-response-calendar.ts';
import {dispatchCareerProgress} from '../src/dispatch-career-profile.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {projectCareerProgression} from '../src/ui/campaign/career-progression.ts';
test('CP7 creator review and persistence match the selected career, legacy modes retained',()=>{
 const draft={...dispatchPresetDraft('career'),patrolCareer:true};
 assert.ok(dispatchCreationReview(draft).valid);assert.match(dispatchCreationReview(draft).reference,/Two patrol officers/);
 const c=createDispatchCareerFromDraft(813,draft);
 assert.equal(c.operators.length,2);assert.equal(c.inventory.serializedWeapons.length,0);
 assert.equal(c.supplies.cuffs,12);assert.ok(c.dispatchCareerProfile);assert.ok(readCampaign(JSON.stringify(c)));
 assert.equal(createDispatchSetup(draft).patrolCareer,undefined);
 assert.throws(()=>createDispatchSetup({...draft,economy:'unlimited'}));
 for(const preset of ['career','historical','decades','open','creative']){
  const other=createDispatchCareerFromDraft(813,dispatchPresetDraft(preset));
  assert.equal(other.dispatchCareerProfile,undefined);assert.equal(other.operators.length,4);
 }
});
test('CP7 seeded full career settlement, receipts, recruitment and save continuity',()=>{
 for(const seed of [812,814,921]){
  let c=newDispatchPatrolCareer(seed,true);
  for(let n=1;n<=25;n++){
   const job=c.contracts.find(k=>responseIsActionable(k,c.day));
   assert.ok(job,'seed '+seed+' day '+c.day+' has actionable work');
   const active=acceptContract(c,job.id);assert.equal(active.activeContractId,job.id);
   const r={id:'cp7-'+seed+'-'+n,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[]};
   const settled=resolveOperation(active,r);assert.equal(settled.dispatchDepartment.successful,n);
   assert.equal(resolveOperation(settled,r),settled);assert.deepEqual(weaponOwnershipIssues(settled),[]);
   assert.ok(settled.funds>=0);
   c=readCampaign(JSON.stringify(settled));assert.ok(c,'roundtrip '+seed+'/'+n);
   const progress=dispatchCareerProgress(c);assert.equal(progress.successful,n);
   if([3,7,12,20].includes(n)&&!campaignRecruitBlock(c)){c=hireRecruit(c);assert.equal(c.operators.at(-1).loadout.slots.primary,'primary-none');}
   assert.ok(c.contracts.some(k=>k.status==='available'&&k.dispatchCase?.careerBand===0&&k.deadline>=c.day));
  }
  assert.equal(projectCareerProgression(c).nextMilestone,null);
 }
});
