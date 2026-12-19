import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

// Primary CI owns change-selected regression and its required nested jobs.
// These additional path-filtered critical families can block when they run;
// specialist evidence remains visible, but isn't a second release gate.
export const RELEASE_BLOCKING_WORKFLOWS=Object.freeze([
 '.github/workflows/ci.yml',
 '.github/workflows/ci-operator-loadout-acceptance.yml',
 '.github/workflows/ci-visual-world-acceptance.yml',
 '.github/workflows/startup-resilience.yml',
 '.github/workflows/tactical-render-recovery.yml'
]);
export function validateReleaseCandidate({pull,main,comparison,runs,expectedHead}){
 assert.equal(pull.state,'open','PR must be open');
 assert.equal(pull.draft,false,'Draft PR is not a release candidate');
 assert.equal(pull.base.ref,'main','Release must target main');
 assert.equal(pull.head.sha,expectedHead,'PR head changed; reconcile and retest');
 assert.equal(pull.base.sha,main,'Main changed; refresh the candidate');
 assert.equal(comparison.behind_by,0,'Reconcile the branch with current main');
 assert.ok(comparison.ahead_by>0,'No release changes');
 assert.equal(pull.mergeable,true,'PR is not confirmed mergeable');
 const newest=new Map();
 for(const run of runs){
  if(run.event!=='pull_request'||run.head_sha!==expectedHead||run.head_branch!==pull.head.ref)continue;
  if(run.pull_requests?.length&&!run.pull_requests.some(pr=>
   pr.number===pull.number&&pr.base?.ref==='main'))continue;
  // GitHub can include @ref in a reusable workflow's path. Compare the
  // exact file, never a display name supplied by an unrelated workflow.
  const path=run.path?.split('@')[0];
  if(!path)continue;
  const key=path;
  const old=newest.get(key);
  if(!old||run.run_number>old.run_number||(run.run_number===old.run_number&&run.run_attempt>old.run_attempt))newest.set(key,run);
 }
 const primary=newest.get(RELEASE_BLOCKING_WORKFLOWS[0]);
 assert.ok(primary?.status==='completed'&&primary.conclusion==='success',
  'Missing successful primary CI for this head');
 const accepted=run=>run.status==='completed'&&['success','skipped','neutral'].includes(run.conclusion);
 const checks=[...newest].filter(([path])=>RELEASE_BLOCKING_WORKFLOWS.includes(path));
 for(const [,run] of checks)assert.ok(accepted(run),run.name+' is '+run.status+'/'+run.conclusion);
 const advisory=[...newest].filter(([path,run])=>
  !RELEASE_BLOCKING_WORKFLOWS.includes(path)&&!accepted(run)).map(([path,run])=>({
   path,name:run.name,status:run.status,conclusion:run.conclusion,url:run.html_url
  }));
 return {main,head:expectedHead,pr:pull.number,validatedRuns:checks.length,advisory};
}
async function main(){
 const {GITHUB_REPOSITORY:repo,GITHUB_TOKEN:token,RELEASE_PR:number,RELEASE_HEAD:expectedHead}=process.env;
 assert.match(number||'',/^[1-9][0-9]*$/);
 assert.match(expectedHead||'',/^[a-f0-9]{40}$/);
 assert.ok(repo&&token,'GitHub repository and token required');
 const api=async path=>{
  const response=await fetch('https://api.github.com/repos/'+repo+'/'+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('GitHub API '+response.status+' '+path);
  return response.json();
 };
 const pull=await api('pulls/'+number),main=(await api('branches/main')).commit.sha;
 assert.equal(pull.head.repo?.full_name?.toLowerCase(),repo.toLowerCase(),'Only same-repository releases are supported');
 const comparison=await api('compare/'+main+'...'+expectedHead);
 const runs=[];
 for(let page=1;page<=100;page++){
  const response=await api('actions/runs?event=pull_request&head_sha='+expectedHead+'&per_page=100&page='+page);
  runs.push(...response.workflow_runs);
  if(response.workflow_runs.length<100)break;
  if(page===100)throw Error('Workflow run pagination limit reached');
 }
 const result=validateReleaseCandidate({pull,main,comparison,runs,expectedHead});
 assert.equal((await api('branches/main')).commit.sha,main,'Main advanced during preflight');
 assert.equal((await api('pulls/'+number)).head.sha,expectedHead,'PR changed during preflight');
 console.log('RELEASE CANDIDATE PASS (read-only): '+JSON.stringify(result));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])await main();
