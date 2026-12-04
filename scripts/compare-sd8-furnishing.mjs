import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [oldPath,newPath,out]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p,'utf8'));
const before=read(oldPath),after=read(newPath);
assert.equal(before.options.policy,'sd7');assert.equal(after.options.policy,'default');assert.equal(before.attempted,after.attempted);
const base=new Map(before.results.map(r=>[r.id,r]));assert.equal(base.size,before.attempted);
const rows=after.results.map(r=>{
 const old=base.get(r.id);assert.ok(old,'unpaired '+r.id);
 const inspect=x=>{const q=x.wholeZoneQuality??{zones:[],missing:0,blocked:0,duplicates:0};
 return {status:x.status,errors:x.audit?.errors??[],hardMobility:x.audit?.designQuality?.hardMobilityIssues??0,modern:x.wholeZonePolicy===true,
 zones:q.zones.length,incompleteZones:q.zones.filter(z=>z.missing.length).length,missing:q.missing,blocked:q.blocked,duplicates:q.duplicates,
 objects:q.zones.reduce((n,z)=>n+z.objects,0),generationMs:x.generationMs,occupancy:q.zones.map(z=>z.occupancy),
 fragmentedKitchen:(x.programIssues??[]).some(i=>i.code==='fragmented-role'&&i.role==='kitchen')};};
 return {id:r.id,before:inspect(old),after:inspect(r)};
});
const total=k=>{const count=p=>rows.filter(r=>p(r[k])).length,sum=f=>rows.reduce((n,r)=>n+r[k][f],0);
 const times=rows.map(r=>r[k].generationMs).filter(Number.isFinite).sort((a,b)=>a-b);
 const p95=times[Math.max(0,Math.ceil(times.length*.95)-1)];
 return {exceptions:count(x=>x.status!=='ok'),criticalErrors:count(x=>x.errors.length),hardMobilityMaps:count(x=>x.hardMobility>0),modernMaps:count(x=>x.modern),fragmentedKitchenMaps:count(x=>x.fragmentedKitchen),
 ...Object.fromEntries(['zones','incompleteZones','missing','blocked','duplicates','objects'].map(f=>[f,sum(f)])),p95GenerationMs:p95};};
const totals={before:total('before'),after:total('after')};writeFileSync(out,JSON.stringify({totals,rows},null,2)+'\n');console.log('SD8 paired comparison',JSON.stringify(totals));
assert.equal(totals.after.exceptions,0,'generation/audit failure');assert.ok(totals.after.criticalErrors<=totals.before.criticalErrors,'critical audit regression');
assert.ok(totals.after.modernMaps>=Math.floor(after.attempted*.9),'whole-zone policy fallback exceeds 10%');
assert.ok(totals.after.fragmentedKitchenMaps<=totals.before.fragmentedKitchenMaps,'kitchen continuity regression');
