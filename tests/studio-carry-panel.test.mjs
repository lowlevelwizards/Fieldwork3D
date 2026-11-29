import test from 'node:test';import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {refitStudioCarry} from '../src/studio/carry-panel.ts';
import {fieldQuantity,FIELD_ITEM_IDS} from '../src/equipment-field-inventory.ts';
test('refit preserves stock and other operators; unknown operator is inert',()=>{
 const r=initialRoster(),m=r.members[0],next=refitStudioCarry(r,m.id),n=next.members[0];
 assert.deepEqual(next.members.slice(1),r.members.slice(1));
 assert.deepEqual(n.magazines.map(x=>[x.id,x.rounds]).sort(),m.magazines.map(x=>[x.id,x.rounds]).sort());
 for(const id of FIELD_ITEM_IDS)assert.equal(fieldQuantity(n.loadout.fieldInventory,id),fieldQuantity(m.loadout.fieldInventory,id));
 assert.equal(refitStudioCarry(r,'missing'),r);
});
