import test from 'node:test';
import assert from 'node:assert/strict';
import {CADENCE_GROUP_WINDOW,followupSeconds} from '../src/breach-firing-cadence.ts';

const base={base:.33,range:28,optimalRange:165,mode:'point',platform:'carbine',
 handling:.88,recoilControl:.88,recoil:.08,stability:.76,burstCount:1,moving:false,enemy:false};
const space=overrides=>followupSeconds({...base,...overrides});

test('close-range skill buys a shorter opening gap, recoil ends the group',()=>{
 assert.ok(space({})<space({handling:.4,recoilControl:.4}));
 assert.ok(space({})<space({recoil:.24}));
 assert.ok(space({})<space({moving:true}));
 assert.ok(space({recoil:.55})>CADENCE_GROUP_WINDOW);
 assert.ok(space({burstCount:5})>CADENCE_GROUP_WINDOW);
 assert.ok(space({enemy:true})>space({}));
});
test('medium controlled pairs, distant singles and shotgun tempo stay distinct',()=>{
 const middle={range:105,mode:'ads',stability:.82};
 const far={...middle,range:235};
 assert.ok(space(middle)<space(far));
 assert.ok(space({...middle,burstCount:2})>CADENCE_GROUP_WINDOW);
 assert.ok(space({platform:'shotgun',base:.70})>=.70);
 assert.ok(space({platform:'pistol',burstCount:3})>CADENCE_GROUP_WINDOW);
});
