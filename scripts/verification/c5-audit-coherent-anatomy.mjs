import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
let frames=0,rolled=0,partial=0,transported=0,unloading=0,swinging=0,landing=0;
for(const c of report.cases)for(const f of c.frames)for(const leg of f.legFrames){
 const a=leg.anatomicalFrame;
 if(!a)continue;
 frames++;
 assert.equal(leg.owner,'ordinary',c.name);
 assert.ok(a.soleRollFraction===null||Number.isFinite(a.soleRollFraction)&&a.soleRollFraction>=0&&a.soleRollFraction<=1,c.name);
 assert.ok(leg.hip.every(Number.isFinite)&&leg.ankle.every(Number.isFinite),c.name);
 if(a.kneeTransported)transported++;
 if(a.soleRollFraction>0)rolled++;
 if(a.soleRollFraction>0&&a.soleRollFraction<1)partial++;
 if(leg.phase==='unloading')unloading++;
 if(leg.phase==='swinging')swinging++;
 if(leg.phase==='landing')landing++;
}
assert.ok(frames>0&&transported>0&&rolled>0,'missing tactical anatomical evidence');
assert.ok(unloading>0&&swinging>0&&landing>0,'missing phase coverage');
console.log(JSON.stringify({frames,transported,rolled,partial,unloading,swinging,landing}));
