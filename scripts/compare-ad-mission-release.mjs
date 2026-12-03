/** New architecture is an intentional fresh-world change. Do not relax
 * saved-site/control parity; separately require every new mission to be valid
 * and prevent additional blocked approaches/flows in the exact mission corpus. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [a,b,dest]=process.argv.slice(2);
const base=JSON.parse(readFileSync(a,'utf8')),head=JSON.parse(readFileSync(b,'utf8'));
for(const d of [base,head]){
 assert.equal(d.rows.length,15);assert.equal(d.summary.invalid,0);assert.equal(d.summary.semanticInvalid,0);
}
const rows=base.rows.map((r,i)=>{
 const n=head.rows[i];
 assert.equal(n.seed,r.seed);assert.equal(n.mission,r.mission);assert.equal(n.archetype,r.archetype);
 return {seed:r.seed,mission:r.mission,objectiveChanged:JSON.stringify(r.objective)!==JSON.stringify(n.objective),
  populationChanged:JSON.stringify(r.hostiles)!==JSON.stringify(n.hostiles)||JSON.stringify(r.civilians)!==JSON.stringify(n.civilians),
  baseBlocked:r.blockedRoutes,headBlocked:n.blockedRoutes};
});
const added=rows.filter(r=>r.headBlocked>r.baseBlocked);
const report={rows,added};console.log('AD current-base modern mission comparison',JSON.stringify(report));
if(dest)writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
assert.equal(added.length,0,'new architectural missions must not add blocked routes');
