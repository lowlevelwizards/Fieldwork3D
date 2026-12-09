import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,deploymentPlacements} from '../src/breach-game.ts';
import {captureReplayManifest} from '../src/breach-replay-manifest.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
test('OD9 generated deployment has actual distinct slots, safe staging and recorded identities',()=>{
 for(let n=1;n<=8;n++){
  const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite(),{},n);
  const own=team(s);assert.equal(own.length,n);assert.equal(new Set(own.map(a=>a.id)).size,n);
  const placements=deploymentPlacements(s,'FRONT');assert.equal(placements.length,n);
  for(const a of own){assert.ok(sessionWorldGeometry(s).passable(a.p,8));for(const b of own)if(a!==b)assert.ok(Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y)>=19.99);}
  assert.equal(captureReplayManifest(s).actors.filter(a=>a.side==='blue').length,n);
 }
});
