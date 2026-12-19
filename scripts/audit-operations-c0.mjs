/** Campaign map baseline: real board offers -> accept -> campaign Session.
 * Run: node --experimental-strip-types scripts/audit-operations-c0.mjs
 * Pass --c1 to compare the same contracts with their authored C1 plans.
 * Pass --spread-only to hold counts fixed, or --c2 for full C2.
 * Add --contact-probe for host CPU timings on four fixtures (not phone FPS).
 * Default freezes the C0 generation policy.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {enemies,isDetected,planMove,planMoveStroke,stepSession,team} from '../src/breach-game.ts';
import {acceptContract,createContracts,investigationScope,newOperationsCampaign} from '../src/campaign-state.ts';
import {assignmentGeneration} from '../src/campaign-assignment-policy.ts';
import {campaignAmbientPersonality,campaignDeploymentSettings,campaignEnemyContext} from '../src/campaign-rules.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {inspectG4DSite} from '../src/worldgen/g4-diversity-matrix.ts';
import {environmentReport} from '../src/equipment-operation-environment.ts';

const stages={
 opening:{day:1,tier:1,successful:0},
 established:{day:14,tier:3,successful:12},
 veteran:{day:42,tier:5,successful:32},
};
const board=(seed,force,band)=>{
 const fresh=newOperationsCampaign(seed,force);
 if(band==='opening')return fresh;
 const {day,tier,successful}=stages[band];
 const state={...fresh,day,operationsSuccessfulCount:successful,command:{...fresh.command,tier}};
 return {...state,contracts:createContracts(seed,day,[],state.regionalPressure,false,state)};
};
// First two offers of each archetype per band/force in ascending campaign
// seed and board order, skipping reused world seeds. Freeze those inputs so
// later generation changes cannot silently substitute an easier sample.
const fixtures=[
 ['opening', 'western', 1, 'ct-1-0-a4f7896c', 'house', 2767685996],
 ['opening', 'western', 3, 'ct-1-0-9f505634', 'house', 2672842292],
 ['opening', 'western', 7, 'ct-1-1-bc7956f', 'motel', 197629295],
 ['opening', 'western', 12, 'ct-1-1-aeef6324', 'motel', 2934924068],
 ['opening', 'eastern', 5, 'ct-1-1-5868bb82', 'house', 1483258754],
 ['opening', 'eastern', 6, 'ct-1-0-ddc6cb39', 'house', 3720792889],
 ['opening', 'eastern', 28, 'ct-1-0-28171722', 'motel', 672601890],
 ['opening', 'eastern', 37, 'ct-1-1-a18f33a0', 'motel', 2710516640],
 ['established', 'western', 1, 'ct-14-2-bed825c7', 'motel', 3201836487],
 ['established', 'western', 2, 'ct-14-1-92e270', 'house', 9626224],
 ['established', 'western', 3, 'ct-14-2-bde7bb41', 'motel', 3186080577],
 ['established', 'western', 8, 'ct-14-1-9637365b', 'house', 2520200795],
 ['established', 'eastern', 4, 'ct-14-1-bc06dd59', 'motel', 3154566489],
 ['established', 'eastern', 9, 'ct-14-2-2ece6fb5', 'house', 785280949],
 ['established', 'eastern', 12, 'ct-14-2-4ee35f27', 'house', 1323523879],
 ['established', 'eastern', 13, 'ct-14-2-6ec0bb65', 'motel', 1858124645],
 ['veteran', 'western', 3, 'ct-42-2-43a97228', 'motel', 1135178280],
 ['veteran', 'western', 4, 'ct-42-2-75419ac8', 'house', 1967233736],
 ['veteran', 'western', 5, 'ct-42-1-5955aae', 'house', 93674158],
 ['veteran', 'western', 5, 'ct-42-2-e089ab9d', 'motel', 3767118749],
 ['veteran', 'eastern', 8, 'ct-42-2-d5a0ef3c', 'motel', 3584094012],
 ['veteran', 'eastern', 9, 'ct-42-1-982de7b4', 'motel', 2553145268],
 ['veteran', 'eastern', 12, 'ct-42-1-67cef615', 'house', 1741616661],
 ['veteran', 'eastern', 13, 'ct-42-2-2fbdc946', 'house', 800966982],
];
const compareC2=process.argv.includes('--c2');
const spreadOnly=process.argv.includes('--spread-only');
const compareC1=compareC2||spreadOnly||process.argv.includes('--c1');
const contactSeeds=new Set([2672842292,3186080577,93674158,2553145268]);
const probeContact=process.argv.includes('--contact-probe');
function contactProbe(s){
 let orders=0;
 for(const a of team(s).slice(0,2))
  if(planMoveStroke(s,a.id,[s.site.entrance,s.site.objective],false,true)||
     planMove(s,a.id,s.site.entrance))orders++;
 if(!orders)return {orders};
 const reds=enemies(s),shotStart=s.nextShotId;
 const frameMs=[],windowMs=[];
 let firstRevealTick=null,firstShotTick=null;
 s.phase='running';s.started=true;
 for(let i=0;i<14*30&&s.phase==='running';i++){
  const start=performance.now();
  stepSession(s,1/30);
  const elapsed=performance.now()-start;
  frameMs.push(elapsed);
  if(firstRevealTick===null&&reds.some(red=>isDetected(s,red)))firstRevealTick=i;
  if(firstShotTick===null&&s.nextShotId>shotStart)firstShotTick=i;
  if(firstRevealTick!==null&&i-firstRevealTick<30)windowMs.push(elapsed);
 }
 const p95=a=>a.length?+a.sort((a,b)=>a-b)[Math.floor((a.length-1)*.95)].toFixed(2):null;
 return {orders,firstRevealTick,firstShotTick,frameP95Ms:p95(frameMs),postRevealP95Ms:p95(windowMs)};
}
const sampledFixtures=probeContact?fixtures.filter(row=>contactSeeds.has(row[5])):fixtures;
const rows=sampledFixtures.map(([band,force,campaignSeed,contractId,archetype,worldSeed])=>{
 const campaign=acceptContract(board(campaignSeed,force,band),contractId);
 assert.equal(campaign.activeContractId,contractId);
 const job=campaign.contracts.find(k=>k.id===contractId);
 assert.equal(job.assignment.band,band);
 assert.equal(job.assignment.archetype,archetype);
 assert.equal(job.seed,worldSeed);
 const {intel,scale}=campaignDeploymentSettings(campaign,job);
 const controller=new BreachMissionController({
  preferences:()=>({mode:'mission',legacyStudy:false,civilianPreview:true,requestedCondition:null,
   selectedIntelMode:intel,requestedSiteScale:scale,selectedLightingMode:'day',deploymentSize:campaign.squadIds.length}),
  randomSeed:()=>{throw Error('Missing contract seed');},
  refreshQuickRoster:()=>{},applyRoster:()=>{},
  applyCampaign:s=>applyCampaignRosterToSession(s,campaign),
  buildDossier:()=>undefined,
 });
 const s=controller.create({
  variant:0,seed:job.seed,missionOverride:job.kind,risk:job.risk,
  forceContext:campaignEnemyContext('mission',campaign),
  operationsOpposition:force==='western'?'eastern':'western',
  oppositionScope:investigationScope(campaign,job),
  ambientPersonality:campaignAmbientPersonality('mission',campaign),
  ...assignmentGeneration(job),
  ...(!compareC1?{propertyPlanV1:undefined}:{}),
  ...(!compareC2?{operationsPacing:spreadOnly?'opening':undefined}:{}),
 });
 const site=s.site;
 assert.equal(site.seed,job.seed);
 assert.equal(site.archetype,job.assignment.archetype);
 assert.equal(site.scale,scale);
 assert.equal(s.missionType,job.kind);
 const audit=auditSite(site);
 const observed=inspectG4DSite(site,audit,job.kind);
 const {hostiles,groups,occupiedZones,emptyZones,largestGroup,closestPair,semanticIssues}=audit.encounterAudit;
 const cohortEligible=scale==='medium'||scale==='expanded';
 const cohorts=cohortEligible?{chamfer:job.seed%23===13,detached:job.seed%23!==13&&job.seed%19===11,connectedAnnex:job.seed%23!==13&&job.seed%19===12,angledDivider:job.seed%17===7}:null;
 const policyDowngrades=[
  site.architecturalTransitions?null:'architectural-transitions',
  site.circulationDesign?null:'circulation',
  site.archetype==='house'&&!site.residentialDesign?'residential':null,
  site.archetype==='motel'&&!site.publicDesign?'public':null,
  site.wholeZoneFurnishing?null:'whole-zone-furnishing',
  site.specializedInstallations?null:'specialized-installations',
 ].filter(Boolean);
 const geometry={
  rooms:site.rooms.map(({id,x,y,w,h,polygon,structureId})=>({id,x,y,w,h,polygon,structureId})),
  doors:site.doors.map(({id,a,b})=>({id,a,b})),openings:site.openings,structures:site.structures,
 };
 return {
  band,force,campaignSeed,contractId,seed:job.seed,archetype:site.archetype,
  ...(compareC1?{
   requestedPlan:job.assignment.propertyPlanV1,
   targetHostiles:site.encounter.hostileBudget,
   largestRoom:Math.max(0,...site.rooms.map(room=>site.encounter.actors.filter(a=>a.roomId===room.id).length)),
   propertyFeatures:{
    outbuildingRooms:site.rooms.filter(r=>r.structureId).map(r=>r.purpose),
    courtDoors:site.doors.filter(d=>d.id.startsWith('COURT-')).length,
    guestUnits:site.units?.filter(unit=>unit.kind==='motel').length??0,
   },
  }:{}),
  mission:job.kind,risk:job.risk,incident:job.assignment.incidentId,hostileLimit:job.assignment.hostileLimit,
  requestedScale:scale,actualScale:site.scale,roomCount:site.roomCount,layout:site.layout,
  family:observed.family,topology:observed.topology,geometryId:createHash('sha256').update(JSON.stringify(geometry)).digest('hex').slice(0,16),
  branches:observed.branchRooms,cycles:observed.cycles,
  polygonRooms:site.rooms.filter(r=>r.polygon?.length).length,
  detached:site.structures?.filter(x=>site.rooms.some(r=>r.structureId===x.id)).map(x=>x.kind)??[],
  connectedAnnex:observed.family.includes('connected annex'),angledDivider:observed.family.includes('angled divider'),
  cohorts,policyDowngrades,lighting:s.lightingMode,assignedEnvironment:job.assignment.environment,
  runtimePower:environmentReport(s.lightingMode,s.sitePower),
  hostiles,liveHostiles:s.operators.filter(a=>a.side==='red').length,groups,occupiedZones,emptyZones,largestGroup,closestPair,
  hardMobilityIssues:audit.designQuality.hardMobilityIssues??0,errors:observed.hardFailures,warnings:observed.warnings,semanticIssues,
  ...(probeContact&&contactSeeds.has(job.seed)?{contact:contactProbe(s)}:{}),
 };
});
if(!probeContact){
 assert.equal(rows.length,24);
 for(const band of Object.keys(stages))for(const force of ['western','eastern'])for(const archetype of ['house','motel'])
  assert.equal(rows.filter(r=>r.band===band&&r.force===force&&r.archetype===archetype).length,2);
}
assert.equal(new Set(rows.map(r=>r.seed)).size,rows.length,'duplicate world seeds in corpus');
const distribution=(rows,get)=>Object.fromEntries([...new Set(rows.flatMap(get))].sort().map(key=>[key,rows.filter(r=>get(r).includes(key)).length]));
const summary=(sample)=>({
 samples:sample.length,scales:distribution(sample,r=>[r.actualScale]),lighting:distribution(sample,r=>[r.lighting]),
 families:distribution(sample,r=>[r.family]),layouts:distribution(sample,r=>[r.layout]),missions:distribution(sample,r=>[r.mission]),
 uniqueTopologies:new Set(sample.map(r=>r.topology)).size,
 uniqueGeometry:new Set(sample.map(r=>r.geometryId)).size,
 polygonSites:sample.filter(r=>r.polygonRooms).length,detachedSites:sample.filter(r=>r.propertyFeatures?.outbuildingRooms.length??r.detached.length).length,
 annexSites:sample.filter(r=>r.connectedAnnex).length,angledDividerSites:sample.filter(r=>r.angledDivider).length,
 policyDowngrades:distribution(sample,r=>r.policyDowngrades),
 occupiedZoneTotals:sample.reduce((a,r)=>[a[0]+r.occupiedZones,a[1]+r.occupiedZones+r.emptyZones],[0,0]),
 hostileCounts:distribution(sample,r=>[r.hostiles]),largestGroups:distribution(sample,r=>[r.largestGroup]),
 hardMobilitySites:sample.filter(r=>r.hardMobilityIssues).length,hardAuditFailureSites:sample.filter(r=>r.errors.length).length,
 semanticIssueSites:sample.filter(r=>r.semanticIssues.length).length,
});
console.log(JSON.stringify({
 schema:1,all:summary(rows),
 byBand:Object.fromEntries(Object.keys(stages).map(b=>[b,summary(rows.filter(r=>r.band===b))])),
 byArchetype:Object.fromEntries(['house','motel'].map(k=>[k,summary(rows.filter(r=>r.archetype===k))])),
 rows,
},null,2));
