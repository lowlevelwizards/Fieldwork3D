import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [oldPath,newPath,out]=process.argv.slice(2),read=p=>JSON.parse(readFileSync(p,'utf8'));
const before=read(oldPath),after=read(newPath);
assert.equal(before.options.policy,'sd3');assert.equal(after.options.policy,'default');
assert.equal(before.attempted,after.attempted);
const base=new Map(before.results.map(r=>[r.id,r]));
assert.equal(base.size,before.attempted);assert.equal(after.results.length,after.attempted);
const rows=after.results.map(r=>{
 const old=base.get(r.id);assert.ok(old,'unpaired seed '+r.id);
 const inspect=x=>({status:x.status,errors:x.audit?.errors??[],
 hardMobility:x.audit?.designQuality?.hardMobilityIssues??0,
 incompleteZones:x.audit?.incompleteZones?.length??0,
 missingWorkflow:x.audit?.missingWorkflowLinks?.length??0,
 fragmentedKitchen:(x.programIssues??[]).some(i=>i.code==='fragmented-role'&&i.role==='kitchen'),
 privateThrough:x.circulationTopology?.privateThroughRooms??[],
 blockedPassages:x.walkingPassages?.issues?.filter(i=>['blocked-flow','blocked-approach','pinched-threshold'].includes(i.kind))??[],
 journeys:x.scopedJourneys??{legs:[],attempted:0,completed:0},
 gateCount:x.gateCount??0,
 gateHard:x.audit?.mobilityQuality?.issues?.filter(i=>i.doorId==='PROPERTY-GATE'&&['blocked-flow','blocked-approach','pinched-threshold'].includes(i.kind)).length??0,
 generationMs:x.generationMs});
 return {id:r.id,before:inspect(old),after:inspect(r)};
});
const count=(k,p)=>rows.filter(r=>p(r[k])).length,sum=(k,p)=>rows.reduce((s,r)=>s+p(r[k]),0);
const totals=Object.fromEntries(['before','after'].map(k=>[k,{
 exceptions:count(k,x=>x.status!=='ok'),gameplayErrors:count(k,x=>x.errors.length),
 hardMobility:count(k,x=>x.hardMobility>0),incompleteZones:count(k,x=>x.incompleteZones>0),
 missingWorkflow:count(k,x=>x.missingWorkflow>0),fragmentedKitchen:count(k,x=>x.fragmentedKitchen),
 privateThroughMaps:count(k,x=>x.privateThrough.length>0),blockedPassageMaps:count(k,x=>x.blockedPassages.length>0),
 attemptedLegs:sum(k,x=>x.journeys.attempted),completedLegs:sum(k,x=>x.journeys.completed),
 privateTransitMaps:count(k,x=>x.journeys.legs.some(l=>l.privateTransit?.length)),
 foreignTransitMaps:count(k,x=>x.journeys.legs.some(l=>l.foreignTransit?.length)),
 budgetExhaustedMaps:count(k,x=>x.journeys.budgetExhausted),
 gates:sum(k,x=>x.gateCount),gateHardMaps:count(k,x=>x.gateHard>0)
}]));
writeFileSync(out,JSON.stringify({totals,rows},null,2)+'\n');
console.log('SD4 paired comparison',JSON.stringify(totals));
assert.equal(totals.after.exceptions,0,'generation/audit failure');
assert.ok(totals.after.gameplayErrors<=totals.before.gameplayErrors,'new critical audit errors');
assert.ok(totals.after.fragmentedKitchen<=totals.before.fragmentedKitchen,'kitchen continuity regression');
