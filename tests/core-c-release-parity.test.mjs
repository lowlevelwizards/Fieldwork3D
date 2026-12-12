import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePhysicalForensics} from '../scripts/verification/core-c-physical-forensics.mjs';
const base=()=>({
 ticks:2700,corpus:'fixture',archivedSiteProvenance:null,
 counts:{arrived:1,pending:1},
 summary:{exceptions:0,invalidPositions:0,corruptedPlans:0,physicsStepViolations:0,
  unboundedManeuverAttempts:0,arrivedDespiteCancellation:0,physicallyPendingOperators:1,
  unreachedDrainedOperators:0,stallEpisodes:2,retries:3,acceptedFour:1,completedFour:0,
  physicalArrivals:1,physicalCompletedFour:0,successfulFour:0},
 progress:{suspectedLoops:0,sustainedStill:0},route:{searches:100},
 rows:[{id:'test/entry/rook',site:'house',goal:{x:10,y:10},outcome:'arrived',
  remainingOrders:0,failedOrders:0},{id:'test/entry/ash',site:'house',goal:{x:20,y:20},
  outcome:'pending',remainingOrders:1,failedOrders:0}]
});
test('CORE C exact-main comparison accepts inherited unchanged failures, not worsening',()=>{
 const b=base(),c=structuredClone(b);
 assert.deepEqual(comparePhysicalForensics(b,c).regressions,[]);
 c.route.searches=101;
 assert.deepEqual(comparePhysicalForensics(b,c).regressions,[{metric:'routeSearches',before:100,after:101}]);
});
test('CORE C detects masked failure even when aggregate position-arrival count is unchanged',()=>{
 const b=base(),c=structuredClone(b);
 c.rows[0].outcome='arrived-after-cancellation';c.rows[0].failedOrders=1;
 c.summary.arrivedDespiteCancellation=1;
 const r=comparePhysicalForensics(b,c);
 assert.equal(r.lostArrivals.length,1);
 assert.ok(r.regressions.some(x=>x.metric==='arrivedDespiteCancellation'));
 assert.ok(r.regressions.some(x=>x.metric==='failedOrders'));
});
test('CORE C accepts real recovered arrival; refuses changed authored goal',()=>{
 const b=base(),c=structuredClone(b);
 c.rows[1].outcome='arrived';c.rows[1].remainingOrders=0;
 c.summary.physicalArrivals=2;c.summary.physicallyPendingOperators=0;
 const r=comparePhysicalForensics(b,c);
 assert.equal(r.gainedArrivals.length,1);assert.deepEqual(r.regressions,[]);
 c.rows[1].goal.x++;
 assert.throws(()=>comparePhysicalForensics(b,c),/changed authored physical workload/);
});
