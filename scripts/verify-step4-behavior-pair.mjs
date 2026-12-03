/** Step 4: paired physical starts and repeatable behavior; no historical golden is repinned. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [base,candidate,repeat]=process.argv.slice(2,5).map(p=>JSON.parse(readFileSync(p,'utf8')));
const key=r=>[r.seed,r.mission,r.entry].join('/');
const indexed=x=>new Map(x.records.map(r=>[key(r),r]));
const old=indexed(base),next=indexed(candidate),again=indexed(repeat);
assert.ok(old.size>=12,'paired coverage');
assert.equal(next.size,old.size);assert.equal(again.size,next.size);
const physical=x=>x.initialHostiles.map(({id,p,role,health})=>({id,p,role,health}));
for(const [id,a] of old){
 const b=next.get(id),c=again.get(id);assert.ok(b&&c,id);
 assert.deepEqual(physical(b),physical(a),id+' physical population');
 for(const field of ['initialCivilians','initialSquadPosition','doorAuthored'])
  assert.deepEqual(b[field],a[field],id+' '+field);
 for(const field of ['initialHostiles','fingerprint','firstContact','actualShots','phase','duration','roomOrderAccepted'])
  assert.deepEqual(b[field],c[field],id+' repeat '+field);
 assert.deepEqual(b.violations,[]);assert.deepEqual(c.violations,[]);
 if(a.doorOpensAt!==null)assert.notEqual(b.doorOpensAt,null,id+' newly blocked authored door');
 if(a.roomOrderAccepted&&!a.doorAuthored)assert.ok(b.roomOrderAccepted,id+' lost authored room route');
}
for(const data of [base,candidate,repeat])assert.equal(data.summary.exceptions,0);
const report={cases:old.size,changed:[...old].filter(([id,r])=>next.get(id).fingerprint!==r.fingerprint).length,
 physicalStartParity:true,repeatParity:true,base:base.summary,candidate:candidate.summary};
console.log('STEP4 BEHAVIOR PAIRED',JSON.stringify(report));
if(process.argv[5])writeFileSync(process.argv[5],JSON.stringify(report,null,2)+'\n');
