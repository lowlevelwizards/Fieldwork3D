import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign,prepareDispatchOpening} from '../src/dispatch-campaign-starter.ts';
import {dispatchPresetDraft} from '../src/dispatch-campaign-setup.ts';
import {validDispatchCase} from '../src/dispatch-case-contract.ts';
import {validDispatchGraphCase} from '../src/dispatch-campaign-graph.ts';
import {acceptContract,newCampaign,readCampaign} from '../src/campaign-state.ts';
import {campaignDeploymentSettings} from '../src/campaign-rules.ts';
import {generateSite} from '../src/breach-site.ts';

test('CG1 all opening choices are seeded compact authored cases and persist',()=>{
 const kinds=new Set();
 for(const seed of [1,35,503,1440,2026,2027,2028,2030]){
  const base=newDispatchPilotCampaign(seed),before=JSON.stringify(base);
  const next=prepareDispatchOpening(base);
  assert.equal(next.contracts.length,base.contracts.length);
  assert.deepEqual(prepareDispatchOpening(base),next);
  assert.equal(prepareDispatchOpening(next),next);
  for(const job of next.contracts){
   const original=base.contracts.find(k=>k.id===job.id);
   assert.ok(original);
   assert.equal(job.seed,original.seed);
   assert.equal(job.risk,1);
   assert.equal(job.scale,'small');
   assert.equal(campaignDeploymentSettings(next,job).scale,'small');
   assert.ok(validDispatchCase(job.dispatchCase,job.kind));
   assert.ok(validDispatchGraphCase(job.graph,job));
   kinds.add(job.dispatchCase.archetype);
   assert.equal(acceptContract(next,job.id).activeContractId,job.id);
  }
  assert.equal(JSON.stringify(base),before);
  assert.ok(readCampaign(JSON.stringify(next)));
 }
 assert.equal(kinds.size,6);
});
test('CG1 generated opening maps exercise compact footprint and actual encounter',()=>{
 const witnessed=new Set();
 for(let seed=1;seed<=32&&witnessed.size<6;seed++){
  const campaign=prepareDispatchOpening(newDispatchPilotCampaign(seed));
  for(const job of campaign.contracts){
   const archetype=job.dispatchCase.archetype;
   if(witnessed.has(archetype))continue;
   const site=generateSite(job.seed,'small',undefined,{
    mission:job.kind,risk:job.risk,enableIncidentIntent:true,strictIncident:true,
    incidentId:job.dispatchCase.incidentId,forceContext:'civilian',enableCivilians:true
   },{archetype});
   assert.equal(site.scale,'small');
   assert.equal(site.archetype,archetype);
   assert.ok(site.roomCount>0&&site.roomCount<=12,archetype+' compact room count '+site.roomCount);
   assert.ok(site.doors.some(d=>d.id==='FRONT'));
   assert.equal(site.encounter?.mission,job.kind);
   assert.equal(site.encounter?.incidentIntentId,job.dispatchCase.incidentId);
   witnessed.add(archetype);
  }
 }
 assert.equal(witnessed.size,6);
});
test('CG1 leaves alternate modes and advanced careers alone',()=>{
 const classic=newCampaign(123);
 assert.equal(prepareDispatchOpening(classic),classic);
 for(const preset of ['historical','decades','open','creative']){
  const c=newDispatchPilotCampaign(123,dispatchPresetDraft(preset));
  assert.equal(prepareDispatchOpening(c),c);
 }
});
