/** Matched CPU workload with exact output parity. Timings are descriptive,
 * not a mobile GPU measurement or a threshold waiver. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {l1BaselineSite} from './audit-l1-lighting-baseline.mjs';
import {newSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {environmentPower} from '../src/equipment-operation-environment.ts';
import {setSiteFixtureSwitch} from '../src/equipment-site-power.ts';
import {localIlluminationField} from '../src/equipment-sight-lighting.ts';
import {fixtureLightingVisuals} from '../src/equipment-lighting-visuals.ts';
if(process.argv[2]==='--compare'){
 const base=JSON.parse(readFileSync(process.argv[3],'utf8')),candidate=JSON.parse(readFileSync(process.argv[4],'utf8'));
 assert.deepEqual(candidate.witness,base.witness,'lighting output parity');
 console.log(JSON.stringify({base:base.timing,candidate:candidate.timing,matched:true},null,2));
}else{
 const workload=()=>{
  const site=l1BaselineSite('compound'),s=newSession(0,undefined,'floor-plan','small','hold',site);
  try{
   s.lightingMode='night';s.sitePower=environmentPower(site,{mode:'night',power:'supplied'});
   const samples=[],ids=Object.keys(s.sitePower.switches);
   let previous=null,visualChanges=0;
   const start=performance.now();
   for(let i=0;i<96;i++){
    s.seconds=i*.125;
    if(i===32||i===64)setSiteFixtureSwitch(s,ids[0],i===64);
    const field=localIlluminationField(s),visuals=fixtureLightingVisuals(s);
    if(visuals!==previous){visualChanges++;previous=visuals;}
    // Round only the comparison output, not production samples.
    samples.push([field.sample(site.rooms[0]),...s.operators.map(a=>field.sample(a.p)),
      ...visuals.fixtures.map(f=>f.intensity)].map(v=>Math.round(v*1e9)/1e9));
   }
   return {ms:performance.now()-start,witness:{samples,visualChanges}};
  }finally{activateSite(null);}
 };
 workload();workload();
 const runs=Array.from({length:7},workload),ms=runs.map(r=>r.ms).sort((a,b)=>a-b);
 for(const run of runs)assert.deepEqual(run.witness,runs[0].witness);
 console.log(JSON.stringify({witness:runs[0].witness,timing:{medianMs:ms[3],maxMs:ms[6],repeats:7,buckets:96}},null,2));
}
