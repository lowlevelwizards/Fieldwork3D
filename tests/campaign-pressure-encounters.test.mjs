import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {createContracts,acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {careerPressureFor,samplePressureBand,pressureCaseShape,pressurePopulation,validCareerPressure} from '../src/dispatch-career-pressure.ts';
import {careerOfferBand,shapeIndependentCareerOffer} from '../src/dispatch-career-case-policy.ts';
import {validDispatchCase} from '../src/dispatch-case-contract.ts';
import {chooseHostileBudget} from '../src/worldgen/encounter-population.ts';
import {admissibleHostileCount} from '../src/worldgen/encounter-population-contract.ts';
import {civilianBudget} from '../src/worldgen/encounter-civilians.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditMissionScenario} from '../src/breach-mission-semantics.ts';
import {recommendedDeploymentStrength} from '../src/campaign-deployment-readiness.ts';
const advanced=(n)=>{const c=newDispatchPatrolCareer(812,false);return {...c,dispatchDepartment:{...c.dispatchDepartment,responses:n,successful:n,standing:100}}};
test('pressure activates only after introductory operations in a funded career',()=>{
 assert.equal(careerPressureFor(advanced(1)),undefined);
 assert.equal(careerPressureFor(newDispatchPilotCampaign(812)),undefined);
 assert.deepEqual([2,6,11,22].map(n=>careerPressureFor(advanced(n)).tier),[1,2,3,4]);
 assert.equal(validCareerPressure({version:1,tier:5}),false);
 assert.equal(validCareerPressure({version:1,tier:1,extra:1}),false);
 const a=advanced(10),depleted={...a,operators:a.operators.slice(0,1)};
 for(let seed=1;seed<=512;seed++)assert.equal(careerOfferBand(a,seed),careerOfferBand(depleted,seed));
});
test('overlapping independent distributions retain routine calls and credible upper tails',()=>{
 for(const [n,max] of [[2,2],[6,3],[11,4],[22,4]]){
  const p=careerPressureFor(advanced(n)),counts=[0,0,0,0,0];
  for(let seed=1;seed<=2000;seed++){
   const band=samplePressureBand(seed,p,100);counts[band]++;
   assert.ok(samplePressureBand(seed,p,100,true)>0);
   assert.ok(samplePressureBand(seed,p,20)<=1);
  }
  assert.ok(counts[0]>=400&&counts[0]<=700,JSON.stringify(counts));
  assert.ok(counts[max]>30,JSON.stringify(counts));
  assert.equal(counts.slice(max+1).reduce((a,b)=>a+b,0),0);
 }
});
test('new board preserves routine option, broader incidents, independent scope and valid shape',()=>{
 const c=advanced(10),all=[];
 for(let seed=1;seed<=80;seed++){
  const offers=createContracts(seed,12,[],{},true,c);
  assert.ok(offers.some(k=>k.dispatchCase.careerBand===0&&k.responseTiming==='planned'));
  assert.ok(offers.some(k=>k.dispatchCase.careerBand>0));
  for(const k of offers){
   assert.ok(validDispatchCase(k.dispatchCase,k.kind));
   assert.equal(k.dispatchCase.pressure.tier,2);
   assert.equal(k.dispatchCase.hostileLimit,undefined);
   const shape=pressureCaseShape(k.seed,k.dispatchCase.careerBand,k.dispatchCase.pressure);
   assert.equal(k.scale,shape.scale);assert.equal(k.risk,shape.risk);
   assert.ok(recommendedDeploymentStrength(k)>=2);all.push(k);
  }
 }
 assert.ok(new Set(all.map(k=>k.dispatchCase.incidentId)).size>=10);
 assert.ok(new Set(all.map(k=>k.dispatchCase.archetype)).size>=7);
 assert.ok(new Set(all.map(k=>k.scale)).size>=2);
});
test('population target ranges overlap; civilians remain separate and bounded',()=>{
 const site={seed:1,scale:'standard',rooms:[{id:'r',kind:'room',zoneId:'r',x:0,y:0,w:150,h:150}],identity:{capacity:1,activity:'busy'}};
 const pressure={version:1,tier:4};
 for(let band=0;band<5;band++){
  const seen=new Set(),{min,max}=pressurePopulation(band);
  for(let seed=1;seed<=500;seed++){
   const ctx={seed,mission:'capture',risk:1,careerBand:band,pressure};
   const count=chooseHostileBudget(site,ctx,'guarded');seen.add(count);
   assert.ok(count>=min&&count<=max);
   assert.ok(admissibleHostileCount({...ctx,premise:'guarded'},count));
  }
  assert.ok(seen.size>=2);assert.ok(seen.has(max));
 }
 const counts=Array.from({length:300},(_,i)=>civilianBudget(site,i+1,'routine','intel','scenario',1,pressure));
 assert.ok(Math.max(...counts)>2&&Math.max(...counts)<=5);
 assert.equal(civilianBudget(site,1,'vacant','intel','scenario',1,pressure),0);
 assert.equal(civilianBudget(site,1,'routine','rescue','scenario',1,pressure),0);
});
test('new time distribution is deterministic and legacy patrol lighting remains unchanged',()=>{
 const pressure={version:1,tier:2},counts={day:0,evening:0,night:0};
 for(let seed=1;seed<=2000;seed++){
  const env=campaignEnvironment(seed,'civilian',1,2,pressure);
  const mode=['blackout','emergency'].includes(env.mode)?'night':env.mode;counts[mode]++;
  assert.deepEqual(campaignEnvironment(seed,'civilian',1,2,pressure),env);
  const old=campaignEnvironment(seed,'civilian',0);assert.equal(old.power,'supplied');
  assert.ok(old.mode==='day'||old.mode==='evening');
 }
 assert.ok(counts.night>=400&&counts.night<=600,JSON.stringify(counts));
 assert.ok(counts.evening>=590&&counts.evening<=810,JSON.stringify(counts));
});
test('accepted and offered cases survive real career settlements without rerolling',()=>{
 let c=newDispatchPatrolCareer(812,false),snapshots=new Map(),newCases=0;
 const evidence={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};
 for(let i=0;i<16;i++){
  for(const k of c.contracts){
   const snapshot=JSON.stringify([k.seed,k.scale,k.risk,k.dispatchCase]);
   if(snapshots.has(k.id))assert.equal(snapshot,snapshots.get(k.id),k.id);
   else {snapshots.set(k.id,snapshot);if(k.dispatchCase?.pressure)newCases++;}
  }
  const board=calendarProjection(c).actionable,job=board.find(k=>k.dispatchCase?.pressure&&k.dispatchCase.careerBand>0)??board[0];
  assert.ok(job);const active=acceptContract(c,job.id);assert.equal(active.activeContractId,job.id);
  const report={id:'pressure-c-'+i,contractId:job.id,day:c.day,outcome:'success',grade:'A',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[],dispatchConductEvidence:evidence};
  const next=resolveOperation(active,report);assert.equal(resolveOperation(next,report),next);
  c=readCampaign(JSON.stringify(next));assert.ok(c);
 }
 assert.ok(newCases>4);
});
test('pressure-generated sites retain actual physical and objective semantics',()=>{
 const pressure={version:1,tier:4};
 const examples=[['capture','fugitive-lead','house',0,28],['clear','after-hours-sweep','garage',1,52],['intel','evidence-seizure','office',2,73],['hold','access-control','warehouse',3,101],['capture','warrant-service','retail',4,126]];
 for(const [kind,incidentId,archetype,band,seed] of examples){
  const job=shapeIndependentCareerOffer({id:'site-'+seed,seed,kind,scale:'small',risk:1,region:'Verdigris City',title:'Test',description:'',intel:'unknown',reward:1,deadline:3,status:'available',dispatchCase:{version:1,incidentId,archetype}},band,pressure);
  const ctx={mission:kind,risk:job.risk,careerBand:band,pressure,livingNpc:true,enableCivilians:true,enableIncidentIntent:true,strictIncident:true,incidentId,archetype,forceContext:'civilian'};
  const site=generateSite(seed,job.scale,undefined,ctx,{archetype});
  assert.deepEqual(site.encounter.pressure,pressure);
  assert.ok(admissibleHostileCount({...ctx,premise:site.encounter.premise},site.enemies.length));
  assert.equal(auditMissionScenario(site).filter(i=>i.severity==='error').length,0);
  if(kind==='capture')assert.equal(site.encounter.actors.filter(a=>a.role==='target').length,1);
  console.log('PRESSURE_SITE',JSON.stringify({seed,band,scale:job.scale,target:site.encounter.hostileBudget,placed:site.enemies.length,civilians:site.encounter.neutrals?.length,groups:site.encounter.groups.map(g=>g.behaviorProfile),exterior:site.encounter.actors.filter(a=>a.zoneId?.startsWith('exterior:')).length}));
 }
});
