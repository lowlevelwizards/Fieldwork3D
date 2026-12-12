import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,standDownCampaignDay} from '../src/campaign-state.ts';
import {dispatchNarrative,retainDispatchNarrative,validDispatchNarrative,narrativeTruthIssues,publicNarrativeFacts} from '../src/briefing/dispatch-narrative.ts';
import {auditDispatchNarratives} from '../src/briefing/dispatch-narrative-audit.ts';
import {DISPATCH_D8_INCIDENT_IDS,dispatchIncidentDefinition} from '../src/dispatch-case-contract.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {operationBrief} from '../src/breach-operations.ts';
import {generateSite} from '../src/breach-site.ts';
import {newSession} from '../src/breach-game.ts';
import {compileMissionFacts} from '../src/briefing/mission-facts.ts';
import {captureMissionStart} from '../src/breach-mission-restart.ts';
import {captureReplayManifest} from '../src/breach-replay-manifest.ts';
import {validateOperationDossier} from '../src/briefing/briefing-validation.ts';
import {graphCaseCause} from '../src/dispatch-campaign-graph.ts';
import {activateSite} from '../src/breach-core.ts';

test('C: 10000 contract-only samples, compatibility and baseline distributions',()=>{
 const audit=auditDispatchNarratives(10000);
 assert.equal(audit.samples,10000);
 assert.deepEqual(audit.issues,[]);
 assert.equal(audit.bands.reduce((n,b)=>n+b.samples,0),10000);
 assert.ok(audit.bands[0].timing.planned>0&&audit.bands[0].timing.urgent>0);
 assert.equal(audit.bands[0].timing.immediate??0,0);
 assert.equal(audit.bands[0].environment['Daylight · Power available']+
  audit.bands[0].environment['Evening · Power available']+audit.bands[0].environment['Night · Power available'],2000);
 console.log('Narrative policy baseline',JSON.stringify(audit));
});

test('C: graph opening, legacy offer migration, immutable acceptance and report snapshot',()=>{
 const c=newDispatchPatrolCareer(932);
 for(const k of c.contracts){assert.ok(validDispatchNarrative(k.narrative,k));assert.equal(retainDispatchNarrative(k),k);}
 const restored=readCampaign(JSON.stringify(c));assert.ok(restored);
 assert.deepEqual(restored.contracts,c.contracts);
 const old={...c,contracts:c.contracts.map(({narrative,...k})=>k)};
 const migrated=readCampaign(JSON.stringify(old));assert.ok(migrated);
 assert.ok(migrated.contracts.every(k=>validDispatchNarrative(k.narrative,k)));
 assert.deepEqual(readCampaign(JSON.stringify(migrated)).contracts,migrated.contracts);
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

test('C: all compatible catalog building pairs reconcile physically and preserve public dossier in restart/replay',()=>{
 const base=newDispatchPatrolCareer(6100).contracts[0];
 let samples=0;
 try{
  for(const id of DISPATCH_D8_INCIDENT_IDS){
   const def=dispatchIncidentDefinition(id);
   for(const building of def.buildings){
    const kind=def.missions[0],seed=6101+samples++;
    const k=retainDispatchNarrative({...base,id:'c-world-'+seed,seed,kind,
     scale:'small',risk:2,graph:undefined,followUpOf:undefined,narrative:undefined,
     dispatchCase:{version:1,incidentId:id,archetype:building}});
    const site=generateSite(seed,'small',undefined,{mission:kind,risk:2,
     enableIncidentIntent:true,strictIncident:true,incidentId:id,forceContext:'civilian',enableCivilians:true,
     archetype:building},{archetype:building});
    const session=newSession(0,seed,'true-blind','small',kind,site);
    const truth=compileMissionFacts(session,{contractRisk:2});
    assert.deepEqual(narrativeTruthIssues(k,truth),[],id+'/'+building);
    for(const intelMode of ['true-blind','exterior-known','floor-plan','full-view']){
     for(const quality of ['low','medium','high']){
      const facts={...truth,intelMode};
      const dossier=createOperationDossier(facts,{quality,dispatchNarrative:k.narrative,forceIncidentId:id});
      assert.equal(dossier.identity.title,k.narrative.title,id+'/'+building);
      assert.deepEqual(validateOperationDossier(facts,dossier),[]);
      if(quality==='low')assert.ok(!dossier.claims.some(c=>c.id.startsWith('threat-group-')));
      if(intelMode==='true-blind')assert.ok(dossier.claims.every(c=>c.disclosure==='general'));
     }
    }
    if(samples===1){
     session.operationDossier=createOperationDossier(truth,{quality:'low',dispatchNarrative:k.narrative});
     const restart=captureMissionStart(session,'small'),replay=captureReplayManifest(session);
     assert.deepEqual(restart.dossier,session.operationDossier);
     assert.deepEqual(replay.dossier,session.operationDossier);
     assert.notEqual(restart.dossier,session.operationDossier);
     assert.notEqual(replay.dossier,session.operationDossier);
    }
   }
  }
 }finally{activateSite(null);}
 assert.equal(samples,DISPATCH_D8_INCIDENT_IDS.reduce((n,id)=>n+dispatchIncidentDefinition(id).buildings.length,0));
});

test('C: missing graph evidence remains explicitly unavailable, not invented',()=>{
 const c=newDispatchPatrolCareer(932),k=c.contracts[0],active=acceptContract(c,k.id);
 const next=resolveOperation(active,{id:'c-evidence',contractId:k.id,day:c.day,outcome:'success',grade:'A',
 elapsed:60,participatingIds:[],casualties:[],objective:true,events:[],
 recoveredEvidence:[{id:'c-records',kind:'documents'},{id:'c-contact',kind:'communications'}]});
 const linked=next.contracts.find(x=>x.graph?.sources.some(s=>s.receiptId));
 assert.ok(linked);
 assert.ok(graphCaseCause(linked,next));
 assert.match(graphCaseCause(linked,{...next,history:[]}),/unavailable/);
 assert.match(graphCaseCause(linked,{...next,history:next.history.map(r=>({...r,recoveredEvidence:[]}))}),/unavailable/);
});
