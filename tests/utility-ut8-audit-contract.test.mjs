import test from 'node:test';
import assert from 'node:assert/strict';
import {actorWitness,compareOrderWitness,newEvidence,percentiles} from '../scripts/verification/ut8-audit-evidence.mjs';
import {featureCensus} from '../scripts/verification/ut8-feature-census.mjs';
import {FIELD_ITEM_IDS} from '../src/equipment-field-inventory.ts';
import {EQUIPMENT_CATALOG} from '../src/equipment-catalog.ts';
const node={id:7,kind:'move',p:{x:100,y:0}};
const actor=(extra={})=>({id:'rook',p:{x:0,y:0},health:4,activeNode:7,plan:[node],completedOrders:0,failedOrders:0,...extra});
test('UT8 queue drain is not physical arrival',()=>{
 const before=actorWitness(actor());
 const failed=actorWitness(actor({plan:[],failedOrders:1,lastFailedOrder:{id:7,reason:'blocked'}}));
 assert.equal(compareOrderWitness(before,failed).events[0].outcome,'failed');
 assert.equal(compareOrderWitness(before,actorWitness(actor({plan:[],completedOrders:1}))).events[0].outcome,'completed-unreached');
 assert.equal(compareOrderWitness(before,actorWitness(actor({plan:[],completedOrders:1,p:{x:100,y:0}}))).events[0].outcome,'completed');
 assert.equal(compareOrderWitness(before,actorWitness(actor({plan:[]}))).events[0].outcome,'unattributed-removal');
});
test('UT8 pending queues and multiple retirements cannot invent action success',()=>{
 const before=actorWitness(actor({plan:[node,{...node,id:8}]}));
 assert.equal(compareOrderWitness(before,before).events.length,0);
 const after=actorWitness(actor({plan:[],completedOrders:2}));
 assert.ok(compareOrderWitness(before,after).events.every(x=>x.outcome==='unattributed-removal'));
});
test('UT8 state time has actor-second denominator and rejected attempts are separate',()=>{
 const e=newEvidence(),a=actorWitness(actor());
 e.attempt('move','rook',false);
 e.sample({before:[a],after:[a],statuses:[{kind:'waiting',reason:'traffic'}],ms:1,at:1/60,mission:'secure',phase:'running'});
 const out=e.finish();assert.equal(out.actorSecondsByState.waiting,1/60);
 assert.equal(out.attempts[0].accepted,false);assert.equal(out.orders.length,0);
 assert.deepEqual(percentiles([]),{count:0,p50:null,p95:null,max:null});
});
test('UT8 source census covers catalog and declared field items, no missing order owners',()=>{
 const c=featureCensus();
 assert.deepEqual(c.catalog.map(x=>x.id).sort(),Object.keys(EQUIPMENT_CATALOG).sort());
 assert.deepEqual(c.fields.map(x=>x.id).sort(),[...FIELD_ITEM_IDS].sort());
 assert.ok(c.orders.every(x=>x.owner));assert.ok(c.interactions.every(x=>x.owner));
 assert.equal(c.fields.find(x=>x.id==='zip-tie').usable,false);
 assert.ok(c.commands.includes('ctxFlash'));assert.ok(c.commands.includes('ctxShield'));
});

test('UT8 casualty-associated retirement is distinct from completion, explicit failure and unexplained loss',()=>{
 const before=actorWitness(actor());
 const down=actorWitness(actor({health:0,plan:[]}));
 const delta=compareOrderWitness(before,down);
 assert.equal(delta.events[0].outcome,'casualty-associated-removal');
 assert.equal(delta.unattributed,false);
 assert.equal(delta.completed,0);
 assert.equal(delta.failed,0);
 const alreadyDown=compareOrderWitness({...before,health:0},down);
 assert.equal(alreadyDown.events[0].outcome,'unattributed-removal');
});
test('UT8 separates live idle from downed actor time and records terminal stage even without a tick',()=>{
 const e=newEvidence(),a=actorWitness(actor());
 e.sample({before:[a],after:[a],statuses:[{kind:'idle',reason:'down'},{kind:'idle',reason:'idle'}],ms:20,at:1/60,mission:'secure',phase:'running'});
 e.stage(1/60,'done','won');
 const out=e.finish();
 assert.equal(out.downActorSeconds,1/60);
 assert.equal(out.liveActorSeconds,1/60);
 assert.equal(out.actorSecondsByState.idle,1/60);
 assert.equal(out.stageTransitions.at(-1).phase,'won');
 assert.equal(out.slowSteps.length,1);
});
