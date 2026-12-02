import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign,prepareDispatchOpening} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {graphSituation,graphEncounterPressure,GRAPH_PACING} from '../src/dispatch-campaign-graph.ts';
import {chooseEncounterProfile} from '../src/worldgen/encounter-profiles.ts';
import {generateSite} from '../src/breach-site.ts';

const fresh=()=>prepareDispatchOpening(newDispatchPilotCampaign(503));
const node=(c,root,id)=>c.contracts.find(k=>k.graph?.rootId===root.id&&k.graph.nodeId===id);
function settle(c,k,outcome,evidence=[]){
 const active=acceptContract(c,k.id);
 assert.equal(active.activeContractId,k.id);
 const r={id:'cg10-'+k.id,contractId:k.id,day:c.day,outcome,grade:'B',elapsed:60,
  participatingIds:[...c.squadIds],casualties:[],objective:outcome==='success',
  recoveredEvidence:evidence,intelRecovered:evidence.length,events:[]};
 const next=resolveOperation(active,r);
 assert.ok(readCampaign(JSON.stringify(next)));
 return next;
}
test('CG10 failed response with extracted records produces caution, not live threat knowledge',()=>{
 const c=fresh(),root=c.contracts[0];
 const next=settle(c,root,'failure',[{id:'cg10-ledger',kind:'documents'}]);
 const follow=node(next,root,'records');
 assert.ok(follow);
 assert.equal(graphSituation(next,follow).unresolved,true);
 assert.equal(graphSituation(next,follow).pressure,'heightened');
 assert.equal(follow.intel,'scouted');
 assert.equal(follow.objectiveIntel,'approximate');
 assert.equal(follow.deadline-next.day,GRAPH_PACING.unresolvedWindow);
 const active=acceptContract(next,follow.id);
 assert.equal(graphEncounterPressure('mission',active,follow.seed,false),'heightened');
 assert.equal(graphEncounterPressure('mission',active,follow.seed,true),undefined);
 assert.equal(graphEncounterPressure('quick',active,follow.seed,false),undefined);
 assert.equal(graphEncounterPressure('training',active,follow.seed,false),undefined);
 assert.equal(graphEncounterPressure('mission',active,follow.seed+1,false),undefined);
 assert.equal(graphEncounterPressure('mission',next,follow.seed,false),undefined);
 assert.deepEqual(graphSituation(readCampaign(JSON.stringify(active)),follow),graphSituation(active,follow));
});
test('CG10 corroboration supplies floor plan before commitment but does not change site identity',()=>{
 let c,root;
 for(let seed=1;seed<=64;seed++){
  const candidate=prepareDispatchOpening(newDispatchPilotCampaign(seed));
  const k=candidate.contracts.find(k=>k.graph?.templateId==='welfare-trace-v2');
  if(k){c=candidate;root=k;break;}
 }
 assert.ok(c&&root);
 c=settle(c,root,'success',[{id:'records',kind:'documents'},{id:'phone',kind:'communications'}]);
 const a=node(c,root,'records'),b=node(c,root,'contact');
 c=settle(c,a,'success');
 const before=node(c,root,'verification');
 assert.equal(before.intel,'scouted');
 c=settle(c,b,'success');
 const after=node(c,root,'verification');
 assert.equal(after.seed,before.seed);
 assert.equal(after.deadline,before.deadline);
 assert.equal(after.intel,'floor-plan');
 assert.equal(after.objectiveIntel,before.objectiveIntel);
 assert.equal(graphSituation(c,after).corroborated,true);
 assert.equal(graphSituation(c,after).pressure,undefined);
 const late={...c,day:after.deadline};
 assert.equal(graphSituation(late,after).pressure,'heightened');
 assert.equal(graphSituation(late,after).urgent,true);
});
test('CG10 pressure changes seeded encounter distribution without inventing a new profile',()=>{
 let baseline=0,heightened=0;
 for(let seed=1;seed<=128;seed++){
  const a=chooseEncounterProfile('routine',seed,'clear');
  const b=chooseEncounterProfile('routine',seed,'clear',undefined,'heightened');
  assert.equal(b,chooseEncounterProfile('routine',seed,'clear',undefined,'heightened'));
  baseline+=Number(a==='prepared'||a==='active');
  heightened+=Number(b==='prepared'||b==='active');
 }
 assert.ok(heightened>baseline);
});
test('CG10 actual generated follow-up preserves incident and mission under heightened context',()=>{
 const c=fresh(),root=c.contracts[0];
 const next=settle(c,root,'failure',[{id:'ledger',kind:'documents'}]);
 const job=node(next,root,'records');
 const context={mission:job.kind,risk:job.risk,enableIncidentIntent:true,
  strictIncident:true,incidentId:job.dispatchCase.incidentId,forceContext:'civilian',campaignPressure:'heightened'};
 const site=generateSite(job.seed,job.scale,undefined,context,{archetype:job.dispatchCase.archetype});
 assert.equal(site.encounter.mission,job.kind);
 assert.equal(site.encounter.incidentIntentId,job.dispatchCase.incidentId);
 assert.equal(site.archetype,job.dispatchCase.archetype);
 assert.ok(site.doors.some(d=>d.id==='FRONT'));
});
test('CG11 staggered compact openings and longer conclusion window',()=>{
 const c=fresh();
 const due=c.contracts.map(k=>k.deadline).sort((a,b)=>a-b);
 assert.deepEqual(due,[c.day+GRAPH_PACING.openingWindow,c.day+GRAPH_PACING.openingWindow+1,c.day+GRAPH_PACING.openingWindow+2]);
 assert.ok(c.contracts.every(k=>k.scale==='small'));
 assert.ok(GRAPH_PACING.conclusionWindow>GRAPH_PACING.branchWindow);
 assert.ok(GRAPH_PACING.unresolvedWindow<GRAPH_PACING.branchWindow);
});
