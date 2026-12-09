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

import {planGroupOrder,groupMembers} from '../src/breach-group-orders.ts';
import {recommendedDeploymentStrength,deploymentFlashReservation} from '../src/campaign-deployment-readiness.ts';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
test('OD-A group authoring scopes are explicit and preserve other plans',()=>{
 const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite(),{},8);
 assert.equal(groupMembers(s,'alpha').length,4);assert.equal(groupMembers(s,'bravo').length,4);
 assert.equal(planGroupOrder(s,'bravo','wait'),true);
 assert.ok(groupMembers(s,'alpha').every(a=>a.plan.length===0));
 assert.ok(groupMembers(s,'bravo').every(a=>a.plan.at(-1).kind==='wait'));
 assert.equal(planGroupOrder(s,'alpha','sync'),true);
 const codes=groupMembers(s,'alpha').map(a=>a.plan.at(-1).syncCode);
 assert.equal(new Set(codes).size,1);assert.ok(groupMembers(s,'bravo').every(a=>a.plan.length===1));
 s.phase='running';assert.equal(planGroupOrder(s,'all','reload'),false);
});
test('OD-A disclosed strength recommendation is advisory and stock shortfall is explicit',()=>{
 assert.equal(recommendedDeploymentStrength({scale:'small',risk:1,kind:'clear'}),2);
 assert.equal(recommendedDeploymentStrength({scale:'expanded',risk:3,kind:'rescue'}),7);
 const c=newDispatchPilotCampaign(503);
 const q=deploymentFlashReservation({...c,supplies:{...c.supplies,flash:0}});
 assert.equal(q.shortfall,q.requested);assert.equal(q.available,0);
});
