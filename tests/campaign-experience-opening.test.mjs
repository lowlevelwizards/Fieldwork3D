import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign,prepareDispatchOpening} from '../src/dispatch-campaign-starter.ts';
import {dispatchPresetDraft} from '../src/dispatch-campaign-setup.ts';
import {validDispatchCase} from '../src/dispatch-case-contract.ts';
import {acceptContract,newCampaign,readCampaign} from '../src/campaign-state.ts';
import {projectOperationsSummary} from '../src/ui/campaign/operations-summary.ts';

test('CE7 authored first assignment preserves the offer identity and other cases',()=>{
 for(const seed of [1,35,503,1440,2026]){
  const base=newDispatchPilotCampaign(seed),before=JSON.stringify(base);
  const original=projectOperationsSummary(base).leadCase;
  const next=prepareDispatchOpening(base),job=projectOperationsSummary(next).leadCase;
  assert.ok(job&&original);
  assert.equal(job.id,original.id);
  assert.equal(job.seed,original.seed);
  assert.equal(job.kind,'rescue');
  assert.equal(job.risk,1);
  assert.equal(job.scale,'standard');
  assert.equal(job.intel,'floor-plan');
  assert.equal(job.objectiveIntel,'confirmed');
  assert.equal(job.dispatchCase.incidentId,'welfare-response');
  assert.ok(validDispatchCase(job.dispatchCase,job.kind));
  assert.deepEqual(next.contracts.filter(k=>k.id!==job.id),base.contracts.filter(k=>k.id!==job.id));
  assert.equal(JSON.stringify(base),before);
  assert.ok(readCampaign(JSON.stringify(next)));
  const accepted=acceptContract(next,job.id);
  assert.equal(accepted.activeContractId,job.id);
  assert.equal(prepareDispatchOpening(accepted),accepted);
 }
});

test('CE7 leaves alternate modes and advanced careers alone',()=>{
 const classic=newCampaign(123);
 assert.equal(prepareDispatchOpening(classic),classic);
 for(const preset of ['historical','decades','open','creative']){
  const c=newDispatchPilotCampaign(123,dispatchPresetDraft(preset));
  assert.equal(prepareDispatchOpening(c),c);
 }
});
