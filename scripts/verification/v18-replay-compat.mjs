/** Separate the intentional new-site change from a change in simulation
 * on a previously generated site. Run against the actual PR base checkout. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateSite} from '../../src/breach-site.ts';
import {runStage1Scenario} from '../../tests/fixtures/breach-stage1-contract-runner.mjs';
import {newSession} from '../../src/breach-game.ts';
import {applyReplayFrame} from '../../src/breach-replay.ts';
import {captureMissionStart,siteForMissionRestart} from '../../src/breach-mission-restart.ts';
import {withTemporarySiteGeometry} from '../../src/breach-core.ts';
const base=resolve(process.env.V18_BASE_DIR??'v18-before');
const oldGenerate=(await import(pathToFileURL(resolve(base,'src/breach-site.ts')).href)).generateSite;
const oldRun=(await import(pathToFileURL(resolve(base,'tests/fixtures/breach-stage1-contract-runner.mjs')).href)).runStage1Scenario;
const options={seed:27,mission:'rescue',premise:'routine'};
const oldSite=oldGenerate(27,'small',undefined,options,{vehiclePlacement:false,streetInfrastructure:false});
// The V18 witness is deliberately vehicle-free even after VEH becomes default.
const historicalOptions={vehiclePlacement:false,streetInfrastructure:false,architecturalDiversity:false};
const newSite=generateSite(27,'small',undefined,options,oldSite.architecturalTransitions===1?{vehiclePlacement:false,streetInfrastructure:false,spatialDesign:oldSite.spatialDesign===1,functionalProgram:oldSite.functionalProgram===1,architecturalTransitions:true,circulationDesign:oldSite.circulationDesign===1,residentialDesign:oldSite.residentialDesign===1,publicDesign:oldSite.publicDesign===1,industrialDesign:oldSite.industrialDesign===1,wholeZoneFurnishing:oldSite.wholeZoneFurnishing===1,specializedInstallations:oldSite.specializedInstallations===1}:historicalOptions);
const args={mission:'rescue',intel:'floor-plan',enableCivilians:true,ticks:120,sampleEvery:20,record:true};
const oldResult=oldRun({...args,site:oldSite});
const preserved=runStage1Scenario({...args,site:oldSite});
const revised=runStage1Scenario({...args,site:newSite});
const preV18='32b97cc3908c2c2655d5729996b6513d57efa339f1ed63b8b82aadf204592136';
const releasedV18='4493f9bf02ba61ed927422ee60ef48dbf402eeda0b4aaa813e609246a59c1d88';
console.log('V18_BASE_DIAGNOSTIC '+JSON.stringify({old:oldResult.fingerprint,preserved:preserved.fingerprint,revised:revised.fingerprint,oldFamily:oldSite.planFamily,newFamily:newSite.planFamily,oldCover:oldSite.cover.length,newCover:newSite.cover.length}));
// Current production base independently verified by AD10d exact saved-site
// and architecture-control replay on 0e9fd75. Retain V18 migration pins;
// the later production engine is a separate, explicit checkpoint.
const currentProduction='da37f5d9e892b59b7d636273459faf9c0f4fe7a824fe81545fefd30fc1924829';
const sd3Production='d5a4ed06cd8ad747520206649905eaaa84f402d83428e398bd37198d9843d3d9';
// SD7 production witness independently observed on exact base d5b7da4; saved-site fingerprint and checkpoint comparisons below remain mandatory.
const sd7Production='82fbd1273f31444cfc3d0ec74ecf99070f0265aaed32eb0eed852ff94ea1d939';
// SD8 deployed main 3ef2db1: exact-base V18 run 47232694306 reported
// identical old, preserved and regenerated fingerprints, 33 cover objects each.
// Keep all subsequent checkpoint, cover, replay and restart assertions strict.
const sd8Production='9392bf3ee7afac7e839f61accd9cfa3bcb3cce025808f29778e0c80538c2fc47';
// SD9 deployed main d766f46: exact base run 47257110323 observes saved-site
// equality with the candidate. Regenerate using the actual SD9 marker above.
const sd9Production='02df8ba829df4ebb73a1c2407da3f6bef6742a5b5ce34ac2154c836c878041fa';
assert.ok([preV18,releasedV18,currentProduction,sd3Production,sd7Production,sd8Production,sd9Production].includes(oldResult.fingerprint),'base must match a verified release checkpoint');
assert.equal(preserved.fingerprint,oldResult.fingerprint,'saved site simulation changed');
assert.deepEqual(preserved.checkpoints,oldResult.checkpoints,'saved physical and actor snapshots changed');
assert.equal(revised.fingerprint,oldResult.fingerprint===preV18?releasedV18:oldResult.fingerprint);
if(oldResult.fingerprint===preV18)assert.notDeepEqual(newSite.cover,oldSite.cover,'V18 migration must actually change cover');
else assert.deepEqual(newSite.cover,oldSite.cover,'released V18 historical layout must remain identical');
assert.equal(revised.fingerprint,runStage1Scenario({...args,site:newSite,record:false}).fingerprint);
for(const [site,result] of [[oldSite,preserved],[newSite,revised]]){
 assert.equal(result.recorder.completeness.complete,true);
 const target=result.first.civilians.find(c=>c.rescueTarget);
 assert.ok(target&&result.last.civilians.some(c=>c.id===target.id));
 withTemporarySiteGeometry(null,()=>{
  const session=newSession(0,undefined,'floor-plan','small','rescue',structuredClone(site),{enableCivilians:true});
  const start=captureMissionStart(session,'small');
  for(const frame of [result.recorder.frames.at(-1),result.recorder.frames[0],result.recorder.frames.at(-1)]){
   applyReplayFrame(session,frame);
   assert.equal(session.seconds,frame.t);
   assert.deepEqual(session.coverState.map(c=>[c.x,c.y,c.w,c.h]),frame.coverState.map(c=>[c.x,c.y,c.w,c.h]));
   assert.ok(session.civilians.some(c=>c.id===target.id));
  }
  assert.deepEqual(siteForMissionRestart(start),site);
 });
}
console.log('V18_REPLAY_COMPAT '+JSON.stringify({old:oldResult.fingerprint,preserved:preserved.fingerprint,new:revised.fingerprint,oldCover:oldSite.cover.length,newCover:newSite.cover.length,oldFamily:oldSite.planFamily,newFamily:newSite.planFamily}));
