import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {calendarProjection,transferResponse,deferResponse,recallResponse} from '../src/dispatch-response-calendar.ts';
import {investigationDepth,validInvestigationLineage,graphSituation,graphEncounterPressure,advanceDispatchGraph} from '../src/dispatch-campaign-graph.ts';
import {pressurePopulation,investigationBand,validCareerPressure,pressureCaseShape} from '../src/dispatch-career-pressure.ts';
import {recommendedDeploymentStrength} from '../src/campaign-deployment-readiness.ts';
import {dispatchCaseDossier} from '../src/dispatch-case-dossier.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditMissionScenario} from '../src/breach-mission-semantics.ts';
import {admissibleHostileCount} from '../src/worldgen/encounter-population-contract.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
const node=(c,root,id)=>c.contracts.find(k=>k.graph?.rootId===root.id&&k.graph.nodeId===id);
const evidence=[{id:'d-ledger',kind:'documents'},{id:'d-phone',kind:'communications'}];
const conduct={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};
function fixture(legacy=false){
 for(let seed=1;seed<=128;seed++){
  const c=newDispatchPatrolCareer(seed,legacy);
  const root=calendarProjection(c).actionable.find(k=>k.graph?.templateId==='welfare-trace-v2');
  if(root)return {c,root};
 }
 throw Error('No actionable welfare opening');
}
function reveal(c,id){
 for(let i=0;i<12;i++){
  if(calendarProjection(c).actionable.some(k=>k.id===id))return c;
  const open=calendarProjection(c).open.find(k=>k.id!==id&&!k.recoveryOperatorId);
  assert.ok(open,'queued case cannot be assigned');const next=transferResponse(c,open.id);
  assert.notEqual(next,c);c=next;
 }
 throw Error('Assignment remains queued');
}
function settle(c,k,outcome='success',receipts=[],review=true){
 c=reveal(c,k.id);const active=acceptContract(c,k.id);assert.equal(active.activeContractId,k.id);
 const r={id:'pressure-d-'+k.id,contractId:k.id,day:c.day,outcome,grade:outcome==='success'?'B':'D',elapsed:60,objective:outcome==='success',participatingIds:c.squadIds,casualties:[],events:[],recoveredEvidence:receipts,intelRecovered:receipts.length,...(review?{dispatchConductEvidence:{...conduct,discoveredEvidence:receipts.length,recoveredEvidence:receipts.length}}:{})};
 const next=resolveOperation(active,r);assert.equal(resolveOperation(next,r),next);
 assert.ok(readCampaign(JSON.stringify(next)),'roundtrip '+k.id);return next;
}
function chain(){
 let {c,root}=fixture();c=settle(c,root,'success',evidence);
 const records=node(c,root,'records');assert.ok(records);
 c=settle(c,records);const verify=node(c,root,'verification');assert.ok(verify);
 c=settle(c,verify);const conclusion=node(c,root,'conclusion');assert.ok(conclusion);
 return {c,root,records,verify,conclusion};
}
test('actual four-operation investigation escalates independent of two-person authorization',()=>{
 const {c,root,records,verify,conclusion}=chain();
 assert.deepEqual([root,records,verify,conclusion].map(k=>investigationDepth(c.contracts,k)),[1,2,3,4]);
 assert.deepEqual([root,records,verify,conclusion].map(k=>k.dispatchCase.careerBand),[0,2,3,4]);
 assert.deepEqual([records,verify,conclusion].map(k=>k.risk),[2,3,3]);
 assert.equal(conclusion.scale,'expanded');
 for(const [i,k] of [records,verify,conclusion].entries()){
  const p=k.dispatchCase.pressure;assert.equal(p.version,2);assert.equal(p.depth,i+2);assert.equal(p.unresolved,false);
  assert.equal(investigationBand(p),k.dispatchCase.careerBand);
  assert.ok(validInvestigationLineage(c.contracts,k));assert.ok(recommendedDeploymentStrength(k)>c.squadIds.length);
  assert.match(dispatchCaseDossier(c,k).relatedLabel,new RegExp('RESPONSE '+(i+2)));
 }
 const open=reveal(c,conclusion.id);assert.equal(acceptContract(open,conclusion.id).activeContractId,conclusion.id,'understrength deployment remains permitted');
});
test('failure can reveal a verified evidence branch but not an objective-only edge',()=>{
 let {c,root}=fixture();const no=settle(c,root,'failure',[]);assert.equal(node(no,root,'records'),undefined);assert.equal(node(no,root,'contact'),undefined);
 c=settle(c,root,'failure',[evidence[0]]);
 const records=node(c,root,'records');assert.ok(records);assert.equal(records.dispatchCase.pressure.unresolved,true);
 assert.equal(node(c,root,'contact'),undefined);assert.equal(graphSituation(c,records).pressure,'heightened');
 const active=acceptContract(reveal(c,records.id),records.id);
 assert.equal(graphEncounterPressure('mission',active,records.seed,false),'heightened');
 assert.equal(graphEncounterPressure('quick',active,records.seed,false),undefined);
 assert.equal(graphEncounterPressure('mission',active,records.seed,true),undefined);
 const failed=settle(c,records,'failure',[]);assert.equal(node(failed,root,'verification'),undefined);
});
test('corroboration, time and preparation never reroll an escalated envelope',()=>{
 let {c,root}=fixture();c=settle(c,root,'success',evidence);
 c=settle(c,node(c,root,'records'));const before=node(c,root,'verification');
 c=settle(c,node(c,root,'contact'));const after=node(c,root,'verification');
 assert.deepEqual(after.dispatchCase,before.dispatchCase);assert.equal(after.seed,before.seed);
 assert.equal(after.graph.sources.length,2);assert.equal(after.intel,'floor-plan');
 assert.equal(graphSituation({...c,day:after.deadline},after).pressure,undefined,'deadline changes advice only');
 const open=reveal(c,after.id);const deferred=deferResponse(open,after.id);
 const recalled=recallResponse(deferred,after.id);assert.deepEqual(node(recalled,root,'verification').dispatchCase,after.dispatchCase);
});
test('tampered lineage and pressure fields fail closed; legacy branches remain unchanged',()=>{
 const {c,records}=chain();
 for(const patch of [{depth:3},{parentBand:1},{unresolved:true},{extra:1}]){
  const changed={...c,contracts:c.contracts.map(k=>k.id===records.id?{...k,dispatchCase:{...k.dispatchCase,pressure:{...k.dispatchCase.pressure,...patch}}}:k)};
  assert.equal(readCampaign(JSON.stringify(changed)),null);
 }
 assert.equal(validCareerPressure({version:2,depth:1,parentBand:0,unresolved:false}),false);
 const legacy=fixture(true);assert.equal(legacy.c.dispatchAuthorizations,undefined);
 const next=settle(legacy.c,legacy.root,'success',evidence,false);
 assert.equal(next.dispatchAuthorizations,undefined);
 assert.equal(node(next,legacy.root,'records').dispatchCase.pressure,undefined);
 // Reviewed settlement intentionally migrates a legacy patrol career into funded authorization.
 const migrated=settle(legacy.c,legacy.root,'success',evidence,true);
 assert.ok(migrated.dispatchAuthorizations);
 assert.equal(node(migrated,legacy.root,'records').dispatchCase.pressure.version,2);
});
test('actual generated investigation sites use the saved envelope and preserve mission semantics',()=>{
 const {records,verify,conclusion}=chain();
 for(const k of [records,verify,conclusion]){
  const dc=k.dispatchCase,p=dc.pressure,ctx={mission:k.kind,risk:k.risk,careerBand:dc.careerBand,pressure:p,livingNpc:true,enableCivilians:true,enableIncidentIntent:true,strictIncident:true,incidentId:dc.incidentId,archetype:dc.archetype,forceContext:'civilian'};
  const site=generateSite(k.seed,k.scale,undefined,ctx,{archetype:dc.archetype});
  assert.deepEqual(site.encounter.pressure,p);assert.equal(site.encounter.incidentIntentId,dc.incidentId);
  assert.ok(admissibleHostileCount({...ctx,premise:site.encounter.premise},site.enemies.length));
  assert.equal(auditMissionScenario(site).filter(i=>i.severity==='error').length,0);
  const other=generateSite(k.seed,k.scale,undefined,{...ctx,campaignPressure:'heightened'},{archetype:dc.archetype});
  assert.deepEqual(other.encounter,site.encounter,'mutable urgency cannot reroll a stored follow-up');
  assert.deepEqual(pressureCaseShape(k.seed,dc.careerBand,p),{scale:k.scale,risk:k.risk,reward:k.reward});
  assert.deepEqual(campaignEnvironment(k.seed,'civilian',dc.careerBand,dc.environmentPolicy,p),campaignEnvironment(k.seed,'civilian',dc.careerBand,dc.environmentPolicy,p));
  console.log('D_SITE',JSON.stringify({depth:p.depth,band:dc.careerBand,scale:k.scale,risk:k.risk,target:site.encounter.hostileBudget,placed:site.enemies.length,civilians:site.encounter.neutrals?.length,range:pressurePopulation(dc.careerBand)}));
 }
});
