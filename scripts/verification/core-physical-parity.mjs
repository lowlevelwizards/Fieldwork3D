/** CORE A9 diagnostic only: exact-base physical truth, never a waiver of strict gates. */
import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const cohorts=[
 {id:'historical88',sites:11,args:['11','2700','--progress','--route-quality','--d329-cancellation-door-witness']},
 {id:'fresh176',sites:22,args:['22','2700','--d318-fresh22','--progress','--route-quality','--d329-cancellation-door-witness']}
];
const fields=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]??null]));
export function physicalTruth(report,sites){
 assert.equal(report.ticks,2700,'changed fixed simulation ticks');
 assert.equal(report.rows.length,sites,'changed site count');
 let bodies=0;
 const rows=report.rows.map(row=>{
  assert.equal(row.modes.length,2,'changed mode count');
  return {...fields(row,['seed','archetype','scale']),modes:row.modes.map(mode=>{
   assert.equal(mode.operators.length,4,'changed actor count');bodies+=4;
   return {...fields(mode,['mode','accepted','complete','successful','arrivals','orderCancelledEvents','endDoorStates','d329CancelDoorWitness']),
    operators:mode.operators.map(op=>fields(op,['id','arrived','outcome','failedOrders','lastFailedOrder','remainingOrders','position','goal','start','remaining','lastBlocker','blockedSeconds','waitSeconds','retries','stallEpisodes','motorPause','orderIssue','activeOrderDetails']))};
  })};
 });
 assert.equal(bodies,sites*8);
 return {ticks:report.ticks,rows,summary:fields(report.summary,['physicalArrivals','physicalCompletedFour','completedFour','successfulFour','terminallyCancelledOrders','cancelledOperators','cancelledAndNotArrived','arrivedDespiteCancellation','physicallyPendingOperators','unreachedDrainedOperators','exceptions','invalidPositions','corruptedPlans','physicsStepViolations','unboundedManeuverAttempts','retries','stallEpisodes']),progress:fields(report.progressSummary??{},['suspectedLoops']),routes:fields(report.routeQualitySummary??{},['searches'])};
}
export function failingTests(output){
 return [...output.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1]).sort();
}
const script='scripts/audit-r7-squad-execution.mjs';
const testFiles=['tests/release-d3-16b-fixed-goal-feedback.test.mjs','tests/tactical-integration-14-execution-feedback.test.mjs'];
const hash=(root,p)=>createHash('sha256').update(readFileSync(join(root,p))).digest('hex');
const git=root=>execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
function run(root,args){const result=spawnSync(process.execPath,['--experimental-strip-types',...args],{cwd:root,encoding:'utf8',timeout:300000,maxBuffer:32*1024*1024});if(result.error)throw result.error;return result;}
export function compare(base,candidate,out){
 mkdirSync(out,{recursive:true});
 const report={schema:1,base:git(base),candidate:git(candidate),cohorts:[],focusedTests:null,diagnosticOnly:true};
 const problems=[];
 for(const c of cohorts){
  assert.equal(hash(base,script),hash(candidate,script),'physical audit script changed; compare same workload');
  const snapshots=[];
  for(const [label,root] of [['base',base],['candidate',candidate]]){
   const r=run(root,[script,...c.args]);
   writeFileSync(join(out,label+'-'+c.id+'.json'),r.stdout??'');writeFileSync(join(out,label+'-'+c.id+'.stderr.txt'),r.stderr??'');
   assert.equal(r.status,0,'physical diagnostic execution failed: '+label+' '+c.id);
   snapshots.push(physicalTruth(JSON.parse(r.stdout),c.sites));
  }
  let same=true;try{assert.deepEqual(snapshots[1],snapshots[0]);}catch(e){same=false;problems.push(c.id+' physical truth differs');writeFileSync(join(out,c.id+'-difference.txt'),String(e));}
  report.cohorts.push({id:c.id,actors:c.sites*8,same,base:snapshots[0].summary,candidate:snapshots[1].summary});
 }
 const testResults=[];
 for(const p of testFiles)assert.equal(hash(base,p),hash(candidate,p),'focused historical test changed: '+p);
 for(const [label,root] of [['base',base],['candidate',candidate]]){
  const r=run(root,['--test','--test-reporter=tap',...testFiles]);
  writeFileSync(join(out,label+'-focused.tap'),r.stdout??'');writeFileSync(join(out,label+'-focused.stderr.txt'),r.stderr??'');
  const failures=failingTests(r.stdout??'');if(r.status!==0&&(!failures.length||r.signal))problems.push(label+' focused test process failed without attributable assertions');
  testResults.push({status:r.status,failures});
 }
 report.focusedTests={base:testResults[0],candidate:testResults[1],same:JSON.stringify(testResults[0])===JSON.stringify(testResults[1])};
 if(!report.focusedTests.same)problems.push('focused historical test outcome differs');
 report.problems=problems;
 writeFileSync(join(out,'physical-comparison.json'),JSON.stringify(report,null,2)+'\n');console.log('CORE physical comparison '+JSON.stringify(report));
 if(problems.length)throw Error(problems.join('; '));
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const [base,candidate,out]=process.argv.slice(2);if(!base||!candidate||!out)throw Error('Usage: core-physical-parity.mjs BASE CANDIDATE OUT');compare(resolve(base),resolve(candidate),resolve(out));}
