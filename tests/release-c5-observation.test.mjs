import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareAnatomyObservation} from '../scripts/verification/c5-compare-observation.mjs';
function fixtures(){
 const q={quaternion:[0,0,0,1],visible:true},segment={...q,localLength:11.25};
 const leg={upper:segment,lower:segment,shoe:q,kneeSeam:0,effectorToShoe:0,pole:{nominalAgreement:1},ankleCuff:null};
 const arm={upper:segment,lower:segment,hand:q};
 const anatomy={root:q,hip:q,chest:q,head:q,weapon:q,legs:[leg,leg],arms:[arm,arm],
  contacts:{resolvedGrip:{supportGap:1,firingGap:2},stockResidual:3},context:{weaponVisible:true}};
 const foot={validity:'valid',phase:'planted',contact:true,ankleGap:0,sole:{minY:0}};
 const f={t:0,cpuMs:1,feet:[foot,foot],legFrames:[{owner:'ordinary'},{owner:'ordinary'}]};
 const base={cases:Array.from({length:13},(_,i)=>({name:'case-'+i,outcomeHash:'o',contactHash:'c',
   diagnostics:[],facing:[],summary:{p50PoseCpuMs:1,p95PoseCpuMs:2,frames:2},frames:[f,{...f,t:1}]}))};
 const observed=structuredClone(base);
 for(const c of observed.cases){
  c.summary.p95PoseCpuMs=4;
  for(const frame of c.frames){frame.cpuMs=3;frame.anatomy=structuredClone(anatomy);}
 }
 return [base,observed];
}
test('C5 QA: adding witnesses and changing CPU wall-time preserves exact observation parity',()=>{
 const [b,a]=fixtures(),cases=compareAnatomyObservation(b,a);
 assert.equal(cases.length,13);assert.equal(cases[0].maxLegLengthError,0);
 assert.equal(cases[0].peakResolvedSupportGrip,1);
 assert.equal(cases[0].largestAdjacentWorldRotationRadians['legs/0/upper'],0);
});
test('C5 QA: physical, scheduled, visual, or diagnostic changes cannot pass observation-only comparison',()=>{
 for(const mutate of [
  a=>a.cases[0].outcomeHash='different',
  a=>a.cases[0].contactHash='different',
  a=>a.cases[0].frames[0].feet[0].ankleGap=1,
  a=>a.cases[0].frames[0].t=.01,
  a=>a.cases[0].diagnostics.push('new'),
  a=>delete a.cases[0].frames[0].anatomy
 ]){
  const [b,a]=fixtures();mutate(a);assert.throws(()=>compareAnatomyObservation(b,a));
 }
});
