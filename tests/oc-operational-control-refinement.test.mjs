import test from 'node:test';
import assert from 'node:assert/strict';
import {partitionContextActions,projectPersonActionSurface} from '../src/ui/context-action-presentation.ts';
import {suspectHandoverCare,handoverCareWarning} from '../src/dispatch-handover-care.ts';
import {sceneSecurityAssessment,requestIndividualExtraction,commitIndividualExtractions} from '../src/breach-operation-outcomes.ts';
import {assessOperation} from '../src/breach-operations.ts';
test('OC permanent commands never move into More in a dense context',()=>{
 const ids=['ctxTreat','ctxDoor','ctxLook','ctxWatch','ctxWait','ctxRestrainSuspect','ctxFollowCivilian','ctxFlash'];
 const actions=ids.map(id=>({id,label:id,group:'primary'}));
 for(const width of [4,5,6]){
  const {primary,more}=partitionContextActions(actions,width);
  assert.deepEqual(primary.slice(0,3).map(a=>a.id),['ctxLook','ctxWatch','ctxWait']);
  assert.deepEqual([...primary,...more].map(a=>a.id).sort(),ids.slice().sort());
  assert.ok(primary.length+(more.length?1:0)<=width);
 }
});
test('OC critical and incapacitated suspects enter medical custody, never impossible restraint warning',()=>{
 const suspect={id:'s',side:'red',health:0,downedAt:1,restrained:false,injuryStage:3,medical:{bloodLoss:1,wounds:[{bleeding:1,stabilized:false}]}};
 const receipt=suspectHandoverCare([suspect])[0];
 assert.equal(receipt.custody,'medical');assert.equal(receipt.condition,'critical');
 assert.match(handoverCareWarning([suspect]),/urgent care/);
 assert.doesNotMatch(handoverCareWarning([suspect]),/not restrained/);
 suspect.medical.wounds[0].stabilized=true;
 assert.equal(suspectHandoverCare([suspect])[0].custody,'medical');
 suspect.health=1;
 assert.match(handoverCareWarning([suspect]),/not restrained/);
});
test('OC survey depends on observed floor, not briefing room disclosure',()=>{
 const s={seconds:20,operators:[],known:new Map(),intel:{rooms:new Set(['r'])},seenGround:new Set(),site:{rooms:[{id:'r',x:0,y:0,w:40,h:40},{id:'hidden',x:100,y:100,w:40,h:40}]}};
 assert.deepEqual(sceneSecurityAssessment(s),{knownThreat:false,surveyed:false});
 for(const x of [10,20,30])for(const y of [10,20,30])s.seenGround.add('micro:'+Math.floor(x/10)+','+Math.floor(y/10));
 assert.deepEqual(sceneSecurityAssessment(s),{knownThreat:false,surveyed:true});
 s.known.set('unresolved',{at:19,p:{x:50,y:50},status:'heard'});
 assert.equal(sceneSecurityAssessment(s).knownThreat,true);
 s.seconds=30;assert.equal(sceneSecurityAssessment(s).knownThreat,false);
});
test('OC last individual exit closes as withdrawal, but partial departure does not',()=>{
 const actor=id=>({id,side:'blue',health:4,p:{x:0,y:0},plan:[],path:[],carryingId:null});
 const s={started:true,phase:'planning',scenario:{extract:{x:0,y:0}},operators:[actor('rook'),actor('moss')]};
 assert.equal(requestIndividualExtraction(s,'rook'),true);
 s.phase='running';assert.equal(commitIndividualExtractions(s).length,1);assert.notEqual(s.withdrawalRequested,true);
 s.phase='planning';assert.equal(requestIndividualExtraction(s,'moss'),true);
 s.phase='running';assert.equal(commitIndividualExtractions(s).length,1);assert.equal(s.withdrawalRequested,true);
});
test('OC unresolved threats reduce Dispatch grade after score cap',()=>{
 const facts={kind:'rescue',outcome:'success',elapsed:45,casualties:0,teamSize:4,shots:0,hits:0,objective:true,extracted:1,handover:true,dispatch:true};
 const good=assessOperation(facts,true),bad=assessOperation({...facts,handoverUnresolvedThreats:2},true);
 assert.equal(good.score-bad.score,20);
 assert.ok(bad.scoreComponents.some(c=>c.label==='INCOMPLETE SCENE SECURITY'&&c.amount===-20));
});

import {resolveTacticalPick} from '../src/ui/tactical-target-resolver.ts';
test('OC repeated taps cycle only overlapping directly visible people',()=>{
 const a={kind:'person',personId:'a',distancePx:2,corePx:20};
 const b={kind:'person',personId:'b',distancePx:3,corePx:20};
 const remote={kind:'person',personId:'remote',distancePx:16,corePx:20};
 assert.equal(resolveTacticalPick([a,b,remote],'rook').personId,'a');
 assert.equal(resolveTacticalPick([a,b,remote],'rook','a').personId,'b');
 assert.equal(resolveTacticalPick([a,b,remote],'rook','b').personId,'a');
});

test('B2 person surface owns contextual commands only while expanded',()=>{
 const actions=['ctxLook','ctxWatch','ctxWait','ctxTreat','ctxRestrainSuspect','ctxFlash','ctxSwitchWeapon','ctxReload'].map(id=>({id,label:id,group:'primary'}));
 const closed=projectPersonActionSurface(actions,false,false);
 assert.equal(closed.personExclusive,false);
 assert.deepEqual(closed.personActions.map(a=>a.id),['ctxTreat','ctxRestrainSuspect']);
 assert.deepEqual(closed.nonPersonActions.map(a=>a.id),['ctxLook','ctxWatch','ctxWait','ctxFlash','ctxSwitchWeapon','ctxReload']);
 const open=projectPersonActionSurface(actions,true,false);
 assert.equal(open.personExclusive,true);
 assert.deepEqual(open.nonPersonActions,[]);
 assert.deepEqual(projectPersonActionSurface(actions,false,false),closed);
 for(const other of [true])assert.equal(projectPersonActionSurface(actions,true,other).personExclusive,false);
 assert.equal(projectPersonActionSurface(actions.filter(a=>!open.personIds.has(a.id)),true,false).personExclusive,false);
 assert.equal(actions.length,8,'projection must not mutate input');
});
