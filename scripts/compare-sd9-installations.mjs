import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [oldPath,newPath,out]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p,'utf8'));
const before=read(oldPath),after=read(newPath);
assert.equal(before.options.policy,'sd8');assert.equal(after.options.policy,'default');assert.equal(before.attempted,after.attempted);
const base=new Map(before.results.map(r=>[r.id,r]));assert.equal(base.size,before.attempted);
const rows=after.results.map(r=>{
 const old=base.get(r.id);assert.ok(old,'unpaired '+r.id);
 const inspect=x=>{const q=x.installationQuality??[],z=x.wholeZoneQuality??{};
 return {status:x.status,errors:x.audit?.errors??[],hardMobility:x.audit?.designQuality?.hardMobilityIssues??0,modern:x.installationPolicy===true,
 groups:q.length,complete:q.filter(g=>g.completePrimary).length,coordinated:q.filter(g=>g.coordinatedWetOrKitchen).length,
 blockedAccess:q.reduce((n,g)=>n+(g.blockedAccess??0),0),seamSpanning:q.reduce((n,g)=>n+(g.seamSpanning??0),0),
 anchors:q.reduce((n,g)=>n+g.anchors,0),related:q.reduce((n,g)=>n+g.related,0),wallSupported:q.reduce((n,g)=>n+g.wallSupported,0),
 missing:z.missing??0,blocked:z.blocked??0,duplicates:z.duplicates??0,generationMs:x.generationMs,
 fragmentedKitchen:(x.programIssues??[]).some(i=>i.code==='fragmented-role'&&i.role==='kitchen')};};
 return {id:r.id,before:inspect(old),after:inspect(r)};
});
const total=k=>{const count=p=>rows.filter(r=>p(r[k])).length,sum=f=>rows.reduce((n,r)=>n+r[k][f],0);
 const times=rows.map(r=>r[k].generationMs).filter(Number.isFinite).sort((a,b)=>a-b);
 return {exceptions:count(x=>x.status!=='ok'),criticalErrors:count(x=>x.errors.length),hardMobilityMaps:count(x=>x.hardMobility>0),modernMaps:count(x=>x.modern),fragmentedKitchenMaps:count(x=>x.fragmentedKitchen),
 ...Object.fromEntries(['groups','complete','coordinated','blockedAccess','seamSpanning','anchors','related','wallSupported','missing','blocked','duplicates'].map(f=>[f,sum(f)])),p95GenerationMs:times[Math.max(0,Math.ceil(times.length*.95)-1)]};};
const totals={before:total('before'),after:total('after')};writeFileSync(out,JSON.stringify({totals,rows},null,2)+'\n');console.log('SD9 paired comparison',JSON.stringify(totals));
assert.equal(totals.after.exceptions,0,'generation/audit failure');assert.ok(totals.after.criticalErrors<=totals.before.criticalErrors,'critical audit regression');
assert.ok(totals.after.modernMaps>=Math.floor(after.attempted*.9),'installation policy fallback exceeds 10%');
assert.ok(totals.after.fragmentedKitchenMaps<=totals.before.fragmentedKitchenMaps,'kitchen continuity regression');
