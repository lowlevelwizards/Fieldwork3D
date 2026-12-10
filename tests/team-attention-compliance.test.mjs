import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {recruitAndAssignDeploymentMember,acceptContract} from '../src/campaign-state.ts';
import {authoredAttentionHeading} from '../src/breach-order-lifecycle.ts';
import {challengeCompliance} from '../src/breach-ai-morale.ts';
import {suspectMoraleContext} from '../src/breach-suspect-compliance.ts';

test('Recruit & Add is atomic, reaches eight and respects committed deployment',()=>{
 let c={...newDispatchPilotCampaign(503),funds:4000};
 const original=c;
 for(let i=5;i<=8;i++){
  const next=recruitAndAssignDeploymentMember(c);
  assert.equal(next.squadIds.length,i);
  assert.equal(next.operators.length,c.operators.length+1);
  assert.equal(next.squadIds.at(-1),next.operators.at(-1).id);
  c=next;
 }
 assert.equal(original.squadIds.length,4);
 assert.equal(recruitAndAssignDeploymentMember(c),c);
 const active=acceptContract(original,original.contracts.find(k=>k.status==='available').id);
 assert.equal(recruitAndAssignDeploymentMember(active),active);
});
test('Dispatch explicit attention persists at rest, yields to actual danger and LOOK releases on travel',()=>{
 const s={manualCloseout:true,seconds:10};
 const a={side:'blue',p:{x:0,y:0},heading:0,pace:'walk',haltOnContact:false,
  suppression:0,lastHitAt:-100,plan:[],aimInstruction:{mode:'track',point:{x:0,y:30}}};
 assert.equal(authoredAttentionHeading(s,a),Math.PI/2);
 a.suppression=.2;assert.equal(authoredAttentionHeading(s,a),null);a.suppression=0;
 a.aimInstruction={mode:'fixed',angle:1,source:'look'};
 assert.equal(authoredAttentionHeading(s,a),1);
 a.plan=[{kind:'move',p:{x:20,y:0}}];assert.equal(authoredAttentionHeading(s,a),null);
 a.plan=[{kind:'look',p:a.p,aimLabel:'look',facing:2}];assert.equal(authoredAttentionHeading(s,a),2);
 assert.equal(authoredAttentionHeading({...s,manualCloseout:false},a),null);
});
test('Ordinary directed command favors compliance; generic command does not guarantee it',()=>{
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{perceivedPressure:.43,directedCommand:true},'guard'),true);
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{perceivedPressure:.43},'guard'),false);
 assert.equal(challengeCompliance(1,0,0,undefined,undefined,{perceivedPressure:.43,directedCommand:true,nearbyAllies:2},'aggressor'),false);
});
test('Directed command requires the actual speaker, not hidden or unavailable actors',()=>{
 const p={x:0,y:0},target={id:'r',side:'red',p,health:4,awareness:{visualProgress:{},contacts:{}},encounterReadiness:'alert',encounterReactionUntil:0};
 const speaker={id:'b',side:'blue',p:{x:90,y:0},health:4,weaponYaw:Math.PI,aim:0,pace:'walk'};
 const s={operators:[speaker,target],seconds:10};
 assert.equal(suspectMoraleContext(s,target,()=>true,s.operators,speaker).directedCommand,true);
 assert.equal(suspectMoraleContext(s,target,()=>false,s.operators,speaker).directedCommand,false);
 speaker.reload=1;
 assert.equal(suspectMoraleContext(s,target,()=>true,s.operators,speaker).directedCommand,false);
});
