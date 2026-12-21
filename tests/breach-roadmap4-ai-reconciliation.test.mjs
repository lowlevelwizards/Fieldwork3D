import test from 'node:test';
import assert from 'node:assert/strict';
import {addObservation} from '../src/breach-awareness.ts';
import {newSession} from '../src/breach-game.ts';
import {reconcileEnemyIntent,reconcileEnemyPosture}
 from '../src/breach-ai-reconciliation.ts';
test('no-contact AI intent never manufactures unobserved target locations',()=>{
 const s=newSession();const enemy=s.operators.find(a=>a.side==='red');
 assert.ok(enemy);
 enemy.contact=null;enemy.heard=null;
 reconcileEnemyIntent(s,enemy,0);
 assert.equal(enemy.contact,null);assert.equal(enemy.heard,null);
 const before=enemy.posture;
 reconcileEnemyPosture(s,enemy,[]);
 assert.ok(['crouch','stand'].includes(enemy.posture));
 assert.ok(['crouch','stand'].includes(before));
});

test('a useful belief does not overwrite or erase a committed defensive focus',()=>{
 const s=newSession();const enemy=s.operators.find(a=>a.side==='red');
 assert.ok(enemy);
 s.seconds=30;
 const estimate={x:140,y:140},contact={x:160,y:140};
 assert.ok(addObservation(enemy.awareness,{id:'recent-seen',observerId:enemy.id,
  source:'visual',at:s.seconds-1,estimate,uncertainty:1,subjectId:'rook'}));
 enemy.lastNoiseAt=0;
 for(const alert of ['cover','retreat']){
  Object.assign(enemy,{alert,contact,heard:contact,contacted:true});
  reconcileEnemyIntent(s,enemy,0);
  assert.equal(enemy.contact,contact);
  assert.equal(enemy.heard,contact);
  assert.equal(enemy.contacted,true);
 }
 enemy.alert='idle';
 reconcileEnemyIntent(s,enemy,0);
 assert.deepEqual(enemy.contact,estimate);
});
