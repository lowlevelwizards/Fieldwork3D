import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignRules,campaignDeploymentSettings,readCampaignRules} from '../src/campaign-rules.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {newOperationsCampaign,readCampaign,acceptContract} from '../src/campaign-state.ts';
import {validateCampaignDraft,defaultCampaignDraft} from '../src/campaign-creation.ts';
import {generateSite} from '../src/breach-site.ts';
import {MAP_SIZES,mapSizeLabel} from '../src/map-size.ts';
import {currentSiteIdentity} from '../src/ui/current-site-identity.ts';
import {operationsPopulationBonus} from '../src/worldgen/encounter-population.ts';
import {assignAuthoredCampaignContract} from '../src/campaign-assignment-policy.ts';
const controller=scale=>new BreachMissionController({
 preferences:()=>({mode:'mission',legacyStudy:false,civilianPreview:false,
  selectedIntelMode:'floor-plan',requestedSiteScale:scale,selectedLightingMode:'day',requestedCondition:null}),
 randomSeed:()=>42,refreshQuickRoster:()=>{},applyRoster:()=>{},applyCampaign:()=>{},buildDossier:()=>undefined
});
const signature=site=>[site.scale,site.rooms,site.doors,site.objective,site.extract,site.enemies];
const area=site=>site.rooms.filter(r=>r.kind==='room').reduce((sum,r)=>sum+r.w*r.h,0);

test('Only Small, Medium, Large are offered as fixed public campaign sizes',()=>{
 for(const scale of MAP_SIZES){
  const d=validateCampaignDraft({...defaultCampaignDraft(),scale});assert.equal(d.ok,true,scale);
  assert.deepEqual(d.rules.mission,{intel:'contract',scale});
 }
 for(const scale of ['standard','expanded'])assert.equal(validateCampaignDraft({...defaultCampaignDraft(),scale}).ok,false);
});

test('legacy accepted contracts normalize presentation but preserve committed site geometry',()=>{
 const example=newOperationsCampaign(503,'eastern');
 const initial=example.contracts.find(k=>k.status==='available');
 const accepted=acceptContract(example,initial.id);
 assert.equal(accepted.activeContractId,initial.id);
 for(const [legacy,canonical] of [['standard','medium'],['expanded','large']]){
  const old={...accepted,contracts:accepted.contracts.map(k=>k.id===initial.id?{...k,scale:legacy}:k)};
  const migrated=readCampaign(JSON.stringify(old));
  assert.ok(migrated);
  assert.equal(migrated.activeContractId,initial.id);
  const job=migrated.contracts.find(k=>k.id===initial.id);
  assert.equal(job.scale,canonical);
  assert.equal(job.legacyMapScale,legacy);
  assert.equal(readCampaign(JSON.stringify(migrated)).contracts.find(k=>k.id===job.id).legacyMapScale,legacy);
  const settings=campaignDeploymentSettings(migrated,job);
  assert.equal(settings.scale,canonical);
  const fixture={seed:42,variant:0,archetype:'house',missionOverride:'hold',hostileLimit:4,
   assignmentEnvironment:{mode:'day',power:'supplied'},forceContext:'military'};
  const current=controller(settings.scale).create({...fixture,legacyMapScale:settings.legacyMapScale});
  const oldPath=controller(legacy).create(fixture);
  assert.deepEqual(signature(current.site),signature(oldPath.site));
  assert.match(currentSiteIdentity(current.site,true).text,new RegExp(canonical.toUpperCase()));
  const historical=controller(canonical).create({...fixture,prebuiltSite:oldPath.site});
  assert.deepEqual(signature(historical.site),signature(oldPath.site),'stored restart/replay geometry is authoritative');
 }
});

test('older fixed campaign size rules preserve the generator and reject contradictory markers',()=>{
 const before={...createCampaignRules('custom'),mission:{intel:'true-blind',scale:'expanded'}};
 const after=readCampaignRules(before);
 assert.deepEqual(after.mission,{intel:'true-blind',scale:'large',legacyMapScale:'expanded'});
 assert.deepEqual(campaignDeploymentSettings({rules:after},{intel:'scouted',scale:'small'}),{
  intel:'true-blind',scale:'large',legacyMapScale:'expanded'
 });
 assert.deepEqual(readCampaignRules(after),after);
 assert.equal(readCampaignRules({...after,mission:{...after.mission,legacyMapScale:'standard'}}),null);
});

test('fresh Operations scales include genuinely small starts, with larger layouts and features later',()=>{
 const base=newOperationsCampaign(42,'eastern').contracts.find(k=>k.assignment);
 const samples=(band)=>Array.from({length:36},(_,i)=>assignAuthoredCampaignContract({
  ...base,id:'map-size-fixture-'+i,assignment:undefined,seed:i+1
 },'operations',band,[],1));
 const opening=samples('opening'),veteran=samples('veteran');
 assert.deepEqual(new Set(opening.map(k=>k.scale)),new Set(['small','medium']));
 assert.deepEqual(new Set(veteran.map(k=>k.scale)),new Set(MAP_SIZES));
 const sites=MAP_SIZES.map(scale=>generateSite(42,scale,undefined,{mission:'hold',forceContext:'military'},{archetype:'house'}));
 assert.deepEqual(sites.map(site=>site.scale),MAP_SIZES);
 assert.ok(area(sites[0])<area(sites[1])&&area(sites[1])<area(sites[2]));
 const compactProps=generateSite(73,'small',undefined,{mission:'hold',forceContext:'military'},{archetype:'house',propertyPlanV1:'side-outbuilding'});
 assert.ok(compactProps.rooms.some(r=>r.structureId),'Small can also fit a deliberate outbuilding');
 const compactAngled=generateSite(73,'small',undefined,{mission:'hold',forceContext:'military'},{archetype:'house',propertyPlanV1:'angled-wing'});
 assert.ok(compactAngled.rooms.some(r=>r.polygon),'Small can also fit an authored angled wing');
 const property=generateSite(73,'medium',undefined,{mission:'hold',forceContext:'military'},{archetype:'house',propertyPlanV1:'side-outbuilding'});
 assert.ok(property.rooms.some(r=>r.structureId),'formerly Standard authored outbuilding is available on Medium');
 const test={operationsPacing:'veteran',risk:3};
 assert.equal(operationsPopulationBonus({...sites[2],scale:'expanded'},test,'guarded'),operationsPopulationBonus(sites[2],test,'guarded'));
 assert.ok(operationsPopulationBonus(sites[2],test,'guarded')>=2,'formerly Expanded veteran sizing rules apply to Large');
 assert.deepEqual(['standard','expanded'].map(mapSizeLabel),['Medium','Large']);
});
