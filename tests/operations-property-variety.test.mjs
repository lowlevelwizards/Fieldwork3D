import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptContract,createContracts,newOperationsCampaign,readCampaign} from '../src/campaign-state.ts';
import {assignmentGeneration,validCampaignAssignment} from '../src/campaign-assignment-policy.ts';
import {campaignDeploymentSettings} from '../src/campaign-rules.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {captureReplayArchive,restoreReplayArchive} from '../src/breach-replay-archive.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {describeProperty} from '../src/worldgen/property-topology.ts';
import {propertyPlans,rotationPlan} from '../src/worldgen/property-plan.ts';

test('new offers rotate within a property type without rerolling accepted or existing assignments',()=>{
 for(const archetype of ['house','motel']){
  const history=[],choices=propertyPlans(archetype);
  for(let i=0;i<choices.length*3;i++)history.push(rotationPlan(archetype,31+i,history));
  for(let i=0;i<history.length;i+=choices.length)
   assert.deepEqual([...history.slice(i,i+choices.length)].sort(),[...choices].sort());
 }
 const last=new Map(),seen=new Set();
 for(const force of ['western','eastern']){
  last.clear();
  let campaign=newOperationsCampaign(7,force);
  let contracts=campaign.contracts;
  for(let day=1;day<=20;day++){
   if(day>1){
    contracts=contracts.map(j=>j.status==='available'?{...j,status:'completed'}:j);
    contracts=createContracts(7,day,contracts,campaign.regionalPressure,false,{...campaign,day,operationsSuccessfulCount:day});
   }
   for(const j of contracts.filter(j=>j.status==='available')){
    const {archetype,propertyPlanV1}=j.assignment;
    if(!propertyPlanV1)continue;
    assert.ok(validCampaignAssignment(j.assignment,j.kind));
    assert.notEqual(propertyPlanV1,last.get(archetype));
    last.set(archetype,propertyPlanV1);seen.add(propertyPlanV1);
   }
  }
 }
 assert.equal(seen.size,6);
 const fresh=newOperationsCampaign(7,'western');
 const motel=fresh.contracts.find(j=>j.assignment.propertyPlanV1);
 const state=acceptContract(fresh,motel.id),job=state.contracts.find(j=>j.id===motel.id);
 assert.equal(createContracts(7,1,state.contracts,state.regionalPressure,false,state).find(j=>j.id===job.id),job);
 const old=structuredClone(state), prior=old.contracts.find(j=>j.id===motel.id);
 delete prior.assignment.propertyPlanV1;
 const reloaded=readCampaign(JSON.stringify(old));
 assert.ok(reloaded);
 assert.equal(assignmentGeneration(reloaded.contracts.find(j=>j.id===motel.id)).propertyPlanV1,undefined);
 assert.equal(validCampaignAssignment({...job.assignment,propertyPlanV1:'angled-wing'},job.kind),false);
});

function deployment(campaign,id){
 const accepted=acceptContract(campaign,id);
 assert.equal(accepted.activeContractId,id);
 const loaded=readCampaign(JSON.stringify(accepted));
 assert.ok(loaded);
 const job=loaded.contracts.find(j=>j.id===id);
 const {intel,scale}=campaignDeploymentSettings(loaded,job);
 const controller=new BreachMissionController({
  preferences:()=>({mode:'mission',legacyStudy:false,civilianPreview:true,requestedCondition:null,
   selectedIntelMode:intel,requestedSiteScale:scale,selectedLightingMode:'day',deploymentSize:loaded.squadIds.length}),
  randomSeed:()=>{throw Error('Expected a saved seed');},
  refreshQuickRoster:()=>{},applyRoster:()=>{},applyCampaign:s=>applyCampaignRosterToSession(s,loaded),buildDossier:()=>undefined,
 });
 const session=controller.create({variant:0,seed:job.seed,missionOverride:job.kind,risk:job.risk,
  forceContext:'military',operationsOpposition:'eastern',ambientPersonality:1,...assignmentGeneration(job)});
 assert.equal(session.site.seed,job.seed);
 assert.equal(session.site.scale,job.scale);
 assert.equal(session.missionType,job.kind);
 return {controller,session,job};
}

test('accepted Standard house has a physical angled footprint; motel wings survive restart and replay',()=>{
 const angled=deployment(newOperationsCampaign(3,'western'),'ct-1-0-9f505634');
 assert.equal(angled.job.assignment.propertyPlanV1,'angled-wing');
 assert.ok(angled.session.site.rooms.some(r=>r.polygon?.length===5));
 assert.ok(angled.session.site.walls.some(w=>w.a.x!==w.b.x&&w.a.y!==w.b.y));

 const {controller,session:s,job}=deployment(newOperationsCampaign(12,'western'),'ct-1-1-aeef6324');
 assert.equal(job.assignment.propertyPlanV1,'two-wing-court');
 assert.match(s.site.planFamily,/^two-wing motel/);
 assert.equal(s.site.units.filter(u=>u.kind==='motel').length,4);
 assert.ok(s.site.doors.some(d=>d.id.startsWith('COURT-')));
 assert.deepEqual(auditSite(s.site).errors,[]);
 assert.deepEqual(controller.restartRequest(controller.restartSnapshot(s)).prebuiltSite.rooms,s.site.rooms);

 const recorder=controller.recordInitial(s);
 s.seconds=.05;recorder.capture(s);
 const archive=captureReplayArchive(recorder,'c1-map-test',1234);
 const replay=restoreReplayArchive(JSON.parse(JSON.stringify(archive)));
 assert.deepEqual(replay.manifest.site.rooms,JSON.parse(JSON.stringify(s.site.rooms)));
 assert.deepEqual(replay.manifest.site.doors,JSON.parse(JSON.stringify(s.site.doors)));
});

test('new Standard sheds and Expanded garages share the existing physical outbuilding path',()=>{
 const compact=deployment(newOperationsCampaign(1,'western'),'ct-1-0-a4f7896c');
 const fresh=newOperationsCampaign(34,'western');
 const career={...fresh,day:42,operationsSuccessfulCount:32,command:{...fresh.command,tier:5}};
 const campaign={...career,contracts:createContracts(34,42,[],career.regionalPressure,false,career)};
 const expanded=deployment(campaign,'ct-42-1-d88fa76');
 for(const [{session,job},purpose] of [[compact,'storage'],[expanded,'garage-storage']]){
  assert.equal(job.assignment.propertyPlanV1,'side-outbuilding');
  const property=describeProperty(session.site);
  const annex=property.structures.find(x=>x.id!=='PRIMARY');
  assert.equal(annex?.kind,purpose);
  assert.ok(annex.exteriorEntrances.includes('AD8-ANNEX-ENTRY'));
  assert.ok(property.accessStrips>0);
  assert.equal(property.connected,false);
  assert.deepEqual(auditSite(session.site).errors,[]);
 }
});
