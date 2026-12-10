import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {createContracts,acceptContract,readCampaign,resolveOperation} from '../src/campaign-state.ts';
import {CAREER_CASE_BANDS,careerCaseBandForSuccess} from '../src/dispatch-career-case-band.ts';
import {careerOfferBand,shapeIndependentCareerOffer} from '../src/dispatch-career-case-policy.ts';
import {validDispatchCase} from '../src/dispatch-case-contract.ts';
import {validDispatchGraphCase} from '../src/dispatch-campaign-graph.ts';
import {chooseHostileBudget} from '../src/worldgen/encounter-population.ts';
import {admissibleHostileCount} from '../src/worldgen/encounter-population-contract.ts';
import {generateSite} from '../src/breach-site.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {auditMissionScenario} from '../src/breach-mission-semantics.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {recommendedDeploymentStrength} from '../src/campaign-deployment-readiness.ts';
const advanced=(n,count)=>{const c=newDispatchPatrolCareer(812);return {...c,dispatchDepartment:{...c.dispatchDepartment,successful:n,responses:n},operators:Array.from({length:count},(_,i)=>({...c.operators[i%2],id:'fixture-'+i}))};};
test('CP4 stage ceilings, routine rotation and readiness affect new offers only',()=>{
 for(const [n,count,max] of [[0,2,0],[3,3,1],[7,4,2],[12,6,3],[20,8,4]]){
  const c=advanced(n,count),bands=Array.from({length:100},(_,i)=>careerOfferBand(c,i+1));
  assert.equal(careerCaseBandForSuccess(n),max);assert.equal(Math.max(...bands),max);assert.ok(bands.includes(0));
 }
 const c=advanced(20,8),depleted={...c,operators:c.operators.slice(0,1)};
 assert.ok(Array.from({length:100},(_,i)=>careerOfferBand(depleted,i+1)).every(b=>b===0));
 const legacy=newDispatchPilotCampaign(812);
 assert.equal(careerOfferBand(legacy,1),undefined);
});
test('CP4 all initial and later offers retain immutable saved envelopes',()=>{
 const c=newDispatchPatrolCareer(812);
 for(const k of c.contracts){assert.equal(k.dispatchCase.careerBand,0);assert.equal(k.scale,'small');assert.ok(validDispatchGraphCase(k.graph,k));}
 const late=advanced(20,8),offers=createContracts(late.seed,8,[],{},true,late);
 assert.ok(offers.some(k=>k.dispatchCase.careerBand===0));
 for(const k of offers){
  const spec=CAREER_CASE_BANDS[k.dispatchCase.careerBand];
  assert.equal(k.scale,spec.scale);assert.equal(k.risk,spec.risk);assert.ok(validDispatchCase(k.dispatchCase,k.kind));
  assert.equal(recommendedDeploymentStrength(k),spec.recommended);
 }
 const job=c.contracts[0],active=acceptContract(c,job.id);
 const original=active.contracts.find(k=>k.id===job.id);
 assert.deepEqual(original.dispatchCase,job.dispatchCase);
 assert.deepEqual(readCampaign(JSON.stringify(active)).contracts.find(k=>k.id===job.id).dispatchCase,job.dispatchCase);
 const changed={...c,contracts:c.contracts.map((k,i)=>i===0?{...k,scale:'expanded'}:k)};
 assert.equal(readCampaign(JSON.stringify(changed)),null);
 const offers2=createContracts(c.seed,2,[...active.contracts],{},true,{...active,dispatchDepartment:{...active.dispatchDepartment,successful:20}});
 assert.deepEqual(offers2.find(k=>k.id===job.id),original);
});
test('CP4 population bands are bounded across seeds; legacy floor remains unchanged',()=>{
 const site={seed:1,rooms:[{id:'r',kind:'room',zoneId:'r',x:0,y:0,w:150,h:150}],identity:{capacity:1,activity:'quiet'}};
 for(const band of CAREER_CASE_BANDS)for(const mission of ['clear','capture','rescue','intel','hold'])for(let seed=1;seed<=50;seed++){
  const ctx={seed,mission,risk:band.risk,careerBand:band.id};
  const count=chooseHostileBudget(site,ctx,'guarded');
  assert.ok(count>=band.min&&count<=band.max);assert.ok(admissibleHostileCount({...ctx,premise:'guarded'},count));
 }
 assert.ok(!admissibleHostileCount({mission:'clear',premise:'routine',risk:1},1));
 assert.ok(admissibleHostileCount({mission:'clear',premise:'routine',risk:1,careerBand:0},1));
 assert.ok(!admissibleHostileCount({mission:'capture',premise:'routine',risk:1,careerBand:0},0));
});
test('CP4 actual generated cases, capture targets and squad-independent world',()=>{
 const job=shapeIndependentCareerOffer({id:'ct-test',seed:28,kind:'capture',scale:'small',risk:1,region:'Verdigris City',title:'test',description:'',intel:'floor-plan',reward:1,deadline:3,status:'available',followUpOf:'fixture',dispatchCase:{version:1,incidentId:'fugitive-lead',archetype:'house'}},0);
 const ctx={mission:job.kind,risk:job.risk,careerBand:job.dispatchCase.careerBand,enableIncidentIntent:true,strictIncident:true,incidentId:job.dispatchCase.incidentId,archetype:job.dispatchCase.archetype};
 const site=generateSite(job.seed,job.scale,undefined,ctx,{archetype:ctx.archetype});
 assert.equal(site.encounter.careerBand,0);assert.ok(site.enemies.length>=1&&site.enemies.length<=2);
 assert.equal(site.encounter.actors.filter(a=>a.role==='target').length,1);
 assert.equal(auditMissionScenario(site).filter(i=>i.severity==='error').length,0);
 const one=newSession(0,job.seed,'floor-plan',job.scale,job.kind,site,ctx,1);
 const two=newSession(0,job.seed,'floor-plan',job.scale,job.kind,site,ctx,2);
 assert.equal(enemies(one).length,enemies(two).length);assert.deepEqual(one.site.encounter,two.site.encounter);
 assert.ok(one.captureTarget);assert.ok(two.captureTarget);
});
test('CP4 patrol lighting stays accessible and deterministic; veteran conditions still use existing environment',()=>{
 for(let seed=1;seed<=50;seed++){const p=campaignEnvironment(seed,'civilian',0);assert.equal(p.power,'supplied');assert.ok(p.mode==='day'||p.mode==='evening');assert.deepEqual(campaignEnvironment(seed,'civilian',0),p);assert.deepEqual(campaignEnvironment(seed,'civilian',4),campaignEnvironment(seed,'civilian'));}
});
test('CP4 early outcome advances graph without hard-coded standard/expanded offers',()=>{
 const c=newDispatchPatrolCareer(812),job=c.contracts[0],active=acceptContract(c,job.id);
 const report={id:'cp4-first',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[]};
 const next=resolveOperation(active,report);
 assert.ok(next.contracts.filter(k=>k.status==='available').every(k=>k.scale==='small'&&k.risk===1&&k.dispatchCase.careerBand===0));
 assert.ok(readCampaign(JSON.stringify(next)));
});
