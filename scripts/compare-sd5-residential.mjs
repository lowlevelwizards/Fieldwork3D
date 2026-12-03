import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [oldPath,newPath,out]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p,'utf8'));
const before=read(oldPath),after=read(newPath);
assert.equal(before.options.policy,'sd4');assert.equal(after.options.policy,'default');
assert.equal(before.attempted,after.attempted);
const base=new Map(before.results.map(r=>[r.id,r]));assert.equal(base.size,before.attempted);
const rows=after.results.map(r=>{
 const old=base.get(r.id);assert.ok(old,'unpaired seed '+r.id);
 const inspect=x=>{
  const homes=x.residentialQuality?.households??[],zones=homes.flatMap(h=>h.zones);
  return {status:x.status,errors:x.audit?.errors??[],hardMobility:x.audit?.designQuality?.hardMobilityIssues??0,
   incompleteZones:x.audit?.incompleteZones?.length??0,households:homes.length,
   incompleteHomes:homes.filter(h=>h.missingFunctions.length||h.kitchenSpaces>1||h.zones.some(z=>z.missing.length||z.blocked.length)).length,
   fragmentedKitchens:homes.filter(h=>h.kitchenSpaces>1).length,
   missingBeds:zones.filter(z=>z.role==='bedroom'&&z.missing.includes('bed')).length,
   incompleteKitchens:zones.filter(z=>z.role==='kitchen'&&z.missing.length).length,
   incompleteBathrooms:zones.filter(z=>z.role==='bathroom'&&z.missing.length).length,
   blockedWorkingFaces:zones.reduce((n,z)=>n+z.blocked.length,0),duplicateKitchenGroups:zones.filter(z=>z.duplicate.length).length,
   relatedCompositions:zones.filter(z=>z.related).length,generationMs:x.generationMs};
 };
 return {id:r.id,before:inspect(old),after:inspect(r)};
});
const total=k=>{const count=p=>rows.filter(r=>p(r[k])).length,sum=f=>rows.reduce((n,r)=>n+r[k][f],0);
 return {exceptions:count(x=>x.status!=='ok'),criticalErrors:count(x=>x.errors.length),
 hardMobilityMaps:count(x=>x.hardMobility>0),incompleteZoneMaps:count(x=>x.incompleteZones>0),
 ...Object.fromEntries(['households','incompleteHomes','fragmentedKitchens','missingBeds','incompleteKitchens','incompleteBathrooms','blockedWorkingFaces','duplicateKitchenGroups','relatedCompositions'].map(f=>[f,sum(f)]))};};
const totals={before:total('before'),after:total('after')};
writeFileSync(out,JSON.stringify({totals,rows},null,2)+'\n');console.log('SD5 paired comparison',JSON.stringify(totals));
assert.equal(totals.after.exceptions,0,'generation/audit failure');
assert.ok(totals.after.criticalErrors<=totals.before.criticalErrors,'critical audit regression');
assert.ok(totals.after.fragmentedKitchens<=totals.before.fragmentedKitchens,'household kitchen fragmentation regression');
