import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [oldPath,newPath,out]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p,'utf8'));
const before=read(oldPath),after=read(newPath);
assert.equal(before.options.policy,'sd6');assert.equal(after.options.policy,'default');assert.equal(before.attempted,after.attempted);
const base=new Map(before.results.map(r=>[r.id,r]));assert.equal(base.size,before.attempted);
const rows=after.results.map(r=>{
 const old=base.get(r.id);assert.ok(old,'unpaired '+r.id);
 const inspect=x=>{
  const q=x.industrialQuality??{groups:[],lanes:[],workflows:[],usableWorkCells:0};
  return {status:x.status,errors:x.audit?.errors??[],hardMobility:x.audit?.designQuality?.hardMobilityIssues??0,modern:x.industrialPolicy===true,
   groups:q.groups.length,incompleteGroups:q.groups.filter(g=>g.missing.length).length,usableWorkCells:q.usableWorkCells,
   blockedWorkingFaces:q.groups.reduce((n,g)=>n+g.blocked.length,0),relatedGroups:q.groups.filter(g=>g.related).length,
   accessLanes:q.lanes.length,blockedAccessLanes:q.lanes.filter(l=>l.blocked).length,missingWorkflows:q.workflows.filter(w=>!w.connected).length,
   lifts:q.groups.reduce((n,g)=>n+g.primary.filter(id=>id==='vehicle-lift').length,0),generationMs:x.generationMs};
 };return {id:r.id,before:inspect(old),after:inspect(r)};
});
const total=k=>{const count=p=>rows.filter(r=>p(r[k])).length,sum=f=>rows.reduce((n,r)=>n+r[k][f],0);
 return {exceptions:count(x=>x.status!=='ok'),criticalErrors:count(x=>x.errors.length),hardMobilityMaps:count(x=>x.hardMobility>0),modernMaps:count(x=>x.modern),
 ...Object.fromEntries(['groups','incompleteGroups','usableWorkCells','blockedWorkingFaces','relatedGroups','accessLanes','blockedAccessLanes','missingWorkflows','lifts'].map(f=>[f,sum(f)]))};};
const totals={before:total('before'),after:total('after')};
writeFileSync(out,JSON.stringify({totals,rows},null,2)+'\n');console.log('SD7 paired comparison',JSON.stringify(totals));
assert.equal(totals.after.exceptions,0,'generation/audit failure');assert.ok(totals.after.criticalErrors<=totals.before.criticalErrors,'critical audit regression');
assert.ok(totals.after.modernMaps>=Math.floor(after.attempted*.9),'industrial policy fallback exceeds 10%');
assert.ok(totals.after.blockedAccessLanes<=totals.before.blockedAccessLanes,'industrial access regression');
