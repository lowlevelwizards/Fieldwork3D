import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,standDownCampaignDay} from '../src/campaign-state.ts';
import {dispatchNarrative,retainDispatchNarrative,validDispatchNarrative,narrativeTruthIssues,publicNarrativeFacts} from '../src/briefing/dispatch-narrative.ts';
import {auditDispatchNarratives} from '../src/briefing/dispatch-narrative-audit.ts';
import {dispatchIncidentDefinition} from '../src/dispatch-case-contract.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {operationBrief} from '../src/breach-operations.ts';

test('C: 10000 contract-only samples, compatibility and baseline distributions',()=>{
 const audit=auditDispatchNarratives(10000);
 assert.equal(audit.samples,10000);
 assert.deepEqual(audit.issues,[]);
 assert.equal(audit.bands.reduce((n,b)=>n+b.samples,0),10000);
 assert.deepEqual(audit.bands[0].timing,{planned:2000});
 assert.equal(audit.bands[0].environment['Daylight · Power available']+
  audit.bands[0].environment['Evening · Power available'],2000);
 console.log('Narrative policy baseline',JSON.stringify(audit));
});

test('C: graph opening, legacy offer migration, immutable acceptance and report snapshot',()=>{
 const c=newDispatchPatrolCareer(932);
 for(const k of c.contracts){assert.ok(validDispatchNarrative(k.narrative,k));assert.equal(retainDispatchNarrative(k),k);}
 const restored=readCampaign(JSON.stringify(c));assert.ok(restored);
 assert.deepEqual(restored.contracts,c.contracts);
 const old={...c,contracts:c.contracts.map(({narrative,...k})=>k)};
 const migrated=readCampaign(JSON.stringify(old));assert.ok(migrated);
 assert.deepEqual(migrated.contracts,c.contracts);
 const k=c.contracts[0],identity=k.narrative;
 const forged={...c,contracts:c.contracts.map(x=>x===k?{...k,narrative:{...identity,seed:k.seed+1}}:x)};
 assert.equal(readCampaign(JSON.stringify(forged)),null);
 const accepted=acceptContract(c,k.id);
 assert.deepEqual(accepted.contracts.find(x=>x.id===k.id).narrative,identity);
 const r={id:'c-narrative-result',contractId:k.id,day:accepted.day,outcome:'success',grade:'A',elapsed:60,participatingIds:[],casualties:[],objective:true,events:[]};
 const settled=resolveOperation(accepted,r);
 assert.equal(settled.history.at(-1).narrativeSnapshot.title,identity.title);
 const restoredSettled=readCampaign(JSON.stringify(settled));assert.ok(restoredSettled);
 assert.deepEqual(restoredSettled.contracts,settled.contracts);
 assert.deepEqual(restoredSettled.history.map(r=>r.narrativeSnapshot),settled.history.map(r=>r.narrativeSnapshot));
 const later=standDownCampaignDay(settled);
 assert.ok(later.contracts.filter(x=>x.status==='available').every(x=>validDispatchNarrative(x.narrative,x)));
});

test('C: resolved compatible briefing shares original wording, mismatch remains detectable',()=>{
 const c=newDispatchPatrolCareer(933),k=c.contracts[0],n=dispatchNarrative(k);
 const def=dispatchIncidentDefinition(n.incidentId);
 const facts={schema:1,seed:k.seed,missionKind:k.kind,building:n.building,subtype:null,
  siteName:'Test site',scale:k.scale,propertyCondition:null,premise:def.premises?.[0]??'routine',
  encounterProfile:'quiet-approach',risk:k.risk,riskFromContract:true,intelMode:'true-blind',
  roomCount:4,hostileCount:1,armedProfileCount:{ordinary:1,security:0,prepared:0},
  activeCivilianCount:0,rescueTargetPresent:k.kind==='rescue',captureTargetPresent:k.kind==='capture',
  objective:operationBrief(k.kind),entryId:'FRONT',encounterIncidentId:n.incidentId};
 assert.deepEqual(narrativeTruthIssues(k,facts),[]);
 const d=createOperationDossier(facts,{quality:'low',dispatchNarrative:n,forceIncidentId:n.incidentId});
 assert.equal(d.identity.title,n.title);assert.equal(d.incident.lead,n.lead);
 assert.equal(d.incident.context,n.context);
 assert.ok(d.claims.every(x=>x.disclosure==='general'));
 assert.ok(narrativeTruthIssues(k,{...facts,seed:k.seed+1}).includes('mission-identity'));
 const p=publicNarrativeFacts(k);
 assert.equal(p.report.confidence,'unverified');assert.equal(p.assignment.confidence,'confirmed');
 assert.equal('hostileCount' in p,false);
 assert.equal('roomCount' in p,false);
 assert.equal('actors' in p,false);
 const retry=retainDispatchNarrative({...k,id:k.id+'-retry',seed:k.seed+1,narrative:undefined});
 assert.notEqual(retry.narrative.contractId,n.contractId);
});
