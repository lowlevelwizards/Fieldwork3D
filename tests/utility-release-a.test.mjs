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

import {operationalFieldItems,futureFieldItems,fieldItemEligible,fieldIssueLimit} from '../src/ui/utility-preparation.ts';
import {recoveryAdviceFor} from '../src/ui/recovery-guidance.ts';
import {classifyExecutionNotice} from '../src/ui/execution-feedback.ts';
test('preparation distinguishes operational, reserved and archived inventory',()=>{
 assert.deepEqual(operationalFieldItems(),['flashbang','wedge','smoke','frag','door-charge','chem-light']);
 assert.deepEqual(futureFieldItems(),[]);
 assert.equal(fieldItemEligible('wedge','utility-none'),false);
 assert.equal(fieldItemEligible('wedge','utility-wedge'),true);
 assert.equal(fieldItemEligible('flashbang','utility-none'),true);
 assert.equal(fieldItemEligible('smoke','utility-none'),true);
});
test('both preparation editors use total flash reservations and unissued wedge stock',()=>{
 assert.equal(fieldIssueLimit('flashbang',2,{maxFlash:2}),2);
 assert.equal(fieldIssueLimit('flashbang',2,{maxFlash:0}),0);
 assert.equal(fieldIssueLimit('wedge',2,{maxWedges:1}),3);
 assert.equal(fieldIssueLimit('wedge',2,{maxWedges:0}),2);
 assert.equal(fieldIssueLimit('wedge',3,{maxWedges:9}),4);
});
test('unavailable utility feedback is distinct from target rejection',()=>{
 for(const message of ['FLASH UNAVAILABLE','NO UNQUEUED FLASH ALLOWANCE','NO FLASH GRENADES REMAINING']){
  assert.equal(classifyExecutionNotice(message).severity,'warning');
  assert.equal(recoveryAdviceFor(message)?.title,'FLASH UNAVAILABLE');
 }
 assert.equal(recoveryAdviceFor('FLASH TARGET BLOCKED / OUT OF RANGE')?.title,'THROW NOT POSSIBLE');
});
test('empty wedge stock disables placement without hiding removal',()=>{
 const base={door:true,node:false,flashRemaining:0,posture:'stand',pace:'walk',
  firePolicy:'engage',reserve:1,magazine:1,wedgesRemaining:0};
 assert.equal(contextActionChoices({...base,availableTools:['wedge']}).find(a=>a.id==='ctxTool-wedge')?.disabled,true);
 assert.equal(contextActionChoices({...base,availableTools:['unwedge']}).find(a=>a.id==='ctxTool-unwedge')?.disabled,false);
});
