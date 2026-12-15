import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,readCampaign,createContracts,acceptContract,resolveOperation,standDownCampaignDay} from '../src/campaign-state.ts';
import {ASSIGNMENT_SETTINGS,assignAuthoredCampaignContract,assignmentGeneration,contractEnvironment,validCampaignAssignment} from '../src/campaign-assignment-policy.ts';
import {selectCampaignAssignment} from '../src/campaign-assignment-selection.ts';
import {OPERATIONS_ASSIGNMENTS} from '../src/briefing/operations-assignment-catalog.ts';
import {DISPATCH_D8_INCIDENT_IDS,dispatchIncidentDefinition} from '../src/dispatch-case-contract.ts';
import {assignDispatchCase} from '../src/dispatch-case-selection.ts';
import {chooseGenerationIncidentIntent,resolveGenerationIncidentIntent} from '../src/briefing/incident-intent.ts';
import {operationBrief,OPERATION_KINDS} from '../src/breach-operations.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {newSession} from '../src/breach-game.ts';
import {compileMissionFacts} from '../src/briefing/mission-facts.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {prepareMissionEnvironment} from '../src/equipment-operation-environment.ts';
const base=(kind,seed=123)=>({id:'ct-test-'+seed,seed,kind,scale:'standard',region:'test',title:'generic',description:'generic',risk:3,intel:'unknown',reward:930,deadline:2,status:'available'});
test('C1: thirteen explicit assignments cover all supported real objectives, not Quick Play fallback',()=>{
 assert.equal(OPERATIONS_ASSIGNMENTS.length,13);
 for(const kind of OPERATION_KINDS)assert.ok(OPERATIONS_ASSIGNMENTS.some(d=>d.missions.includes(kind)));
 for(const d of OPERATIONS_ASSIGNMENTS)for(const building of d.buildings)for(const premise of d.premises){
  const kind=d.missions[0];
  assert.equal(chooseGenerationIncidentIntent(123,building,kind,d.id),d.id);
  assert.equal(resolveGenerationIncidentIntent(123,building,kind,premise,d.id),d.id);
  assert.ok(!chooseGenerationIncidentIntent(123,building,kind)?.startsWith('ops-'));
  assert.ok(!resolveGenerationIncidentIntent(123,building,kind,premise)?.startsWith('ops-'));
 }
});
test('C2: shared selector preserves Dispatch selection and immutable existing contracts',()=>{
 const defs=DISPATCH_D8_INCIDENT_IDS.map(dispatchIncidentDefinition);
 for(const kind of OPERATION_KINDS)for(let seed=1;seed<100;seed++){
  const offer=base(kind,seed),recent=['warrant-service','missing-person'];
  // Frozen pre-refactor algorithm, independent of the shared implementation.
  const hash=value=>{let x=value>>>0;x=Math.imul(x^(x>>>16),0x7feb352d)>>>0;x=Math.imul(x^(x>>>15),0x846ca68b)>>>0;return (x^(x>>>16))>>>0;};
  const sh=s=>[...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,2166136261);
  const scored=defs.filter(d=>d.missions.includes(kind)&&d.buildings?.length).map(def=>({def,weight:Math.max(1,Math.round(def.weight*100/(1+recent.slice(-7).filter(id=>id===def.id).length*3)))}));
  let roll=hash(seed^sh(offer.id)^0x8d219e61)%scored.reduce((n,x)=>n+x.weight,0);
  const definition=scored.find(x=>(roll-=x.weight)<0).def;
  const archetype=definition.buildings[hash(seed^sh(definition.id)^0x61a3cc91)%definition.buildings.length];
  const selected=selectCampaignAssignment(offer,defs,recent);
  assert.deepEqual(selected,{definition,archetype});
  const actual=assignDispatchCase(offer,recent);
  assert.equal(actual.dispatchCase.incidentId,selected.definition.id);
  assert.equal(actual.dispatchCase.archetype,selected.archetype);
  assert.equal(assignDispatchCase(actual,[]),actual);
 }
});
test('C3: shared environment and assignment profiles keep a safe routine option, expand gradually and reject malformed snapshots',()=>{
 for(const force of ['western','eastern']){
  let c=newOperationsCampaign(31,force);
  assert.ok(c.contracts.every(k=>validCampaignAssignment(k.assignment,k.kind)));
  assert.ok(c.contracts.some(k=>k.risk===1&&k.assignment.environment.mode!=='night'&&k.assignment.environment.power==='supplied'));
  for(const band of Object.keys(ASSIGNMENT_SETTINGS)){
   for(let seed=1;seed<50;seed++){
    const offer=assignAuthoredCampaignContract(base('clear',seed),'operations',band,[],1);
    assert.equal(assignAuthoredCampaignContract(offer,'operations','veteran',[],2),offer);
    assert.equal(offer.assignment.hostileLimit,ASSIGNMENT_SETTINGS[band].hostileLimit);
    assert.ok(offer.risk<=ASSIGNMENT_SETTINGS[band].maxRisk);
    assert.equal(contractEnvironment(offer,'military'),offer.assignment.environment);
    assert.equal(assignmentGeneration(offer).archetype,offer.assignment.archetype);
    assert.equal(validCampaignAssignment({...offer.assignment,hostileLimit:999},offer.kind),false);
   }
  }
  const prior=c.contracts[0];c=acceptContract(c,prior.id);
  assert.ok(c.activeContractId);
  const report={id:'C-first-'+force,contractId:prior.id,day:c.day,outcome:'success',grade:'B',elapsed:80,participatingIds:c.squadIds,casualties:[],objective:true,events:[],extractedIds:c.squadIds};
  const next=resolveOperation(c,report);
  assert.ok(readCampaign(JSON.stringify(next)));
  assert.deepEqual(next.contracts.find(k=>k.id===prior.id).assignment,prior.assignment);
  assert.equal(resolveOperation(next,report),next);
  const rest=standDownCampaignDay(next);assert.equal(rest.funds,next.funds);
  const tampered=structuredClone(next);tampered.contracts[0].assignment.incidentId='forged';assert.equal(readCampaign(JSON.stringify(tampered)),null);
 }
});
test('C4–C5: actual generated sessions preserve authored assignment, safe population and real objective briefing',()=>{
 // Representative physical generation for each authored incident. No bypass
 // of architecture, placement, reachability, objective or briefing validation.
 for(const [i,d] of OPERATIONS_ASSIGNMENTS.entries()){
  const seed=31000+i*7,kind=d.missions[0],archetype=d.buildings[0];
  const context={risk:1,forceContext:'military',operationsOpposition:i%2?'western':'eastern',enableIncidentIntent:true,incidentId:d.id,archetype,strictIncident:true,hostileLimit:4,electricalInfrastructure:true};
  const s=newSession(0,seed,'true-blind','standard',kind,undefined,context,4);
  assert.equal(s.site.archetype,archetype,d.id);
  assert.equal(s.site.encounter.incidentIntentId,d.id);
  assert.ok(s.site.encounter.actors.length<=4,d.id);
  prepareMissionEnvironment(s,campaignEnvironment(seed,'military',undefined,undefined,undefined,ASSIGNMENT_SETTINGS.opening.environment));
  const truth=compileMissionFacts(s,{contractRisk:1});
  const dossier=createOperationDossier(truth,{style:'operations',quality:'low'});
  assert.equal(dossier.identity.incidentId,d.id);
  assert.equal(dossier.contract.objective,operationBrief(kind).objective);
  assert.equal(dossier.contract.extraction,operationBrief(kind).extraction);
  assert.ok(dossier.claims.every(c=>c.disclosure==='general'));
 }
});
