import test from 'node:test';
import assert from 'node:assert/strict';
import {compareLoadoutProbes} from '../scripts/verification/ut8-loadout-comparisons.mjs';
const row=(profile,kg,mobility,phase='running')=>({seed:11,mission:'clear',actualArchetype:'house',profile,report:{
 issued:[{id:'rook',burden:{kg},mobility}],pending:[{id:'rook',health:4,orders:[]}],
 phase,mission:'clear',ticks:60,orders:[],outcomeCounts:{completed:0,'casualty-associated-removal':1},issues:[],
 actorSecondsByState:{moving:1,waiting:0},receipts:[],accountability:null}});
test('matched loadout comparison retains cleared-but-uncompleted and unfinished outcomes',()=>{
 const x=compareLoadoutProbes([row('light',12,.98),row('standard',16,.93),row('loaded',20,.88),row('shield',28,.76)]);
 assert.equal(x.pairs.length,1);assert.equal(x.incomplete.length,0);
 const [a,b,c,d]=x.pairs[0].rows;
 assert.equal(d.completed,0);assert.equal(d.casualtyAssociated,1);
 assert.equal(x.pairs[0].relativeToStandard[2].kg,12);
 assert.equal(x.pairs[0].relativeToStandard[2].sameTerminalOutcome,false);
 assert.equal(a.extracted,null);
});
test('missing matched profiles stay incomplete and duplicates fail closed',()=>{
 const a=row('standard',16,.93);
 assert.equal(compareLoadoutProbes([a]).pairs.length,0);
 assert.deepEqual(compareLoadoutProbes([a]).incomplete[0].available,['standard']);
 assert.throws(()=>compareLoadoutProbes([a,a]),/Duplicate profile/);
});
