import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,acceptContract,resolveOperation,readCampaign,campaignIntelBalance} from '../src/campaign-state.ts';
import {assignAuthoredCampaignContract} from '../src/campaign-assignment-policy.ts';
import {investigationScope,retainInvestigationEvidence,scopedHistoricalIntel,historicalIntelNotes,validEvidenceDate} from '../src/campaign-intelligence.ts';
import {newSession} from '../src/breach-game.ts';
import {assignmentGeneration} from '../src/campaign-assignment-policy.ts';
import {compileMissionFacts} from '../src/briefing/mission-facts.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {attachCampaignDossierContext} from '../src/briefing/campaign-context.ts';

const record={id:'h-document',kind:'communications',model:'phone',evidence:{group:'regular-force',topic:'equipment',equipment:['Recorded issue']}};
function fixture(force='western'){
 const c=newOperationsCampaign(813,force);
 const root=assignAuthoredCampaignContract({id:'h-root-'+force,seed:1,kind:'intel',region:c.contracts[0].region,title:'Order',description:'',risk:1,scale:'standard',intel:'floor-plan',reward:470,deadline:5,status:'available'},'operations','opening',[],1,true,'ops-records');
 return {...c,contracts:[root,...c.contracts.slice(1)]};
}
function report(c,root,extra={}){
 return {id:'h-'+root.id,contractId:root.id,day:c.day,outcome:'failure',objective:false,grade:'F',operationScore:45,elapsed:100,participatingIds:[...c.squadIds],casualties:[],events:[],extractedIds:[...c.squadIds],disposition:'withdrawn',...extra};
}
test('H1: scope follows explicit lineage, never shared region; cycles terminate',()=>{
 const root={id:'root',status:'completed',region:'north'};
 const child={id:'child',continuity:{rootId:'root'},region:'north'};
 const unrelated={id:'other',region:'north'};
 const c={contracts:[root,child,unrelated]};
 assert.equal(investigationScope(c,child),'root');
 assert.equal(investigationScope(c,unrelated),'other');
 const a={id:'a',followUpOf:'b'},b={id:'b',followUpOf:'a'};
 assert.equal(investigationScope({contracts:[a,b]},a),'a');
});
test('H1/H2: receipt payload is copied, deduplicated, dated, and requires returned personnel',()=>{
 const c=fixture(),root=c.contracts[0];
 const r=report(c,root,{recoveredEvidence:[record,record]});
 const retained=retainInvestigationEvidence(c,root,r,true);
 assert.equal(retained.length,1);assert.equal(retained[0].recordedDay,c.day);
 assert.notEqual(retained[0].receipt,record);
 assert.notEqual(retained[0].receipt.evidence.equipment,record.evidence.equipment);
 assert.deepEqual(retainInvestigationEvidence({...c,investigationEvidence:retained},root,r,true),retained);
 assert.deepEqual(retainInvestigationEvidence(c,root,{...r,extractedIds:[]},true),[]);
 assert.deepEqual(retainInvestigationEvidence(c,root,{...r,recoveredEvidence:undefined,intelRecovered:5},true),[]);
 assert.equal(validEvidenceDate({...retained[0],recordedDay:c.day+1},c.day),false);
});
test('H1: historical knowledge is category-specific and a matching retained report is required where available',()=>{
 const c=fixture(),root=c.contracts[0];
 const r=report(c,root,{recoveredEvidence:[record]});
 const stored=retainInvestigationEvidence(c,root,r,true);
 const child={...root,id:'child',status:'available',followUpOf:root.id};
 const unrelated={...root,id:'unrelated',status:'available'};
 const campaign={...c,day:c.day+1,contracts:[{...root,status:'failed'},child,unrelated],history:[r],investigationEvidence:stored};
 const facts=scopedHistoricalIntel(campaign,child);
 assert.equal(facts.length,1);assert.equal(facts[0].subject,'regular-force');
 assert.equal(facts[0].category,'equipment');assert.equal(facts[0].confidence,'credible');assert.equal(facts[0].freshness,'historical');
 assert.match(historicalIntelNotes(facts)[0],/current presence unconfirmed/);
 assert.deepEqual(scopedHistoricalIntel(campaign,unrelated),[]);
 assert.deepEqual(scopedHistoricalIntel({...campaign,history:[{...r,recoveredEvidence:[]}]},child),[]);
 assert.deepEqual(scopedHistoricalIntel({...campaign,history:[{...r,recoveredEvidence:[{...record,evidence:{...record.evidence,equipment:['Different']}}]}]},child),[]);
 assert.deepEqual(scopedHistoricalIntel({...campaign,investigationEvidence:[{...stored[0],recordedDay:c.day+2}]},child),[]);
});
test('H2: both forces retain verified evidence on failed operations, without changing legacy balance or exact-once settlement',()=>{
 for(const force of ['western','eastern']){
  const c=fixture(force),root=c.contracts[0],active=acceptContract(c,root.id);
  assert.equal(active.activeContractId,root.id);
  const r=report(c,root,{recoveredEvidence:[record],intelRecovered:1});
  const next=resolveOperation(active,r);
  assert.equal(next.activeContractId,null);
  assert.equal(next.investigationEvidence.length,1);
  assert.equal(campaignIntelBalance(next),Math.min(9,campaignIntelBalance(c)+1));
  assert.equal(resolveOperation(next,r),next);
  const loaded=readCampaign(JSON.stringify(next));assert.ok(loaded);
  const child=loaded.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
  assert.equal(scopedHistoricalIntel(loaded,child).length,1);
  const future=structuredClone(loaded);future.investigationEvidence[0].recordedDay=future.day+1;
  assert.equal(readCampaign(JSON.stringify(future)),null);
  const absent=resolveOperation(active,report(c,root,{recoveredEvidence:[record],extractedIds:[]}));
  assert.equal(absent.investigationEvidence?.length??0,0);
 }
});
test('H3: same linked historical note appears in tactical dossier without altering live claims',()=>{
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record]}));
 const child=next.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
 const s=newSession(0,child.seed,'true-blind',child.scale,child.kind,undefined,{risk:child.risk,forceContext:'military',operationsOpposition:'eastern',enableIncidentIntent:true,strictIncident:true,electricalInfrastructure:true,...assignmentGeneration(child)},4);
 const dossier=createOperationDossier(compileMissionFacts(s,{contractRisk:child.risk}),{style:'operations',quality:'low'});
 const contextual=attachCampaignDossierContext(dossier,acceptContract(next,child.id));
 const notes=historicalIntelNotes(scopedHistoricalIntel(next,child));
 assert.ok(notes.length);
 assert.deepEqual(contextual.campaign.priorRecordNotes.slice(1),notes);
 assert.deepEqual(contextual.claims,dossier.claims);
 assert.deepEqual(contextual.rendered,dossier.rendered);
});
