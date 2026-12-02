import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign,prepareDispatchOpening} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {projectDispatchDuty} from '../src/ui/campaign/dispatch-duty.ts';
import {projectCareerReturn} from '../src/ui/campaign/career-return-summary.ts';
import {projectVerdigrisMap} from '../src/ui/campaign/verdigris-map.ts';

test('CE11 first shift, explicit commitment, evidence settlement, HQ and reload',()=>{
 const c=prepareDispatchOpening(newDispatchPilotCampaign(503));
 const snapshot=JSON.stringify(c),duty=projectDispatchDuty(c);
 assert.equal(duty.stage,'first');
 assert.equal(duty.lead.scale,'small');
 assert.equal(projectVerdigrisMap(c).groups.length,3);
 assert.equal(JSON.stringify(c),snapshot);
 const committed=acceptContract(c,duty.lead.id);
 assert.equal(projectDispatchDuty(committed).stage,'committed');
 const loaded=readCampaign(JSON.stringify(committed));
 assert.ok(loaded);
 assert.equal(loaded.activeContractId,duty.lead.id);
 const report={id:'first-shift-test',contractId:duty.lead.id,day:loaded.day,
  outcome:'failure',grade:'D',elapsed:60,objective:false,participatingIds:[...loaded.squadIds],
  casualties:[],events:[],disposition:'withdrawn',
  intelRecovered:1,recoveredEvidence:[{id:'first-ledger',kind:'documents'}]};
 const returned=resolveOperation(loaded,report);
 assert.equal(returned.activeContractId,null);
 assert.equal(returned.day,c.day+1);
 assert.equal(projectCareerReturn(returned).headline,'Team withdrew');
 assert.equal(projectCareerReturn(returned).discoveredLeads.length,1);
 const map=projectVerdigrisMap(returned),group=map.groups.find(g=>g.id===duty.lead.id);
 assert.equal(group.edges.length,1);
 assert.ok(returned.contracts.some(k=>!k.graph&&!k.followUpOf&&k.status==='available'));
 assert.equal(resolveOperation(returned,report),returned);
 const saved=readCampaign(JSON.stringify(returned));
 assert.ok(saved);
 assert.deepEqual(projectVerdigrisMap(saved),map);
 assert.deepEqual(projectDispatchDuty(saved),projectDispatchDuty(returned));
});
test('CE11 readiness and urgency override optional case suggestions',()=>{
 const c=prepareDispatchOpening(newDispatchPilotCampaign(503));
 const injured={...c,operators:c.operators.map((o,i)=>i===0?{...o,recoveryDays:2}:o)};
 assert.equal(projectDispatchDuty(injured).stage,'readiness');
 const noOffers={...c,history:[{id:'prior',contractId:'old'}],contracts:[]};
 assert.equal(projectDispatchDuty(noOffers).stage,'standby');
});
