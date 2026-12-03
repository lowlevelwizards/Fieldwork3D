import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [oldPath,newPath,out]=process.argv.slice(2);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const before=read(oldPath),after=read(newPath);
assert.equal(before.options.policy,'sd2');assert.equal(after.options.policy,'default');
assert.equal(before.attempted,after.attempted);
const base=new Map(before.results.map(r=>[r.id,r]));
assert.equal(base.size,before.attempted);assert.equal(after.results.length,after.attempted);
const rows=after.results.map(r=>{
 const old=base.get(r.id);assert.ok(old,'unpaired seed '+r.id);
 const inspect=x=>({status:x.status,errors:x.audit?.errors??[],
  hardMobility:x.audit?.designQuality?.hardMobilityIssues??0,
  incompleteZones:x.audit?.incompleteZones?.length??0,
  missingWorkflow:x.audit?.missingWorkflowLinks?.length??0,
  boundaryCounts:x.boundaryCounts??{},alignedCounters:x.alignedCounters??0,
  generationMs:x.generationMs,
  fragmentedKitchen:(x.programIssues??[]).some(i=>i.code==='fragmented-role'&&i.role==='kitchen')});
 return {id:r.id,before:inspect(old),after:inspect(r)};
});
const count=(key,fn)=>rows.filter(r=>fn(r[key])).length;
const totals=Object.fromEntries(['before','after'].map(k=>[k,{
 exceptions:count(k,x=>x.status!=='ok'),gameplayErrors:count(k,x=>x.errors.length),
 hardMobility:count(k,x=>x.hardMobility>0),incompleteZones:count(k,x=>x.incompleteZones>0),
 missingWorkflow:count(k,x=>x.missingWorkflow>0),fragmentedKitchen:count(k,x=>x.fragmentedKitchen),
 alignedCounters:rows.reduce((s,r)=>s+r[k].alignedCounters,0),
 boundaryCounts:rows.reduce((s,r)=>{for(const [kind,n] of Object.entries(r[k].boundaryCounts))s[kind]=(s[kind]??0)+n;return s;},{})
}]));
const report={totals,rows};
writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('SD3 paired comparison',JSON.stringify(totals));
assert.equal(totals.after.exceptions,0,'generation/audit failure');
assert.ok(totals.after.gameplayErrors<=totals.before.gameplayErrors,'new critical audit errors');
assert.ok(totals.after.fragmentedKitchen<=totals.before.fragmentedKitchen,'SD2 kitchen continuity regression');
