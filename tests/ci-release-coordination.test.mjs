import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {RELEASE_BLOCKING_WORKFLOWS,validateReleaseCandidate} from '../scripts/verification/ci-release-coordination.mjs';
const primary={name:'CI',workflow_id:1,path:'.github/workflows/ci.yml',event:'pull_request',head_sha:'head',head_branch:'art/pack',run_number:2,run_attempt:1,status:'completed',conclusion:'success'};
const good={main:'base',expectedHead:'head',comparison:{behind_by:0,ahead_by:1},pull:{number:1,state:'open',draft:false,base:{ref:'main',sha:'base'},head:{sha:'head',ref:'art/pack'},mergeable:true},runs:[primary]};
test('release gate accepts exact head with successful latest CI and maintains a concrete workflow list',()=>{
 assert.equal(validateReleaseCandidate(good).validatedRuns,1);
 assert.equal(RELEASE_BLOCKING_WORKFLOWS[0],primary.path);
 assert.equal(new Set(RELEASE_BLOCKING_WORKFLOWS).size,RELEASE_BLOCKING_WORKFLOWS.length);
 for(const path of RELEASE_BLOCKING_WORKFLOWS)assert.ok(existsSync(path),path);
});
test('release gate still refuses stale heads, drafts, conflicts, missing or failed primary CI',()=>{
 for(const bad of [
  {...good,expectedHead:'other'},
  {...good,main:'other'},
  {...good,comparison:{behind_by:1,ahead_by:2}},
  {...good,pull:{...good.pull,draft:true}},
  {...good,pull:{...good.pull,mergeable:false}},
  {...good,runs:[]},
  {...good,runs:[{...primary,status:'queued',conclusion:null}]},
  {...good,runs:[primary,{...primary,run_number:3,conclusion:'failure'}]}
 ])assert.throws(()=>validateReleaseCandidate(bad));
});
test('relevant critical specialist runs must finish green, but advisory failures are surfaced without blocking',()=>{
 const advisory={...primary,path:'.github/workflows/d3-13f-route-witness.yml',workflow_id:3,
  name:'Historical trace',status:'completed',conclusion:'failure'};
 const relevant={...primary,path:RELEASE_BLOCKING_WORKFLOWS[1],workflow_id:2,name:'Loadout'};
 for(const [status,conclusion] of [['queued',null],['completed','failure'],['completed','cancelled']]){
  assert.throws(()=>validateReleaseCandidate({...good,runs:[primary,advisory,{...relevant,status,conclusion}]}),/Loadout is/);
 }
 const result=validateReleaseCandidate({...good,runs:[primary,advisory,relevant]});
 assert.equal(result.validatedRuns,2);
 assert.equal(result.advisory[0].name,'Historical trace');
 assert.equal(result.advisory[0].conclusion,'failure');
});
test('old attempts, other pull requests and former stack targets do not replace current evidence',()=>{
 const old={...primary,run_number:1,conclusion:'failure'};
 const sibling={...primary,run_number:3,conclusion:'failure',pull_requests:[{number:2,base:{ref:'main'}}]};
 const stacked={...primary,run_number:4,conclusion:'failure',pull_requests:[{number:1,base:{ref:'feature/base'}}]};
 const result=validateReleaseCandidate({...good,runs:[old,primary,sibling,stacked]});
 assert.equal(result.validatedRuns,1);
 assert.throws(()=>validateReleaseCandidate({...good,runs:[sibling,stacked]}),/Missing successful primary CI/);
});
