/** Offline/CI-only isolated trial runner. Never writes to the shipping checkout.
 * Each variant starts with the exact known contact checkpoint, and copies
 * only named source changes from the recorded rejected combined experiment.
 * All 13 real simulation cases and unchanged C3 acceptance rules apply. */
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync,symlinkSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
const root=process.cwd(),out=resolve(process.argv[2]??'artifacts/c3-isolation');
mkdirSync(out,{recursive:true});
const stable='80bd2eeb59818aad3e361388575acee9c961f13b',trial='737109d6eab90f9a682cf2a50056624bfc1e2135',c2='588e399bd5b4f2f93ba4e2a880e391cce052b336';
const timing=['src/breach-hybrid-contact.ts','src/breach-distance-gait.ts'];
const cadence=['src/breach-hybrid-step-planner.ts'];
const lead=['src/breach-hybrid-landing.ts'];
const paths=[...timing,...cadence,...lead];
const variants=[
 {name:'control',files:[]},
 {name:'onset-only',files:timing},
 {name:'cadence-only',files:cadence},
 {name:'onset-cadence',files:[...timing,...cadence]},
 {name:'onset-lead',files:[...timing,...lead]},
 // Test only the bounded next-support reserve on the best isolated combination.
 ...[.38,.42,.45,.51,.54,.57].map(cap=>({name:'onset-lead-cap-'+cap,files:[...timing,...lead],cap})),
 ...[.60,.65,.85,.90].map(factor=>({name:'onset-lead-factor-'+factor,files:[...timing,...lead],factor})),
 ...[.025,.055,.07].map(onset=>({name:'onset-lead-yaw-'+onset,files:[...timing,...lead],onset}))
];
const scratch=mkdtempSync(join(tmpdir(),'c3-isolation-'));
const baseDir=join(scratch,'c2'),workDir=join(scratch,'candidate');
const git=(args,cwd=root)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024});
const run=(args,cwd,log,allowQualityFailure=false)=>{
 const p=spawnSync(process.execPath,args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024});
 writeFileSync(log,(p.stdout??'')+'\n'+(p.stderr??''));
 if(p.error)throw p.error;
 assert.ok(p.status===0||allowQualityFailure&&p.status===1,'process failed: '+log);
 return p.status;
};
const trace=(dir,file)=>run(['--experimental-strip-types','scripts/verification/c0-locomotion-baseline.mjs',...(dir===baseDir?[]:['--c3']),'--out',file],dir,file+'.log');
const summary=[];
try{
 git(['worktree','add','--detach',baseDir,c2]);
 git(['worktree','add','--detach',workDir,stable]);
 for(const dir of [baseDir,workDir])symlinkSync(join(root,'node_modules'),join(dir,'node_modules'),'dir');
 const baseline=join(out,'c2.json');trace(baseDir,baseline);
 for(const variant of variants){
  for(const path of paths)writeFileSync(join(workDir,path),git(['show',(variant.files.includes(path)?trial:stable)+':'+path]));
  if(variant.cap!==undefined||variant.factor!==undefined){
   const p=join(workDir,lead[0]);let code=readFileSync(p,'utf8');
   assert.ok(code.includes('horizontalLegReach()*.48,input.speed*(d.unload+d.swing)*.75'));
   code=code.replace('horizontalLegReach()*.48,input.speed*(d.unload+d.swing)*.75',
     'horizontalLegReach()*'+(variant.cap??.48)+',input.speed*(d.unload+d.swing)*'+(variant.factor??.75));
   writeFileSync(p,code);
  }
  if(variant.onset!==undefined){
   const p=join(workDir,timing[0]);let code=readFileSync(p,'utf8');
   assert.ok(code.includes('headingDelta>.04'));
   writeFileSync(p,code.replace('headingDelta>.04','headingDelta>'+variant.onset));
  }
  const file=join(out,variant.name+'.json'),report=join(out,variant.name+'-comparison.json');
  trace(workDir,file);
  const status=run([join(root,'scripts/verification/c3-compare-stepping.mjs'),baseline,file,report],root,report+'.log',true);
  const comparison=JSON.parse(readFileSync(report,'utf8'));
  assert.equal(comparison.allPhysicalOutcomesIdentical,true);
  assert.equal(status===0,comparison.failures.length===0);
  const result={...variant,pass:status===0,failures:comparison.failures,invalidWindows:comparison.invalidWindows.map(({name,windows})=>({name,windows:windows.map(w=>({start:w.start,end:w.end,samples:w.samples}))})),
   cases:comparison.rows.map(row=>({name:row.name,invalid:row.after.sourceInvalidFrames,inverted:row.after.displayedAnkleCrossFrames,
    kneeInverted:row.after.displayedKneeCrossFrames,rejected:row.after.rejectedSteps,overlap:row.after.scheduledBootOverlapFrames,
    drift:row.after.supportIdentityDriftFrames,steps:row.after.acceptedSteps,settle:row.after.terminalCoherentStanceAt}))};
  summary.push(result);
  console.log('C3 isolation result '+JSON.stringify(result));
  writeFileSync(join(out,'summary.json'),JSON.stringify({stable,trial,c2,summary},null,2)+'\n');
 }
 const control=summary[0];
 assert.equal(control.cases.find(c=>c.name==='corner-reversal').invalid,2,'stable control mismatch');
 assert.equal(control.cases.find(c=>c.name==='corner-reversal-mirrored').invalid,7,'stable mirror control mismatch');
}finally{
 for(const dir of [baseDir,workDir])try{git(['worktree','remove','--force',dir]);}catch{}
 rmSync(scratch,{recursive:true,force:true});
}
