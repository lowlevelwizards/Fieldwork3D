import test from 'node:test';
import assert from 'node:assert/strict';
import {availableFlashOrders,tacticalUiActionAvailability} from '../src/ui/tactical-command-affordances.ts';
import {contextActionChoices} from '../src/ui/context-actions.ts';

const actor=(id,flashCharges,kinds=[])=>({id,flashCharges,plan:kinds.map(kind=>({kind}))});
test('utility allowance respects selected actor, shared allowance, queued orders and undo',()=>{
 const a=actor('a',2),b=actor('b',0);
 assert.equal(availableFlashOrders(2,[a,b],'a'),2);
 assert.equal(availableFlashOrders(2,[a,b],'b'),0);
 assert.equal(availableFlashOrders(2,[a,b],null),0);
 assert.equal(availableFlashOrders(0,[a,b],'a'),0);
 a.plan.push({kind:'flash'});
 assert.equal(availableFlashOrders(2,[a,b],'a'),1);
 b.plan.push({kind:'flash'});
 assert.equal(availableFlashOrders(2,[a,b],'a'),0);
 b.plan.pop();
 a.plan.pop();
 assert.equal(availableFlashOrders(2,[a,b],'a'),2);
 a.plan.push({kind:'move'});
 assert.equal(availableFlashOrders(2,[a,b],'a'),2);
});
test('toolbar and context palette agree on unavailable utility allowance',()=>{
 const remaining=availableFlashOrders(2,[actor('a',0)],'a');
 const toolbar=tacticalUiActionAvailability({phase:'planning',replaying:false,actorHealth:100,
  planCount:0,undoCount:0,redoCount:0,flashRemaining:remaining,targetingArmed:false,activeWatchSelected:false});
 assert.equal(toolbar.flash,false);
 for(const door of [false,true]){
  const action=contextActionChoices({door,node:false,flashRemaining:remaining,posture:'stand',pace:'walk',
    firePolicy:'engage',reserve:1,magazine:1}).find(a=>a.id===(door?'ctxDoorFlash':'ctxFlash'));
  assert.equal(action?.disabled,true);
  assert.match(action?.title??'',/selected operator/i);
 }
});
