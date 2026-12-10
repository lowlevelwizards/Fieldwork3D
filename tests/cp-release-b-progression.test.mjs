import test from 'node:test';
import assert from 'node:assert/strict';
import {DISPATCH_PATROL_PROFILE,dispatchCareerProgress,dispatchProgressionReceipt,validDispatchProgressionReceipt} from '../src/dispatch-career-profile.ts';
import {campaignDeploymentCapacity,rosterCapacity,progressionRecruitCost} from '../src/campaign-personnel-readiness.ts';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {campaignSquadPresent,assignOperatorToSlot,campaignRecruitBlock,readCampaign,acceptContract,resolveOperation} from '../src/campaign-state.ts';
const fixture=()=>{const c=newDispatchPilotCampaign(812);const operators=c.operators.slice(0,2);return {...c,operators,squadIds:operators.map(o=>o.id),dispatchCareerProfile:DISPATCH_PATROL_PROFILE};};
test('CP2 chapter capacities preserve legacy rules',()=>{
 const legacy=newDispatchPilotCampaign(812),c=fixture();
 assert.equal(campaignDeploymentCapacity(legacy),8);assert.equal(rosterCapacity(legacy),8);
 assert.equal(campaignDeploymentCapacity(c),2);assert.equal(rosterCapacity(c),2);
 assert.equal(campaignSquadPresent(c),true);assert.equal(assignOperatorToSlot(c,2,c.operators[0].id),c);
 assert.match(campaignRecruitBlock(c),/Enhanced Response/);
 const enhanced={...c,dispatchDepartment:{...c.dispatchDepartment,responses:3,successful:3}};
 assert.equal(campaignDeploymentCapacity(enhanced),3);assert.equal(rosterCapacity(enhanced),4);
 assert.equal(progressionRecruitCost(enhanced),450);assert.equal(progressionRecruitCost({...enhanced,operators:[]}),0);
 assert.equal(readCampaign(JSON.stringify({...c,squadIds:[...c.squadIds,'invalid']})),null);
 assert.equal(dispatchCareerProgress(legacy),null);
});
test('CP2 exact crossing validation',()=>{
 const r=dispatchProgressionReceipt(2,3);assert.deepEqual(r.milestones,['enhanced']);assert.equal(validDispatchProgressionReceipt(r),true);
 assert.equal(validDispatchProgressionReceipt({...r,milestones:['tactical']}),false);
 assert.throws(()=>dispatchProgressionReceipt(1,3));assert.deepEqual(dispatchProgressionReceipt(3,3).milestones,[]);
});
test('CP2 existing settlement records milestone once and preserves it on reload',()=>{
 const base=fixture(),c={...base,dispatchDepartment:{...base.dispatchDepartment,responses:2,successful:2}};
 const job=c.contracts.find(k=>k.status==='available'),active=acceptContract(c,job.id);
 const report={id:'cp2-success',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:60,objective:true,participatingIds:[...c.squadIds],casualties:[],events:[]};
 const settled=resolveOperation(active,report);
 assert.equal(settled.dispatchDepartment.successful,3);assert.deepEqual(settled.history.at(-1).dispatchProgression.milestones,['enhanced']);
 assert.equal(resolveOperation(settled,report),settled);
 const loaded=readCampaign(JSON.stringify(settled));assert.ok(loaded);
 assert.deepEqual(loaded.history.at(-1).dispatchProgression,settled.history.at(-1).dispatchProgression);
 assert.equal(campaignDeploymentCapacity(loaded),3);
});
