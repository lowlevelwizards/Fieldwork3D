import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioRosterDraft} from '../src/studio/roster-draft.ts';
const roster=()=>({version:1,members:[{id:'rook',gear:{head:'none'},weapon:'a'},{id:'moss',gear:{head:'none'},weapon:'b'}]});
const change=(d,id,head)=>d.change(id,r=>{r.members.find(m=>m.id===id).gear.head=head;return r;});
test('shared chronological history restores exact operator equipment and weapon snapshots',()=>{
 const original=roster(),d=createStudioRosterDraft(original);
 assert.equal(change(d,'rook','ach'),'changed');assert.equal(d.change('moss',r=>{r.members[1].weapon='c';return r;}),'changed');
 assert.equal(d.undoOperator,'moss');assert.equal(d.undo(),true);assert.equal(d.read().members[1].weapon,'b');assert.equal(d.read().members[0].gear.head,'ach');
 assert.equal(d.undo(),true);assert.equal(d.dirty,false);assert.deepEqual(d.read(),original);assert.equal(d.redoOperator,'rook');assert.equal(d.redo(),true);assert.equal(d.redo(),true);assert.equal(d.read().members[1].weapon,'c');assert.equal(d.revision,6);
});
test('clone isolation, rejected cross-operator edits and no-op changes do not corrupt history',()=>{
 const original=roster(),d=createStudioRosterDraft(original);original.members[0].gear.head='external';const copy=d.read();copy.members[0].gear.head='external';
 assert.equal(d.read().members[0].gear.head,'none');assert.equal(change(d,'rook','none'),'unchanged');assert.equal(change(d,'unknown','ach'),'rejected');
 assert.equal(d.change('rook',r=>{r.members[1].weapon='bad';return r;}),'rejected');assert.equal(d.change('rook',r=>{r.members.reverse();return r;}),'rejected');
 assert.equal(d.change('rook',r=>{r.version=2;return r;}),'rejected');assert.equal(d.change('rook',()=>{throw Error('fixture');}),'rejected');assert.equal(d.revision,0);assert.equal(d.undo(),false);
});
test('history is bounded; new edits invalidate redo; reset restores full baseline',()=>{
 const d=createStudioRosterDraft(roster(),2);change(d,'rook','a');change(d,'rook','b');change(d,'rook','c');d.undo();d.undo();assert.equal(d.undo(),false);assert.equal(d.read().members[0].gear.head,'a');
 change(d,'moss','new');assert.equal(d.redo(),false);assert.equal(d.reset(),true);assert.equal(d.dirty,false);assert.equal(d.undo(),false);assert.equal(d.redo(),false);assert.deepEqual(d.read(),roster());
});
test('nested mutation and undo cannot reenter a transaction',()=>{
 const d=createStudioRosterDraft(roster());change(d,'rook','ach');
 assert.equal(d.change('moss',r=>{assert.equal(d.undo(),false);assert.equal(change(d,'rook','bad'),'rejected');r.members[1].weapon='c';return r;}),'changed');assert.equal(d.read().members[0].gear.head,'ach');
});
