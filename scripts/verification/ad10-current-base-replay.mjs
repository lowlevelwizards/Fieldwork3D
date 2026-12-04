/** Independent current production base compatibility. This does not replace
 * V18's historical release-specific fingerprint assertion. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateSite} from '../../src/breach-site.ts';
import {runStage1Scenario} from '../../tests/fixtures/breach-stage1-contract-runner.mjs';
const base=resolve(process.env.AD10_BASE_DIR??'ad10-before');
const load=p=>import(pathToFileURL(resolve(base,p)).href);
const oldGenerate=(await load('src/breach-site.ts')).generateSite;
const oldRun=(await load('tests/fixtures/breach-stage1-contract-runner.mjs')).runStage1Scenario;
const rows=[];
for(const [seed,mission,scale] of [[27,'rescue','small'],[16,'clear','small'],[21,'intel','small'],[4,'rescue','large']]){
 const context={mission,premise:'routine'},options={vehiclePlacement:false,streetInfrastructure:false};
 const oldSite=oldGenerate(seed,scale,undefined,context,options);
 const control=generateSite(seed,scale,undefined,context,{...options,
  spatialDesign:oldSite.spatialDesign===1,functionalProgram:oldSite.functionalProgram===1,architecturalTransitions:oldSite.architecturalTransitions===1,circulationDesign:oldSite.circulationDesign===1,residentialDesign:oldSite.residentialDesign===1,publicDesign:oldSite.publicDesign===1,industrialDesign:oldSite.industrialDesign===1,wholeZoneFurnishing:oldSite.wholeZoneFurnishing===1,specializedInstallations:false});
 assert.deepEqual(control,oldSite,'exact base site generation drift '+seed);
 const args={mission,intel:'floor-plan',enableCivilians:true,ticks:120,sampleEvery:20,record:true};
 const old=oldRun({...args,site:structuredClone(oldSite)});
 const preserved=runStage1Scenario({...args,site:structuredClone(oldSite)});
 const revised=runStage1Scenario({...args,site:structuredClone(control)});
 assert.equal(preserved.fingerprint,old.fingerprint,'saved-site replay drift '+seed);
 assert.deepEqual(preserved.checkpoints,old.checkpoints);
 assert.equal(revised.fingerprint,old.fingerprint,'architecture-control replay drift '+seed);
 assert.deepEqual(revised.checkpoints,old.checkpoints);
 rows.push({seed,mission,scale,fingerprint:old.fingerprint});
}
console.log('AD10d exact current-base replay',JSON.stringify(rows));
