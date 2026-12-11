/** CORE A3: orchestrate existing host probes; never substitute host CPU time for device FPS. */
import {spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import os from 'node:os';
export const workloads=Object.freeze([
 {id:'frame-input',script:'scripts/bench-sim-frame-input.mjs',quick:true,args:[]},
 {id:'visibility-candidate',script:'scripts/bench-live-visibility-candidate.mjs',quick:true,args:[]},
 {id:'pose',script:'scripts/bench-operator-pose-pipeline.mjs',quick:true,args:['--quick']},
 {id:'round-lifetime',script:'scripts/bench-breach-round-lifetime.mjs',quick:true,args:['--seconds=5']},
 {id:'simulation',script:'scripts/bench-breach-performance.mjs',args:[]},
 {id:'knowledge',script:'scripts/bench-presentation-knowledge.mjs',args:[]},
 {id:'lighting',script:'scripts/bench-operator-lighting.mjs',args:[]},
 {id:'vfx',script:'scripts/bench-vfx-foundation.mjs',args:[]},
 {id:'npc',script:'scripts/bench-eqa3-16i-npc-cost.mjs',args:[]}
]);
export function workloadPlan(profile){if(!['quick','full'].includes(profile))throw Error('Unknown CORE profile: '+profile);return workloads.filter(w=>profile==='full'||w.quick).map(w=>({...w,args:w.id==='round-lifetime'&&profile==='full'?['--seconds=180']:w.id==='pose'&&profile==='full'?[]:[...w.args]}));}
export function compareManifests(base,candidate){
 if(base.profile!==candidate.profile||JSON.stringify(base.environment)!==JSON.stringify(candidate.environment))throw Error('Unmatched CORE workload environment or profile');
 if(base.workloads.length!==candidate.workloads.length)throw Error('Unmatched CORE workload count');
 for(const [i,a] of base.workloads.entries()){
  const b=candidate.workloads[i];if(a.id!==b.id||a.hash!==b.hash||JSON.stringify(a.args)!==JSON.stringify(b.args)||a.status!==0||b.status!==0||a.error||b.error)throw Error('Unmatched or failed CORE workload: '+a.id);
 }
 return {schema:1,base:base.commit,candidate:candidate.commit,profile:base.profile,matchedWorkloads:base.workloads.map(w=>w.id),note:'Comparable host workload provenance only; timing deltas require retained output review.'};
}
const digest=s=>createHash('sha256').update(s).digest('hex');
const git=(root,...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
export function run({root,out,profile='quick'}){
 root=resolve(root);out=resolve(out);mkdirSync(out,{recursive:true});
 const report={schema:1,commit:git(root,'rev-parse','HEAD'),profile,environment:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model??null},note:'Host CPU diagnostics, not GPU or physical Safari FPS; compare matched commands and source-independent workload hashes.',workloads:[]};
 for(const w of workloadPlan(profile)){
  const script=join(root,w.script),hash=digest(readFileSync(script));
  const result=spawnSync(process.execPath,['--expose-gc','--experimental-strip-types',script,...w.args],{cwd:root,encoding:'utf8',timeout:profile==='quick'?180000:600000,maxBuffer:16*1024*1024});
  writeFileSync(join(out,w.id+'.stdout.txt'),result.stdout??'');writeFileSync(join(out,w.id+'.stderr.txt'),result.stderr??'');
  report.workloads.push({id:w.id,script:w.script,hash,args:w.args,status:result.status,signal:result.signal,error:result.error?.message??null});
  console.log(w.id,result.status===0?'OK':'FAILED',result.error?.message??'');
 }
 writeFileSync(join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');
 if(report.workloads.some(w=>w.status!==0||w.error))throw Error('CORE benchmark failure; see retained logs');
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [profile='quick',root='.',out='artifacts/core-a/benchmarks']=process.argv.slice(2);
 if(profile==='compare'){const a=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8')),b=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8'));const r=compareManifests(a,b);writeFileSync(join(out,'comparison.json'),JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(r));}else run({root,out,profile});
}
