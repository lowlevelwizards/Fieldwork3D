import test from 'node:test';
import assert from 'node:assert/strict';
import {freshOfferMapIntel} from '../src/campaign-map-intel-policy.ts';
import {newOperationsCampaign,createContracts,readCampaign,acceptContract} from '../src/campaign-state.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {campaignDeploymentSettings,createCampaignRules} from '../src/campaign-rules.ts';
import {assignmentGeneration} from '../src/campaign-assignment-policy.ts';
import {newSession} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {initialIntel} from '../src/breach-intel.ts';
const modes=['floor-plan','scouted','unknown'];
function tally(offers){
 return Object.fromEntries(modes.map(mode=>[mode,offers.filter(k=>k.intel===mode).length]));
}
test('map intel uses an independent deterministic lane, increases uncertainty with risk and mission context',()=>{
 const distribution=(risk,kind='clear',dispatch=false,responseTiming='planned')=>tally(
  Array.from({length:2000},(_,i)=>({intel:freshOfferMapIntel({seed:i+1,risk,kind,responseTiming},dispatch)})));
 const low=distribution(1),high=distribution(3);
 assert.ok(low['floor-plan']>high['floor-plan']);
 assert.ok(low.unknown<high.unknown);
 assert.ok(low['floor-plan']<900&&high['floor-plan']<500);
 for(const d of [low,high])for(const mode of modes)assert.ok(d[mode]>100);
 assert.ok(distribution(1,'rescue').unknown>distribution(1,'hold').unknown);
 assert.ok(distribution(1,'rescue',true,'immediate').unknown>distribution(1,'rescue',true,'planned').unknown);
});
test('real Operations board and Dispatch opening distribute all three persisted levels without an all-blueprint board',()=>{
 const ops=[],dispatch=[];
 for(let seed=1;seed<=50;seed++){
  for(const force of ['western','eastern']){
   const c=newOperationsCampaign(seed,force),offers=c.contracts.filter(k=>k.status==='available');
   assert.ok(offers.some(k=>k.intel!=='floor-plan'));
   assert.deepEqual(readCampaign(JSON.stringify(c)).contracts.map(k=>[k.id,k.intel]),c.contracts.map(k=>[k.id,k.intel]));
   ops.push(...offers);
   const later={...c,day:20,command:{...c.command,tier:5},operationsSuccessfulCount:20};
   const mature=createContracts(seed,20,[],{},false,later);
   assert.ok(mature.some(k=>k.intel!=='floor-plan'));
   ops.push(...mature);
  }
  const c=newDispatchPatrolCareer(seed,false),offers=c.contracts.filter(k=>k.status==='available');
  assert.ok(offers.some(k=>k.intel!=='floor-plan'));
  assert.ok(offers.some(k=>k.intel==='floor-plan'));
  assert.deepEqual(readCampaign(JSON.stringify(c)).contracts.map(k=>[k.id,k.intel]),c.contracts.map(k=>[k.id,k.intel]));
  dispatch.push(...offers);
 }
 for(const offers of [ops,dispatch]){
  const counts=tally(offers);
  assert.ok(counts.scouted>offers.length*.15,JSON.stringify(counts));
  assert.ok(counts.unknown>offers.length*.08,JSON.stringify(counts));
  assert.ok(counts['floor-plan']<offers.length*.6,JSON.stringify(counts));
 }
 console.log('Observed new board mix:',{operations:tally(ops),dispatch:tally(dispatch)});
});
test('accepted and retained historical map intel remains authoritative; explicit player override remains independent',()=>{
 const c=newOperationsCampaign(14,'western');
 const changed={...c.contracts[0],intel:'floor-plan'};
 const state={...c,contracts:[changed,...c.contracts.slice(1)]};
 const accepted=acceptContract(state,changed.id);
 assert.equal(accepted.contracts.find(k=>k.id===changed.id).intel,'floor-plan');
 assert.equal(readCampaign(JSON.stringify(accepted)).contracts.find(k=>k.id===changed.id).intel,'floor-plan');
 const refreshed=createContracts(state.seed,state.day,[changed],{},false,state);
 assert.equal(refreshed.find(k=>k.id===changed.id),changed);
 assert.ok(refreshed.some(k=>k.id!==changed.id&&k.intel!=='floor-plan'));
 for(const intel of ['true-blind','exterior-known','floor-plan']){
  const custom={rules:createCampaignRules('custom',{intel})};
  assert.equal(campaignDeploymentSettings(custom,changed).intel,intel);
 }
});
test('real accepted Operations orders produce the specified physical map disclosure in a generated session',()=>{
 const found=new Map();
 for(let seed=1;seed<=50&&found.size<3;seed++){
  const c=newOperationsCampaign(seed,'western');
  for(const k of c.contracts)if(!found.has(k.intel))found.set(k.intel,{c,k});
 }
 assert.equal(found.size,3);
 for(const [intel,{c,k}] of found){
  const active=acceptContract(c,k.id),settings=campaignDeploymentSettings(active,k);
  const s=newSession(0,k.seed,settings.intel,settings.scale,k.kind,undefined,{...assignmentGeneration(k),risk:k.risk,forceContext:'military',operationsOpposition:'eastern',enableIncidentIntent:true,strictIncident:true},4);
  assert.equal(s.intel.mode,settings.intel);
  const world=sessionWorldGeometry(s);
  // Deployment sight can immediately reveal a few outdoor fixtures; the
  // briefing map itself must never get unseen rooms or cover prefilled.
  const briefing=initialIntel(settings.intel,s.site,s.doors,world);
  assert.equal(briefing.cover.size,0);
  if(intel==='floor-plan'){
   assert.equal(s.intel.walls.size,world.walls.length);
   assert.equal(s.intel.rooms.size,s.site.rooms.length);
  }else{
   assert.equal(briefing.rooms.size,0);
   assert.ok(s.intel.walls.size<world.walls.length);
   if(intel==='unknown')assert.equal(briefing.walls.size,0);
   else assert.ok(briefing.walls.size>0);
  }
 }
});
