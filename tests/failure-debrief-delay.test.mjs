import test from 'node:test';
import assert from 'node:assert/strict';
import {createFailureDebriefDelay} from '../src/breach-failure-debrief-delay.ts';

function fixture(){
 let session={phase:'lost',started:true},replaying=false,visible=true;
 const phases=[],timers=new Map();let next=0,ready=0;
 const delay=createFailureDebriefDelay({
  getSession:()=>session,isReplaying:()=>replaying,isSquadLost:s=>!!s.squadLost,
  canShowDebrief:()=>visible,showPhase:p=>phases.push(p),onReady:()=>ready++,
  schedule:(fn,ms)=>{const id=++next;timers.set(id,{fn,ms});return id;},
  cancel:id=>timers.delete(id)
 });
 return {delay,phases,timers,get session(){return session;},
  replace:s=>{session=s;},replay:()=>{replaying=true;},
  hide:()=>{visible=false;},get ready(){return ready;},
  fire:()=>{const entries=[...timers.values()];timers.clear();entries.forEach(t=>t.fn());}};
}
test('squad loss waits four seconds before displaying the debrief',()=>{
 const f=fixture();f.session.squadLost=true;
 f.delay.observePhase('lost');
 assert.deepEqual(f.phases,[]);
 assert.equal([...f.timers.values()][0].ms,4000);
 f.fire();assert.deepEqual(f.phases,['lost']);assert.equal(f.ready,1);
});
test('other outcomes show immediately and cancel pending presentation',()=>{
 const f=fixture();f.session.squadLost=true;f.delay.observePhase('lost');
 f.delay.observePhase('won');assert.equal(f.timers.size,0);
 assert.deepEqual(f.phases,['won']);
 f.session.squadLost=false;f.delay.observePhase('lost');
 assert.deepEqual(f.phases,['won','lost']);
});
test('stale, replayed or hidden sessions never open a debrief',()=>{
 for(const change of [f=>f.replace({phase:'lost'}),f=>f.replay(),f=>f.hide()]){
  const f=fixture();f.session.squadLost=true;f.delay.observePhase('lost');
  change(f);f.fire();assert.deepEqual(f.phases,[]);assert.equal(f.ready,0);
 }
});
