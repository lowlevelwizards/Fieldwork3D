import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptContract,newOperationsCampaign,readCampaign} from '../src/campaign-state.ts';
import {validCampaignAssignment} from '../src/campaign-assignment-policy.ts';
import {deploymentLightAt,deploymentPeriod,deploymentTimeLabel} from '../src/environment-conditions.ts';
import {campaignEnvironment,prepareMissionEnvironment,withDeploymentTime} from '../src/equipment-operation-environment.ts';
import {localIlluminationField} from '../src/equipment-sight-lighting.ts';
import {newSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {generateSite} from '../src/breach-site.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {captureReplayArchive,restoreReplayArchive} from '../src/breach-replay-archive.ts';
import {applyReplayFrame} from '../src/breach-replay.ts';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';

const periods=['Dawn','Morning','Midday','Golden hour','Dusk','Night'];
const minutes=[335,510,750,1055,1170,1350];
test('E1 keeps the seeded electrical draws and authors all six 24-hour windows',()=>{
 assert.deepEqual(minutes.map(deploymentPeriod),periods);
 assert.deepEqual([0,287,288,437,438,629,630,1004,1005,1124,1125,1229,1230,1439].map(deploymentPeriod),
  ['Night','Night',...periods.flatMap(p=>[p,p])]);
 assert.equal(deploymentTimeLabel(335),'05:35 Dawn');
 const seen=new Set();
 for(let seed=0;seed<240;seed++){
  const prior=campaignEnvironment(seed,'military');
  const timed=withDeploymentTime(prior,seed);
  assert.deepEqual(timed,withDeploymentTime(prior,seed));
  const {deploymentMinute,...electrical}=timed;
  assert.ok(deploymentMinute>=0&&deploymentMinute<1440);
  assert.deepEqual(electrical,prior);
  seen.add(deploymentPeriod(deploymentMinute));
 }
 assert.deepEqual([...seen].sort(),periods.slice().sort());
});

test('E1 Operations offers retain their clock through acceptance and save, without migrating old offers',()=>{
 for(const force of ['western','eastern']){
  const fresh=newOperationsCampaign(12,force), offer=fresh.contracts[0];
  assert.ok(deploymentLightAt(offer.assignment.environment.deploymentMinute));
  const accepted=acceptContract(fresh,offer.id);
  const loaded=readCampaign(JSON.stringify(accepted));
  const job=loaded.contracts.find(j=>j.id===loaded.activeContractId);
  assert.deepEqual(job.assignment.environment,offer.assignment.environment);
  for(const bad of [-1,1440,3.2,'420'])
   assert.equal(validCampaignAssignment({...job.assignment,environment:{...job.assignment.environment,deploymentMinute:bad}},job.kind),false);
  delete job.assignment.environment.deploymentMinute;
  const legacy=readCampaign(JSON.stringify(loaded));
  assert.equal(legacy.contracts.find(j=>j.id===job.id).assignment.environment.deploymentMinute,undefined);
 }
});

test('E1 samples identical outdoor, windowed and enclosed positions across six bands; power is independent',()=>{
 try{
  const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite());
  s.site={...s.site,rooms:[
   {id:'aperture',kind:'room',tone:0,x:0,y:0,w:200,h:200},
   {id:'closed',kind:'room',tone:0,x:350,y:0,w:200,h:200}],
   electricalLayout:undefined,cover:[],doors:[],wallDetails:[]};
  s.windows=[{id:'window',x:0,y:100,width:60,vertical:true}];
  s.doors=[];s.cover=[];
  const points=[{x:-320,y:-160},{x:33,y:100},{x:450,y:100}];
  const samples=minutes.map(deploymentMinute=>{
   prepareMissionEnvironment(s,{mode:'day',power:'outage',deploymentMinute});
   return points.map(localIlluminationField(s).sampleStatic);
  });
  for(const [outside,windowed,closed] of samples){
   assert.ok(outside>closed&&windowed>closed&&closed<=.05);
  }
  const [,morning,midday,golden,dusk,night]=samples;
  assert.ok(midday[0]>morning[0]&&golden[0]>dusk[0]&&dusk[0]>night[0]);
  assert.ok(night[0]>=.10&&midday[1]>dusk[1]&&dusk[1]>night[1]);
  assert.notEqual(deploymentLightAt(minutes[0]).sunColor, deploymentLightAt(minutes[4]).sunColor);
  prepareMissionEnvironment(s,{mode:'night',power:'supplied',deploymentMinute:minutes[5]});
  for(const key of Object.keys(s.sitePower.switches))s.sitePower.switches[key]=true;
  const powered=points.map(localIlluminationField(s).sampleStatic);
  assert.equal(powered[0],night[0]);
  assert.ok(powered[2]>night[2]);
 }finally{activateSite(null);}
});

test('E1 restart and archived replay retain the deployment clock; legacy movies keep preset lighting',()=>{
 const controller=new BreachMissionController({
  preferences:()=>({legacyStudy:false,civilianPreview:false,requestedCondition:null,selectedIntelMode:'floor-plan',
   requestedSiteScale:'small',selectedLightingMode:'evening',mode:'mission'}),
  randomSeed:()=>21,refreshQuickRoster(){},applyRoster(){},applyCampaign(){},buildDossier:()=>undefined
 });
 try{
  const site=generateSite(21,'small',undefined,{mission:'hold',forceContext:'military',risk:1},{archetype:'house',electricalInfrastructure:true});
  const s=controller.create({variant:0,seed:21,missionOverride:'hold',prebuiltSite:site,forceContext:'military',
   assignmentEnvironment:{mode:'evening',power:'outage',deploymentMinute:1170}});
  assert.equal(s.deploymentMinute,1170);
  assert.equal(controller.create(controller.restartRequest(controller.restartSnapshot(s))).deploymentMinute,1170);
  const rec=controller.recordInitial(s);
  s.seconds=.05;
  rec.capture(s,true);
  const archive=captureReplayArchive(rec,'e1-fixture',1);
  const film=controller.createReplaySession(restoreReplayArchive(archive),s);
  assert.equal(film.deploymentMinute,1170);
  for(const frame of [rec.frames.at(-1),rec.frames[0]]){
   applyReplayFrame(film,frame);
   assert.equal(film.deploymentMinute,1170);
  }
  delete archive.manifest.deploymentMinute;
  const old=controller.createReplaySession(restoreReplayArchive(archive),s);
  assert.equal(old.deploymentMinute,undefined);
  assert.equal(old.lightingMode,'evening');
 }finally{activateSite(null);}
});
