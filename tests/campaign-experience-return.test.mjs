import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation} from '../src/campaign-state.ts';
import {projectCareerReturn} from '../src/ui/campaign/career-return-summary.ts';

test('CE8 reports only settled outcomes and current personnel consequences',()=>{
 const base=newDispatchPilotCampaign(503);
 assert.equal(projectCareerReturn(base),null);
 const job=base.contracts[0];
 const active=acceptContract(base,job.id);
 const report={id:'ce8-result',contractId:job.id,day:base.day,outcome:'failure',
  grade:'D',elapsed:90,participatingIds:[...base.squadIds],casualties:[],objective:false,
  disposition:'withdrawn',intelRecovered:2,events:[]};
 const settled=resolveOperation(active,report);
 const before=JSON.stringify(settled);
 const summary=projectCareerReturn(settled);
 assert.ok(summary);
 assert.equal(summary.reportId,report.id);
 assert.equal(summary.headline,'Team withdrew');
 assert.equal(summary.evidence,2);
 assert.equal(summary.objective,'Objective recorded incomplete');
 assert.ok(summary.linked.length>0);
 for(const row of summary.linked)
  assert.ok(settled.contracts.some(k=>k.id===row.id&&k.followUpOf===job.id&&k.status==='available'));
 assert.equal(JSON.stringify(settled),before);
});

test('CE9 omits expired or unrelated opportunities and does not invent legacy intel',()=>{
 const base=newDispatchPilotCampaign(35),job=base.contracts[0];
 const report={id:'ce9-result',contractId:job.id,day:base.day,outcome:'failure',
  grade:'D',elapsed:90,participatingIds:[...base.squadIds],casualties:[],objective:false,events:[]};
 const settled=resolveOperation(acceptContract(base,job.id),report);
 const summary=projectCareerReturn(settled);
 assert.ok(summary);
 assert.equal(summary.evidence,null);
 assert.deepEqual(summary.linked,[]);
});
