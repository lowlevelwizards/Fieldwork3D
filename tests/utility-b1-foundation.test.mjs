import test from 'node:test';
import assert from 'node:assert/strict';
import {availableUtilityOrders,availableFlashOrders} from '../src/breach-utility-budget.ts';
import {availableFlashOrders as hudBudget} from '../src/ui/tactical-command-affordances.ts';
import {FIELD_ITEMS} from '../src/equipment-field-inventory.ts';

const actor=(id,flashCharges,orders=[])=>({id,flashCharges,plan:orders.map(kind=>({kind}))});
test('HUD and domain use the identical reservation function',()=>{
 assert.equal(hudBudget,availableFlashOrders);
 const a=actor('a',2,['flash']),b=actor('b',1,['flash']);
 assert.equal(hudBudget(2,[a,b],'a'),0);
 b.plan.pop();
 assert.equal(hudBudget(2,[a,b],'a'),1);
 assert.equal(hudBudget(2,[a,b],'b'),1);
 assert.equal(hudBudget(2,[a,b],'missing'),0);
});
test('generic order budgets do not debit unrelated orders or mutate actor state',()=>{
 const a={...actor('a',2,['flash','move','example']),stock:3};
 const b={...actor('b',1,['example']),stock:2};
 const before=structuredClone([a,b]);
 assert.equal(availableUtilityOrders([a,b],'a','example',x=>x.stock),2);
 assert.equal(availableUtilityOrders([a,b],'a','example',x=>x.stock,3),1);
 assert.equal(availableUtilityOrders([a,b],'a','example',x=>x.stock,1),0);
 assert.equal(availableUtilityOrders([a,b],null,'example',x=>x.stock),0);
 assert.deepEqual([a,b],before);
});
test('foundation never enables incomplete equipment',()=>{
 for(const id of ['smoke','frag','door-charge','chem-light'])assert.equal(FIELD_ITEMS[id].usable,false);
 assert.equal(FIELD_ITEMS.flashbang.usable,true);
});
