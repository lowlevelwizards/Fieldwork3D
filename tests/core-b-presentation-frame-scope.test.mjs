import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPresentationFrameScope} from '../src/breach-presentation-frame-scope.ts';

test('overlay consumers share one snapshot per draw, but never across draws',()=>{
 let captures=0,selected='a',session={seconds:0};
 const scope=createPresentationFrameScope(()=>({selected,session,serial:++captures}));
 const first=scope.run(()=>{
  const a=scope.read();
  assert.equal(scope.read(),a);
  selected='b';session={seconds:4};
  assert.equal(scope.read().selected,'a');
  return a;
 });
 assert.equal(captures,1);
 scope.run(()=>{
  const b=scope.read();
  assert.notEqual(b,first);
  assert.equal(b.selected,'b');
  assert.equal(b.session.seconds,4);
 });
 assert.equal(captures,2);
 assert.notEqual(scope.read(),scope.read());
});

test('nested and throwing draws restore outer scope without leaking to next frame',()=>{
 let n=0;
 const scope=createPresentationFrameScope(()=>++n);
 scope.run(()=>{
  assert.equal(scope.read(),1);
  assert.throws(()=>scope.run(()=>{assert.equal(scope.read(),2);throw Error('draw');}));
  assert.equal(scope.read(),1);
 });
 assert.equal(scope.read(),3);
 assert.throws(()=>scope.run(()=>{throw Error('draw');}));
 assert.equal(scope.read(),5);
});
