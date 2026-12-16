/** Reconstruct the eleven OPEN movement trajectories from an exact
 * C3 trace artifact without running the entire simulation. Useful for
 * failure-local iteration, never a substitute for actual scene CI.
 * Usage: node --experimental-strip-types scripts/verification/c3-replay-open-trace.mjs onset-lead.json [--control]
 * Control must be run on exact measured onset+lead implementation. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDistanceGait,advanceDistanceGait} from '../../src/breach-distance-gait.ts';
import {classifyContactAnchor} from '../../src/breach-footsteps.ts';
import {gaitFootDiagnostic} from '../../src/breach-gait-geometry.ts';
const cases=JSON.parse(readFileSync(process.argv[2],'utf8')).cases.filter(c=>!c.name.startsWith('hinged'));
assert.equal(cases.length,11);
const control=process.argv.includes('--control');
for(const c of cases){
 const times=c.diagnostics.filter(e=>e.kind==='support').map(e=>e.time);
 assert.equal(times.length,c.frames.length);
 const pivots=new Map(c.facing.map(e=>[Number(e.t.toFixed(6)),e.pivotSide]));
 const events=[],invalid=[],inversions=[],overlaps=[],drift=[];
 const s=createDistanceGait();
 let last=null,prior=null,travel=c.frames[0].motorHeading;
 for(let i=0;i<c.frames.length;i++){
  const f=c.frames[i],time=times[i],pos={x:f.root[0],y:f.root[1]};
  const dist=last?Math.hypot(pos.x-last.root[0],pos.y-last.root[1]):0;
  if(dist>1e-4)travel=Math.atan2(pos.y-last.root[1],pos.x-last.root[0]);
  const side=pivots.get(f.t);
  const feet=advanceDistanceGait(s,{time,position:pos,rootYaw:-f.motorHeading,facingYaw:f.motorHeading,
   travelYaw:travel,speed:last?Math.min(f.velocity,dist/(time-last.time)):0,
   travelPending:f.velocity>12&&f.blocked<.14&&(f.order==='move'||f.order==='pie'),
   turnSide:side?-side:undefined,turning:f.turningError,posture:'stand',injury:0,down:false,gait:'walk',
   blocked:f.blocked>.14,footAllowed:()=>true,footSwingAllowed:()=>true,
   diagnostic:e=>{if(e.kind==='result')events.push({time:e.time,index:e.index,valid:e.valid});}});
  if(feet.some(x=>classifyContactAnchor(pos,x)!=='valid'))invalid.push(time);
  const diag=gaitFootDiagnostic(feet,-s.pelvisYaw);
  if(diag.lateralGap<0)inversions.push(time);
  if(diag.outlineClearance<0)overlaps.push(time);
  if(prior)for(let j=0;j<2;j++)if(prior[j].contact&&feet[j].contact&&
      (prior[j].position.x!==feet[j].position.x||prior[j].position.y!==feet[j].position.y))drift.push(time);
  last={...f,time};prior=feet;
 }
 const expected=c.diagnostics.filter(e=>e.kind==='result').map(e=>({time:e.time,index:e.index,valid:e.valid}));
 if(control){assert.deepEqual(events,expected,c.name+' step-event control');assert.equal(invalid.length,c.summary.sourceInvalidFrames);}
 else {assert.equal(invalid.length,0,c.name+' invalid source');assert.equal(events.filter(e=>!e.valid).length,0,c.name+' rejects');}
 assert.equal(inversions.length,0,c.name+' scheduled inversion');assert.equal(overlaps.length,0,c.name+' overlap');assert.equal(drift.length,0,c.name+' support drift');
 console.log('C3 open replay '+JSON.stringify({name:c.name,control,steps:events.length,invalid:invalid.length,inversions:inversions.length,overlaps:overlaps.length,drift:drift.length,stepEventsEqual:JSON.stringify(events)===JSON.stringify(expected)}));
}
