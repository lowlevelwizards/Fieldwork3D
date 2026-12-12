/** CORE 0: source-backed revenue envelope, NOT a playable campaign simulation.
 * Run: node --experimental-strip-types scripts/audit-campaign-progression-economy.mjs
 * No purchases, calendar penalties, grants, recoveries, or overhead. All cases
 * are hypothetically band 0 or the career ceiling before settlement.
 * These are synthetic reports, not observations of player behavior.
 */
import assert from 'node:assert/strict';
import {initialDispatchDepartment,advanceDispatchDepartment} from '../src/dispatch-department.ts';
import {DISPATCH_PATROL_START,DISPATCH_CAREER_MILESTONES} from '../src/dispatch-career-profile.ts';
import {CAREER_CASE_BANDS,careerCaseBandForSuccess} from '../src/dispatch-career-case-band.ts';
import {CAREER_EQUIPMENT_LADDER} from '../src/dispatch-career-equipment.ts';

const checkpoints=[10,25,50,100];
const scenarios={
 cleanA:i=>({success:true,grade:'A',casualties:0,injured:0,near:0}),
 goodB:i=>({success:true,grade:'B',casualties:0,injured:0,near:0}),
 mixed:i=>({success:i%4!==0,grade:i%4===0?'D':'B',casualties:i%4===0?1:0,injured:i%8===0?1:0,near:0}),
 struggling:i=>({success:i%2!==0,grade:i%2===0?'D':'C',casualties:i%2===0?1:0,injured:i%4===0?1:0,near:i%4===0?1:0})
};
const entries=CAREER_EQUIPMENT_LADDER.filter(r=>r.at>0).map(r=>({
 at:r.at,count:(r.equipment?.length??0)+(r.weapons?.length??0)+(r.sidearms?.length??0)+(r.attachments?.length??0)+(r.field?.length??0)+(r.nvg?.length??0)+Number(!!r.shield)
}));
const result={entries,authorizationEntries:entries.reduce((n,r)=>n+r.count,0),scenarios:{}};
for(const [name,scenario] of Object.entries(scenarios)){
 let state=initialDispatchDepartment(),fundsFloor=DISPATCH_PATROL_START.funds,fundsCeiling=fundsFloor,first85=null,first100=null;
 const rows=[];
 for(let i=1;i<=100;i++){
  const r=scenario(i),band=careerCaseBandForSuccess(state.successful);
  const cycle=advanceDispatchDepartment(state,{outcome:r.success?'success':'failure',objective:r.success,grade:r.grade,
   casualties:Array.from({length:r.casualties},(_,n)=>'officer-'+n),
   dispatchForce:{version:1,blueCivilianInjured:r.injured,blueCivilianDown:0,blueCivilianNearMisses:r.near,challenges:0,refusals:0,surrenders:0}});
  state=cycle.state;
  if(r.success){fundsFloor+=CAREER_CASE_BANDS[0].reward;fundsCeiling+=CAREER_CASE_BANDS[band].reward;}
  fundsFloor+=cycle.receipt.operatingSupport;fundsCeiling+=cycle.receipt.operatingSupport;
  if(state.standing>=85&&first85===null)first85=i;
  if(state.standing===100&&first100===null)first100=i;
  if(checkpoints.includes(i))rows.push({operations:i,successes:state.successful,standing:state.standing,
   milestones:DISPATCH_CAREER_MILESTONES.filter(m=>m.successful<=state.successful).length,fundsFloor,fundsCeiling});
 }
 result.scenarios[name]={first85,first100,rows};
}
assert.equal(result.authorizationEntries,76,'CORE 0 snapshot: update explicitly when replacing legacy ladder');
assert.equal(result.scenarios.cleanA.first100,6);
assert.equal(result.scenarios.goodB.first100,7);
assert.equal(result.scenarios.struggling.rows[2].milestones,12);
assert.equal(result.scenarios.struggling.rows[2].standing,1);
console.log(JSON.stringify(result,null,2));
