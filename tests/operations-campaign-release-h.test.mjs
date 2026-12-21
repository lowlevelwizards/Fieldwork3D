import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,acceptContract,resolveOperation,readCampaign,campaignIntelBalance} from '../src/campaign-state.ts';
import {assignAuthoredCampaignContract} from '../src/campaign-assignment-policy.ts';
import {investigationScope,retainInvestigationEvidence,scopedHistoricalIntel,historicalIntelNotes,validEvidenceDate,validOperationsIntelArchive,restoreOperationsIntel,compactOperationsIntel,OPERATIONS_INTEL_ARCHIVE_LIMIT,historicalIntelReports,analyzeHistoricalIntel,assignmentHistoricalReports,validAcceptedIntel} from '../src/campaign-intelligence.ts';
import {newSession} from '../src/breach-game.ts';
import {assignmentGeneration} from '../src/campaign-assignment-policy.ts';
import {compileMissionFacts} from '../src/briefing/mission-facts.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {attachCampaignDossierContext} from '../src/briefing/campaign-context.ts';
import {createBriefingCardModel} from '../src/briefing/briefing-view-model.ts';
import {intelligenceClaims} from '../src/briefing/intelligence-director.ts';
import {reconcileIntelligence} from '../src/briefing/briefing-after-action.ts';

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

test('H2: legacy save backfills only retained accountable reports; archive tampering fails import',()=>{
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record],intelRecovered:1}));
 const legacy=structuredClone(next);delete legacy.investigationEvidence;
 const restored=readCampaign(JSON.stringify(legacy));assert.ok(restored);
 assert.deepEqual(restored.investigationEvidence,next.investigationEvidence);
 assert.equal(restored.intelligence,legacy.intelligence);
 assert.equal(restored.funds,legacy.funds);
 assert.deepEqual(restored.command,legacy.command);
 assert.ok(validOperationsIntelArchive(restored));
 const forged=structuredClone(restored);forged.investigationEvidence[0].receipt.evidence.equipment=['Unrecorded issue'];
 assert.equal(readCampaign(JSON.stringify(forged)),null);
 const wrongScope=structuredClone(restored);wrongScope.investigationEvidence[0].scopeId='wrong-root';
 assert.equal(readCampaign(JSON.stringify(wrongScope)),null);
 const badHistory={...legacy,history:legacy.history.map(r=>({...r,extractedIds:[],evacuatedIds:[]}))};
 assert.equal(restoreOperationsIntel(badHistory),undefined);
 const countOnly={...legacy,history:legacy.history.map(r=>({...r,recoveredEvidence:undefined}))};
 assert.equal(restoreOperationsIntel(countOnly),undefined);
});
test('H2: bounded archive preserves active lineage before recent closed scopes',()=>{
 const active={id:'active',status:'available'};
 const old={sourceCaseId:'old',scopeId:'active',receipt:{id:'important',kind:'documents'},recordedDay:1};
 const recent=Array.from({length:OPERATIONS_INTEL_ARCHIVE_LIMIT},(_,i)=>({sourceCaseId:'closed-'+i,scopeId:'closed-'+i,receipt:{id:'receipt',kind:'documents'},recordedDay:2}));
 const compact=compactOperationsIntel({contracts:[active]},[old,...recent]);
 assert.equal(compact.length,OPERATIONS_INTEL_ARCHIVE_LIMIT);
 assert.equal(compact[0],old);
 assert.ok(!compact.includes(recent[0]));
 assert.equal(compact.at(-1),recent.at(-1));
 assert.deepEqual(compactOperationsIntel({contracts:[active]},compact),compact);
});
test('H3: typed historical report remains historical, credible and independently dated',()=>{
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record]}));
 const child=next.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
 const facts=scopedHistoricalIntel(next,child),reports=historicalIntelReports(facts);
 assert.equal(reports[0].category,'equipment');
 assert.equal(reports[0].recordedDay,c.day);
 const brief={code:'TEST',name:'Test',building:'Site',layout:'Unknown',squad:4,notes:'No report',objective:'Objective',condition:'Condition',extraction:'Extraction'};
 const dossier={identity:{title:'Test'},claims:[],classification:{intelMode:'true-blind'},incident:{lead:'Lead',context:'Context'},campaign:{region:'Area',risk:1,title:'Order',priorRecordNotes:reports.map(r=>r.text),priorRecordReports:reports}};
 const model=createBriefingCardModel('intel',brief,dossier);
 assert.equal(model.reports.case.length,1);
 assert.equal(model.reports.case[0].confidence,'credible');
 assert.equal(model.reports.case[0].freshness,'historical');
 assert.equal(model.reports.case[0].recordedDay,c.day);
 assert.equal(model.threat.confidence,'unknown');
 assert.equal(historicalIntelReports(facts,0).length,0);
});

test('H2: matching records are analyzed by subject and topic without asserting a current affiliation',()=>{
 const base={sourceCaseId:'source-a',receiptId:'a',scopeId:'root',subject:'regular-force',category:'equipment',source:'recovered-record',confidence:'credible',recordedDay:1,freshness:'historical',text:'Prior equipment reference'};
 const facts=[base,{...base,receiptId:'b'},{...base,sourceCaseId:'source-b',receiptId:'c'}, {...base,receiptId:'d',category:'personnel'}, {...base,receiptId:'e',text:'Different equipment reference'}];
 const rows=analyzeHistoricalIntel(facts);
 assert.equal(rows.length,3);
 assert.equal(rows[0].sourceOperations,2);
 assert.equal(rows[0].records,3);
 const reports=historicalIntelReports(facts);
 assert.match(reports[0].text,/3 matching records across 2 operations/);
 assert.match(reports[0].text,/current presence unconfirmed/);
 assert.equal(reports[0].confidence,'credible');
});
test('H3: accepted reports are fixed, save-validated and cleared after settlement',()=>{
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record]}));
 const child=next.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
 const before=assignmentHistoricalReports(next,child);
 const active=acceptContract(next,child.id),accepted=active.contracts.find(k=>k.id===child.id);
 assert.equal(active.activeContractId,child.id);
 assert.deepEqual(accepted.acceptedIntel.reports,before);
 assert.ok(validAcceptedIntel(active,accepted));
 const restored=readCampaign(JSON.stringify(active));assert.ok(restored);
 assert.deepEqual(restored.contracts.find(k=>k.id===child.id).acceptedIntel,accepted.acceptedIntel);
 const forged=structuredClone(active);forged.contracts.find(k=>k.id===child.id).acceptedIntel.reports[0].text='Current occupants known';
 assert.equal(readCampaign(JSON.stringify(forged)),null);
 const after=resolveOperation(active,report(active,accepted,{id:'h-second-'+child.id}));
 assert.equal(after.activeContractId,null);
 assert.equal(after.contracts.find(k=>k.id===child.id).acceptedIntel,undefined);
});
test('H3: limited civilian report does not reveal presence or absence',()=>{
 const base={hostileCount:1,activeCivilianCount:0,missionKind:'clear',intelMode:'true-blind',encounterProfile:'quiet-approach'};
 for(const quality of ['low','medium']){
  assert.deepEqual(intelligenceClaims(base,quality),intelligenceClaims({...base,activeCivilianCount:3},quality));
 }
 assert.ok(intelligenceClaims({...base,activeCivilianCount:3},'high').some(c=>c.id==='civilian-presence'));
 assert.ok(!intelligenceClaims(base,'high').some(c=>c.id==='civilian-presence'));
});
test('H3: after-action distinguishes historical records from observed contacts',()=>{
 const dossier={incident:{name:'Test'},claims:[],classification:{reportQuality:'low'},campaign:{priorRecordReports:[{text:'Day 1 record. Historical reference; current presence unconfirmed.'}]}};
 const review=reconcileIntelligence(dossier,{outcome:'failure',confirmedVisually:1,heardOnly:0,totalHostiles:9});
 assert.match(review,/PRIOR RECORDS \(NOT CURRENT CONTACTS\)/);
 assert.match(review,/Day 1 record/);
 assert.match(review,/1 hostile contact visually identified/);
 assert.ok(!review.includes('9 armed occupants'));
});

test('H4: fictional affiliation is stable across a lineage, distinct from archetype and opt-in',async()=>{
 const {selectOppositionOrganization,validOrganizationMembership,oppositionOrganization}=await import('../src/opposition-organizations.ts');
 for(const force of ['western','eastern']){
  const id=selectOppositionOrganization('regular-force','military','lineage-a',force);
  assert.ok(id);assert.equal(oppositionOrganization(id).force,force);
  assert.equal(selectOppositionOrganization('specialists','military','lineage-a',force),id);
  assert.equal(selectOppositionOrganization('security','military','lineage-a',force),id);
  assert.equal(validOrganizationMembership(id,'opportunists'),false);
  assert.equal(selectOppositionOrganization('opportunists','military','lineage-a',force),undefined);
  assert.equal(selectOppositionOrganization('regular-force','military',undefined,force),undefined);
 }
 assert.notEqual(selectOppositionOrganization('regular-force','military','lineage-a','western'),selectOppositionOrganization('regular-force','military','lineage-a','eastern'));
 assert.equal(selectOppositionOrganization('regular-force','civilian','lineage-a'),undefined);
 assert.equal(selectOppositionOrganization('regular-force','survival','lineage-a'),undefined);
});
test('H4: opt-in group identity preserves original profile and NPC traits',async()=>{
 const {attachGroupProfiles}=await import('../src/worldgen/encounter-group-identity.ts');
 const {npcIdentity}=await import('../src/breach-ai-identity.ts');
 const groups=[{id:'group-1',purpose:'organised',members:['a'],behaviorProfile:'regular-force'}];
 const actors=[{id:'a',role:'occupant'}];
 const context={forceContext:'military',operationsOpposition:'eastern'};
 const legacy=attachGroupProfiles(groups,actors,'defensive',1,context);
 const next=attachGroupProfiles(groups,actors,'defensive',1,{...context,oppositionScope:'root'});
 assert.equal(legacy[0].organizationId,undefined);
 const {organizationId,...rest}=next[0];assert.ok(organizationId);assert.deepEqual(rest,legacy[0]);
 const before=npcIdentity(1,'a','organised','occupant','defensive','regular-force');
 const {organizationId:affiliation,...person}=npcIdentity(1,'a','organised','occupant','defensive','regular-force',undefined,organizationId);
 assert.equal(affiliation,organizationId);assert.deepEqual(person,before);
});
test('H4/H9: organization evidence and disclosure remain typed, scoped and backward compatible',async()=>{
 const {attachIntelEvidence,validRecoveredIntelReceipt,evidenceDescription}=await import('../src/breach-optional-intel.ts');
 const {threatDossierClaims}=await import('../src/briefing/threat-dossier.ts');
 const group={kind:'regular-force',organizationId:'ops-east-ironwood',tiers:['trained'],weapons:[],armor:[],headgear:[],clothing:[]};
 assert.deepEqual(threatDossierClaims([group],'low'),[]);
 assert.match(threatDossierClaims([group],'medium')[0].text,/Ironwood Group/);
 assert.equal(threatDossierClaims([group],'medium')[0].confidence,'unverified');
 const item={id:'doc',kind:'documents',model:'folder'};attachIntelEvidence([item],[group]);
 assert.equal(item.evidence.organizationId,group.organizationId);
 const receipt={id:item.id,kind:item.kind,model:item.model,evidence:item.evidence};
 assert.ok(validRecoveredIntelReceipt(receipt));
 assert.match(evidenceDescription(receipt.evidence),/Ironwood Group/);
 assert.equal(validRecoveredIntelReceipt({...receipt,evidence:{...receipt.evidence,organizationId:'dispatch-ash'}}),false);
 assert.ok(validRecoveredIntelReceipt(record));
 const c=fixture(),root=c.contracts[0],r=report(c,root,{recoveredEvidence:[receipt]});
 const next=resolveOperation(acceptContract(c,root.id),r);
 assert.equal(next.investigationEvidence[0].receipt.evidence.organizationId,group.organizationId);
 const loaded=readCampaign(JSON.stringify(next));assert.ok(loaded);
 const child=loaded.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
 assert.equal(scopedHistoricalIntel(loaded,child)[0].organizationId,group.organizationId);
});

test('H5: organization palette changes compatible appearance, not physical issue or weapon configuration',async()=>{
 const {enemyKitForEncounter}=await import('../src/breach-enemy-loadouts.ts');
 const {resolvedWardrobe}=await import('../src/operator-wardrobe-data.ts');
 const {organizationPalette,ORGANIZATION_PALETTES}=await import('../src/breach-enemy-outfit-profiles.ts');
 const {OPPOSITION_ORGANIZATIONS}=await import('../src/opposition-organizations.ts');
 const spec={role:'occupant',weaponProfile:'ordinary'},group={kind:'regular-force',id:'g'};
 const options={operationsOpposition:'western'},seed=71;
 const legacy=enemyKitForEncounter(spec,seed,0,group,options);
 const a=enemyKitForEncounter(spec,seed,0,{...group,organizationId:'ops-west-meridian'},options);
 const b=enemyKitForEncounter(spec,seed,0,{...group,organizationId:'ops-west-cobalt'},options);
 assert.deepEqual(a.equipment,legacy.equipment);
 assert.deepEqual(b.equipment,legacy.equipment);
 assert.deepEqual(a.weaponConfiguration,legacy.weaponConfiguration);
 assert.deepEqual(b.weaponConfiguration,legacy.weaponConfiguration);
 assert.equal(a.armorIntegrity,b.armorIntegrity);
 assert.deepEqual(resolvedWardrobe(a.wardrobe,a.equipment),resolvedWardrobe(b.wardrobe,b.equipment));
 assert.equal(a.wardrobe.fabricCamo.top,'scorpion-w2');
 assert.equal(b.wardrobe.fabricCamo.top,'british-mtp');
 assert.deepEqual(enemyKitForEncounter(spec,seed,0,{...group,organizationId:'ops-west-cobalt'},options),b);
 assert.deepEqual(enemyKitForEncounter(spec,seed,0,{...group,organizationId:'dispatch-ash'},options),legacy);
 assert.equal(organizationPalette(undefined,'regular-force'),undefined);
 assert.equal(Object.keys(ORGANIZATION_PALETTES).length,OPPOSITION_ORGANIZATIONS.length);
});
test('H5: informal palette retains varied silhouettes and chooses only legal garment colors',async()=>{
 const {enemyKitForEncounter}=await import('../src/breach-enemy-loadouts.ts');
 const {resolvedWardrobe}=await import('../src/operator-wardrobe-data.ts');
 const {solidChoicesFor}=await import('../src/operator-garment-color-policy.ts');
 const group={kind:'armed-irregulars',id:'g',organizationId:'ops-irregular-harbor'};
 const options={operationsOpposition:'eastern'};
 const variants=new Set();
 for(let i=0;i<20;i++){
  const issue=enemyKitForEncounter({role:'occupant'},11,i,group,options);
  const look=resolvedWardrobe(issue.wardrobe,issue.equipment);
  variants.add(look.top+'/'+look.trousers);
  for(const channel of ['top','trousers']){
   const color=issue.wardrobe.fabricSolids?.[channel];
   if(color)assert.ok(solidChoicesFor(channel,look).includes(color));
  }
 }
 assert.ok(variants.size>1);
});

test('H6: quiet pause personality is bounded and deterministic without touching legacy dwell',async()=>{
 const {personalityOpeningDwell,individualRoutineDwell}=await import('../src/breach-ai-routine-dwell.ts');
 assert.equal(personalityOpeningDwell(3,.5),3);
 assert.equal(personalityOpeningDwell(3,0),2.25);
 assert.equal(personalityOpeningDwell(3,1),3.75);
 for(const patience of [-1,0,.5,1,2]){
  assert.ok(personalityOpeningDwell(.01,patience)>=.5);
  assert.ok(personalityOpeningDwell(99,patience)<=8);
 }
 const a=individualRoutineDwell(17,'a','idle',0,0,.5);
 assert.equal(a,individualRoutineDwell(17,'a','idle',0,0,.5));
 assert.ok(individualRoutineDwell(17,'a','idle',0,0,0)<individualRoutineDwell(17,'a','idle',0,0,1));
 assert.ok(a>=.7&&a<=12);
});
test('H7: standing rest preserves actual routes, roles and readiness',async()=>{
 const {varyQuietActivities}=await import('../src/worldgen/encounter-activities.ts');
 const actors=Array.from({length:64},(_,i)=>({id:'a'+i,groupId:'g',role:'occupant',activity:'idle',readiness:'relaxed',position:{x:i,y:5},heading:0}));
 actors[0]={...actors[0],routine:[{x:0,y:5},{x:10,y:5}]};
 actors[1]={...actors[1],role:'sentry'};
 actors[2]={...actors[2],readiness:'prepared'};
 actors[3]={...actors[3],activity:'inspecting'};
 const next=varyQuietActivities(actors,91);
 assert.deepEqual(next,varyQuietActivities(actors,91));
 assert.deepEqual(next.slice(0,4),actors.slice(0,4));
 assert.ok(next.some(a=>a.activity==='resting'));
 assert.ok(next.some(a=>a.activity==='idle'));
 next.forEach((a,i)=>assert.deepEqual({...a,activity:actors[i].activity},actors[i]));
 assert.equal(actors.filter(a=>a.activity==='resting').length,0);
});
test('H6/H7: quiet pose uses existing exclusive presentation gates',async()=>{
 const {armedPrecontactStyle,idleLifeAt}=await import('../src/breach-idle-life.ts');
 const base={side:'red',activity:'idle',alert:'idle',velocity:0,aim:0,health:4,appearanceSeed:0,restEligible:true};
 const quiet={...base,ambientPersonality:{composure:.7,patience:.8}};
 assert.equal(armedPrecontactStyle(quiet),'resting');
 assert.equal(armedPrecontactStyle({...quiet,ambientPersonality:{composure:.1,patience:.5}}),'uneasy');
 assert.equal(armedPrecontactStyle({...quiet,ambientPersonality:{composure:.7,patience:.5}}),'relaxed');
 assert.equal(armedPrecontactStyle({...quiet,supported:true}),'supported');
 assert.equal(armedPrecontactStyle({...quiet,activity:'watching'}),'watch');
 assert.equal(armedPrecontactStyle({...quiet,activity:'inspecting'}),'observe');
 assert.equal(armedPrecontactStyle({...quiet,activity:'resting',appearanceSeed:3,restEligible:false}),undefined);
 for(const blocked of [{side:'blue'},{alert:'combat'},{velocity:3},{aim:.2},{health:0},{surrendered:true},{reloading:true},{interacting:true}]){
  assert.equal(armedPrecontactStyle({...quiet,...blocked}),undefined);
 }
 assert.equal(armedPrecontactStyle(base),'relaxed');
 assert.deepEqual(idleLifeAt(10,1,{speed:0,precontact:'resting',interacting:true}),{breathe:0,glance:0,sway:0,weight:0,headDip:0});
});
test('H6/H7: scoped ambient refinement keeps generated positions, routines, physical issue and population stable',async()=>{
 const {personalityOpeningDwell}=await import('../src/breach-ai-routine-dwell.ts');
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record]}));
 const child=next.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
 const options={livingNpc:true,risk:child.risk,forceContext:'military',operationsOpposition:'eastern',enableIncidentIntent:true,strictIncident:true,electricalInfrastructure:true,...assignmentGeneration(child)};
 const make=opts=>newSession(0,child.seed,'true-blind',child.scale,child.kind,undefined,opts,4);
 const old=make(options),modern=make({...options,oppositionScope:root.id});
 assert.equal(old.site.encounter.ambientPersonality,undefined);
 assert.equal(modern.site.encounter.ambientPersonality,1);
 assert.equal(modern.site.encounter.hostileBudget,old.site.encounter.hostileBudget);
 assert.deepEqual(modern.site.enemies,old.site.enemies);
 assert.deepEqual(modern.site.encounter.actors.map((a,i)=>({...a,activity:old.site.encounter.actors[i].activity})),old.site.encounter.actors);
 const before=old.operators.filter(a=>a.side==='red'),after=modern.operators.filter(a=>a.side==='red');
 assert.equal(after.length,before.length);
 for(let i=0;i<after.length;i++){
  const a=after[i],b=before[i],spec=modern.site.encounter.actors[i];
  assert.equal(a.weapon,b.weapon);assert.deepEqual(a.equipment,b.equipment);
  assert.equal(a.health,b.health);assert.deepEqual(a.encounterRoutine,b.encounterRoutine);
  const {organizationId,...identity}=a.npcIdentity;
  assert.deepEqual(identity,b.npcIdentity);
  const changed=spec.role==='occupant'&&spec.routine?.length&&['relaxed','unaware'].includes(spec.readiness);
  assert.equal(a.routinePauseUntil,changed?personalityOpeningDwell(b.routinePauseUntil,a.npcIdentity.patience):b.routinePauseUntil);
 }
});

test('H8: overlapping disclosed challenge bands keep routine availability, ceilings and immutable offers',async()=>{
 const {assignmentRisk,ASSIGNMENT_SETTINGS,validCampaignAssignment}=await import('../src/campaign-assignment-policy.ts');
 const root=fixture().contracts[0];
 const means=[];
 for(const band of ['opening','established','veteran']){
  const settings=ASSIGNMENT_SETTINGS[band],counts=[0,0,0],environments=new Set(),scales=new Set();
  for(let seed=1;seed<=256;seed++){
   const raw={...root,id:'h8-'+seed,seed,risk:3,assignment:undefined};
   const risk=assignmentRisk(raw,settings);
   assert.equal(risk,assignmentRisk(raw,settings));
   counts[risk-1]++;
   const offer=assignAuthoredCampaignContract(raw,'operations',band,[],1,false,'ops-records');
   assert.equal(offer.risk,risk);
   assert.equal(offer.assignment.hostileLimit,settings.hostileLimit);
   assert.ok(validCampaignAssignment(offer.assignment,offer.kind));
   assert.equal(offer.reward,240+risk*230+(offer.scale==='large'?120:0));
   assert.equal(assignAuthoredCampaignContract(offer,'operations','veteran',[],7),offer);
   environments.add(offer.assignment.environment.mode);scales.add(offer.scale);
   assert.equal(assignmentRisk({...raw,followUpOf:'prior'},settings),settings.maxRisk);
   const routine=assignAuthoredCampaignContract(raw,'operations',band,[],1,true,'ops-records');
   assert.equal(routine.risk,1);assert.ok(['small','medium'].includes(routine.scale));
   assert.equal(routine.assignment.hostileLimit,4);
   assert.equal(routine.assignment.environment.power,'supplied');
   assert.ok(['day','evening'].includes(routine.assignment.environment.mode));
  }
  assert.ok(counts[0]>0&&counts[1]>0);
  assert.equal(counts[2]>0,band!=='opening');
  assert.ok(environments.size>1);
  assert.equal(scales.has('large'),band!=='opening');
  means.push((counts[0]+2*counts[1]+3*counts[2])/256);
 }
 assert.ok(means[0]<means[1]&&means[1]<means[2]);
});

test('H9: organization records aggregate only explicit returned references, without connecting unrelated orders',async()=>{
 const {organizationHistoricalIntel}=await import('../src/campaign-intelligence.ts');
 const c=fixture(),root=c.contracts[0];
 const identified={...record,evidence:{...record.evidence,organizationId:'ops-east-ironwood'}};
 const a=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[identified]}));
 const other=a.contracts.find(k=>k.status==='available'&&!k.followUpOf&&k.id!==root.id);assert.ok(other);
 assert.deepEqual(assignmentHistoricalReports(a,other),[]);
 const b=resolveOperation(acceptContract(a,other.id),report(a,other,{recoveredEvidence:[identified]}));
 const rows=organizationHistoricalIntel(b);
 assert.equal(rows.length,1);assert.equal(rows[0].id,'ops-east-ironwood');
 assert.equal(rows[0].records,2);assert.equal(rows[0].sourceOperations,2);assert.equal(rows[0].lineages,2);
 assert.equal(rows[0].latestDay,a.day);
 assert.match(rows[0].reports[0].text,/2 matching records across 2 operations/);
 assert.match(rows[0].reports[0].text,/current presence unconfirmed/);
 const loaded=readCampaign(JSON.stringify(b));assert.ok(loaded);
 assert.deepEqual(organizationHistoricalIntel(loaded),rows);
 const stripped={...b,investigationEvidence:b.investigationEvidence.map(row=>({...row,receipt:{...row.receipt,evidence:record.evidence}}))};
 assert.deepEqual(organizationHistoricalIntel(stripped),[]);
 const unavailable={...b,history:b.history.map(r=>({...r,extractedIds:[],evacuatedIds:[]}))};
 assert.deepEqual(organizationHistoricalIntel(unavailable),[]);
 const archived={...b,contracts:[],history:[]};
 assert.deepEqual(organizationHistoricalIntel(archived),rows);
 assert.deepEqual(organizationHistoricalIntel({...archived,investigationEvidence:b.investigationEvidence.map(row=>({...row,recordedDay:undefined}))}),[]);
});

test('H10: versioned Sandbox quiet-life setting is optional, saved and isolated from other modes',async()=>{
 const {defaultCampaignDraft,validateCampaignDraft}=await import('../src/campaign-creation.ts');
 const {createCampaignRules,readCampaignRules,campaignAmbientPersonality,campaignDeploymentSettings}=await import('../src/campaign-rules.ts');
 const {newCampaign}=await import('../src/campaign-state.ts');
 const draft={...defaultCampaignDraft(),seed:'812',intel:'true-blind',scale:'medium'};
 const classic=validateCampaignDraft(draft),refined=validateCampaignDraft({...draft,ambient:'refined'});
 assert.ok(classic.ok&&refined.ok);
 assert.equal(classic.rules.version,1);assert.equal(refined.rules.version,2);
 assert.deepEqual(readCampaignRules(refined.rules),refined.rules);
 assert.equal(readCampaignRules({...refined.rules,template:'dispatch'}),null);
 assert.equal(readCampaignRules({...refined.rules,encounter:{ambient:'refined',unbuilt:true}}),null);
 assert.equal(validateCampaignDraft({...draft,ambient:'invalid'}).ok,false);
 assert.throws(()=>createCampaignRules('wasteland',{},'refined'));
 const sandbox=newCampaign(refined.seed,refined.rules,refined.name);
 const loaded=readCampaign(JSON.stringify(sandbox));assert.ok(loaded);
 assert.deepEqual(loaded.rules,sandbox.rules);
 assert.deepEqual(campaignDeploymentSettings(loaded,loaded.contracts[0]),{intel:'true-blind',scale:'medium'});
 assert.equal(campaignAmbientPersonality('mission',loaded),1);
 assert.equal(campaignAmbientPersonality('mission',{rules:classic.rules}),undefined);
 for(const mode of ['quick','training','replay','menu'])assert.equal(campaignAmbientPersonality(mode,loaded),undefined);
 assert.equal(campaignAmbientPersonality('mission',loaded,true),undefined);
});
test('H10: explicit quiet-life option does not require or create an organization identity',()=>{
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record]}));
 const child=next.contracts.find(k=>k.continuity?.sourceId===root.id);assert.ok(child);
 const options={livingNpc:true,risk:child.risk,forceContext:'military',operationsOpposition:'eastern',enableIncidentIntent:true,strictIncident:true,electricalInfrastructure:true,...assignmentGeneration(child)};
 const s=newSession(0,child.seed,'true-blind',child.scale,child.kind,undefined,{...options,ambientPersonality:1},4);
 assert.equal(s.site.encounter.ambientPersonality,1);
 assert.ok(s.site.encounter.groups.every(g=>!g.organizationId));
});

test('H11: shared operation history indexes Operations reports and keeps their settlement records',async()=>{
 const {filterOperationRecords,projectOperationRecord}=await import('../src/ui/campaign/career-records-summary.ts');
 const c=fixture(),root=c.contracts[0];
 const next=resolveOperation(acceptContract(c,root.id),report(c,root,{recoveredEvidence:[record]}));
 const history=filterOperationRecords(next,'unresolved','day 1');
 assert.equal(history.length,1);
 const projected=projectOperationRecord(next,history[0]);
 assert.ok(projected);assert.equal(projected.title,root.title);
 assert.equal(projected.outcome,'Withdrawn');
 assert.deepEqual(projected.report.commandReceipt,next.history.at(-1).commandReceipt);
 assert.deepEqual(projected.report.continuationOrder,next.history.at(-1).continuationOrder);
 assert.deepEqual(projected.report.recoveredEvidence,next.history.at(-1).recoveredEvidence);
 assert.equal(filterOperationRecords(next,'success').length,0);
 assert.equal(filterOperationRecords(next,'all','no such operation').length,0);
});


test('settled Operations facts survive contract pruning and save round-trip',async()=>{
 const {operationTitle,projectOperationRecord}=await import('../src/ui/campaign/career-records-summary.ts');
 const c=fixture(),job=c.contracts[0];
 const settled=resolveOperation(acceptContract(c,job.id),report(c,job,{operationContext:{version:1,title:'Untrusted title'}}));
 const historical=settled.history.at(-1);
 assert.deepEqual(historical.operationContext,{version:1,title:job.title,region:job.region,kind:job.kind,scale:job.scale,site:job.assignment.archetype});
 const pruned={...settled,contracts:settled.contracts.filter(k=>k.id!==job.id)};
 const loaded=readCampaign(JSON.stringify(pruned));
 assert.ok(loaded);
 assert.deepEqual(loaded.history.at(-1).operationContext,historical.operationContext);
 assert.equal(operationTitle(loaded,loaded.history.at(-1)),job.title);
 const id=historical.participatingIds[0],person=loaded.operators.find(p=>p.id===id);
 assert.ok(person);
 const missing={...loaded,operators:loaded.operators.map(o=>o.id===id?{...o,status:'lost'}:o)};
 assert.equal(projectOperationRecord(missing,historical).participants.find(p=>p.id===id).historical,true);
 const retired={...loaded,operators:loaded.operators.map(o=>o.id===id?{...o,status:'retired'}:o)};
 assert.equal(projectOperationRecord(retired,historical).participants.find(p=>p.id===id).historical,true);
 const archived={...loaded,operators:loaded.operators.filter(o=>o.id!==id),personnelArchive:[{...person,status:'retired'}]};
 const archivedRow=projectOperationRecord(archived,historical).participants.find(p=>p.id===id);
 assert.equal(archivedRow.historical,true);
 assert.equal(archivedRow.name,person.serviceName??person.callsign);
 const legacy={...historical};delete legacy.operationContext;
 const old=readCampaign(JSON.stringify({...pruned,history:[legacy]}));
 assert.ok(old);
 assert.equal(old.history[0].operationContext,undefined);
 assert.match(operationTitle(old,old.history[0]),/original incident unavailable/);
});
