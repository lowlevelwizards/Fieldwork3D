import test from 'node:test';
import assert from 'node:assert/strict';
import {createA3Session,DEFAULT_A3_CONFIG} from '../src/a3-physicality-scenarios.ts';
import {team,planLook,planMove,toggling,stepSession} from '../src/breach-game.ts';
import {snapshot} from '../src/breach-replay.ts';
import {authoredAttentionHeading} from '../src/breach-order-lifecycle.ts';
import {activateSite} from '../src/breach-core.ts';

for(const manualCloseout of [false,true])test('LOOK retains its ready heading through an ordinary move, mode '+manualCloseout,()=>{
 const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'clear',operators:1,intent:'hold'}),a=team(s)[0];
 try{
  s.manualCloseout=manualCloseout;s.phase='planning';s.started=false;
  assert.ok(planLook(s,a.id,{x:a.p.x,y:a.p.y-80}));toggling(s);
  for(let i=0;i<90;i++)stepSession(s,1/60);
  assert.equal(a.aimInstruction?.source,'look');
  assert.equal(snapshot(s).actors.find(v=>v.id===a.id).aimInstruction?.source,'look');
  assert.notEqual(authoredAttentionHeading(s,a),null);
  assert.equal(authoredAttentionHeading(s,a,true),null);
  s.phase='planning';s.started=false;
  assert.ok(planMove(s,a.id,{x:a.p.x+30,y:a.p.y}));toggling(s);
  for(let i=0;i<10;i++)stepSession(s,1/60);
  assert.equal(a.aimInstruction?.source,'look');
  assert.equal(a.aimInstruction.angle,-Math.PI/2);
  assert.equal(authoredAttentionHeading(s,a),-Math.PI/2);
  assert.ok(a.velocity>0);
 }finally{activateSite(null);}
});
