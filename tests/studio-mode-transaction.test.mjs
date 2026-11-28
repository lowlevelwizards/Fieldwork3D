import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioModeTransaction} from '../src/studio/mode-transaction.ts';
function fixture(){
 let state={funds:100,stock:2,operators:[{id:'a',item:'old'},{id:'b',item:'old'}]},allowed=true,saves=0,refresh=0,fail=false;
 const tx=createStudioModeTransaction({read:()=>state,allowed:()=>allowed,publish:s=>{state=s;},persist:()=>{saves++;return !fail;},onCommitted:()=>refresh++});
 const edit=s=>({...s,funds:s.funds-10,stock:s.stock-1,operators:s.operators.map(o=>o.id==='a'?{...o,item:'new'}:o)});
 return {tx,edit,read:()=>state,external:()=>{state={...state,funds:95};},lock:()=>allowed=false,fail:()=>fail=true,stats:()=>({saves,refresh})};
}
test('stage and undo/redo are detached; one explicit save publishes authority result',()=>{
 const f=fixture(),before=f.read();
 assert.deepEqual(f.tx.stage('equip',f.edit),{ok:true,changed:true});
 assert.equal(f.read(),before);assert.equal(f.tx.read().funds,90);assert.equal(f.tx.undo(),true);
 assert.equal(f.tx.dirty,false);assert.equal(f.tx.redo(),true);
 assert.deepEqual(f.tx.commit(),{ok:true,changed:true});
 assert.equal(f.read().funds,90);assert.deepEqual(f.read().operators[1],before.operators[1]);
 assert.deepEqual(f.stats(),{saves:1,refresh:1});assert.equal(f.tx.dirty,false);
 assert.deepEqual(f.tx.commit(),{ok:true,changed:false});assert.deepEqual(f.stats(),{saves:1,refresh:1});
});
test('locked or externally changed state rejects both draft edits and commit',()=>{
 const f=fixture();f.tx.stage('equip',f.edit);f.external();
 assert.equal(f.tx.commit().ok,false);assert.equal(f.tx.stage('equip',f.edit).ok,false);
 assert.equal(f.read().funds,95);assert.deepEqual(f.stats(),{saves:0,refresh:0});
 assert.equal(f.tx.reload(),true);assert.equal(f.tx.dirty,false);f.lock();assert.equal(f.tx.stage('equip',f.edit).ok,false);
});
test('failed persistence restores exact prior live state while retaining editable draft',()=>{
 const f=fixture(),before=f.read();f.tx.stage('equip',f.edit);f.fail();
 assert.equal(f.tx.commit().ok,false);assert.equal(f.read(),before);assert.equal(f.tx.dirty,true);
 assert.equal(f.tx.read().funds,90);assert.deepEqual(f.stats(),{saves:1,refresh:0});
 f.tx.dispose();assert.equal(f.tx.commit().ok,false);
});
test('invalid and throwing transforms do not publish or create history',()=>{
 const f=fixture();assert.equal(f.tx.stage('invalid',()=>null).ok,false);
 assert.equal(f.tx.stage('throws',()=>{throw Error('invalid');}).ok,false);
 assert.equal(f.tx.undo(),false);assert.equal(f.tx.dirty,false);
});
