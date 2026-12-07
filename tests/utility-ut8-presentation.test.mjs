import test from 'node:test';
import assert from 'node:assert/strict';
import {presentationCensus} from '../scripts/verification/ut8-presentation-census.mjs';
test('UT8 presentation inventory reports source controls and stable action identities',()=>{
 const c=presentationCensus();
 for(const id of ['rook','play','back','redo','siteSettingsToggle','briefingClose','cancelTarget'])assert.ok(c.staticControls.some(x=>x.id===id),id);
 assert.ok(c.contexts.length>=15);
 for(const row of c.contexts){
  assert.equal(row.count,Object.values(row.counts).reduce((a,b)=>a+b,0),row.id);
  assert.equal(row.count,new Set(row.actions.map(a=>a.id)).size,row.id);
 }
});
test('UT8 context projections preserve distinct depletion and transport semantics',()=>{
 const c=presentationCensus(),row=id=>c.contexts.find(r=>r.id===id);
 assert.equal(row('depleted').disabled,4);
 assert.ok(row('transport').count<row('ordinary').count);
 assert.ok(row('mixed-context-stress').count>row('ordinary').count);
 assert.ok(row('door-wedged').actions.some(a=>a.id==='ctxTool-unwedge'));
 assert.ok(c.limitations.length>=2);
});
