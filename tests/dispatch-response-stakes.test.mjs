import test from 'node:test';
import assert from 'node:assert/strict';
import {contextualResponseWindow,responseWindowView,expireDispatchResponses} from '../src/dispatch-response-calendar.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {validDispatchCase} from '../src/dispatch-case-contract.ts';
import {createContracts,readCampaign,standDownCampaignDay,acceptContract,resolveOperation} from '../src/campaign-state.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {filterCareerCases,summarizeCareerCase} from '../src/ui/campaign/cases-summary.ts';

test('E1: urgency varies independently of threat and protects introductory response windows',()=>{
 const timing=new Set(),senior=new Set();
 for(let seed=1;seed<=1000;seed++){
  const k={kind:'rescue',seed,dispatchCase:{version:1,incidentId:'welfare-response',archetype:'house',careerBand:0,hostileLimit:2}};
  const a=contextualResponseWindow(k);timing.add(a.responseTiming);
  assert.deepEqual(contextualResponseWindow(k),a);
  assert.equal(a.days,a.responseTiming==='urgent'?1:3);
  assert.deepEqual(contextualResponseWindow(k,{protectedRoutine:true}),{responseTiming:'planned',days:3});
  const veteran={...k,dispatchCase:{...k.dispatchCase,careerBand:3,hostileLimit:undefined}};
  senior.add(contextualResponseWindow(veteran).responseTiming);
  assert.notEqual(contextualResponseWindow(veteran,{emergencyAlreadyOpen:true}).responseTiming,'immediate');
 }
 assert.deepEqual([...timing].sort(),['planned','urgent']);
 assert.deepEqual([...senior].sort(),['immediate','planned','urgent']);
});
test('E1: existing environment stays exact, new patrol offers gain powered evening/night variety',()=>{
 const modes=new Set();
 for(let seed=1;seed<=1000;seed++){
  const a=campaignEnvironment(seed,'civilian',0);
  const b=campaignEnvironment(seed,'civilian',0,2);
  assert.equal(a.power,'supplied');assert.notEqual(a.mode,'night');
  assert.equal(b.power,'supplied');modes.add(b.mode);
  assert.deepEqual(campaignEnvironment(seed,'civilian',0,2),b);
 }
 assert.deepEqual([...modes].sort(),['day','evening','night']);
 const c=newDispatchPatrolCareer(811);
 const offers=createContracts(c.seed,2,[],{},true,{...c,day:2});
 assert.ok(offers.some(k=>k.dispatchCase.careerBand===0&&k.responseTiming==='planned'&&k.deadline>2));
 assert.ok(offers.every(k=>k.dispatchCase.environmentPolicy===2&&validDispatchCase(k.dispatchCase,k.kind)));
 assert.ok(offers.every(k=>!validDispatchCase({...k.dispatchCase,environmentPolicy:3},k.kind)));
 const saved=readCampaign(JSON.stringify({...c,day:2,contracts:offers}));
 assert.ok(saved);
 assert.deepEqual(saved.contracts,offers);
});
test('E2: planned due today is not an emergency; priority and planned filters are distinct',()=>{
 const c=newDispatchPatrolCareer(812),base=c.contracts[0];
 const jobs=[
  {...base,id:'planned-today',deadline:c.day,responseTiming:'planned'},
  {...base,id:'urgent-tomorrow',deadline:c.day+1,responseTiming:'urgent'},
  {...base,id:'emergency',deadline:c.day,responseTiming:'immediate'},
  {...base,id:'routine',deadline:c.day+3,responseTiming:'planned'}
 ];
 const state={...c,contracts:jobs};
 assert.equal(responseWindowView(jobs[0],c.day).standingLoss,0);
 assert.equal(responseWindowView(jobs[0],c.day).priority,'closing');
 assert.equal(responseWindowView(jobs[2],c.day).standingLoss,4);
 assert.equal(responseWindowView(jobs[1],c.day).due,'Tomorrow');
 assert.equal(filterCareerCases(state,'urgent').length,3);
 assert.deepEqual(filterCareerCases(state,'planned').map(k=>k.id),['routine']);
 assert.equal(filterCareerCases(state,'scheduled').length,0);
 assert.equal(summarizeCareerCase(state,jobs[2]).window.priority,'emergency');
 const expired=expireDispatchResponses(state,c.day+1);
 assert.equal(expired.contracts.find(k=>k.id==='planned-today').responseClosure,'missed');
 assert.equal(expired.history.length,state.history.length);
});

test('E: multi-day career pacing retains routine options, bounds new emergencies and round-trips',()=>{
 const observed=new Set();let days=0;
 for(let seed=810;seed<822;seed++){
  let c=newDispatchPatrolCareer(seed);
  for(let i=0;i<16;i++){
   const previous=c;
   const open=c.contracts.filter(k=>k.status==='available'&&k.deadline>=c.day);
   assert.ok(open.some(k=>k.dispatchCase?.careerBand===0&&k.deadline>c.day&&(k.responseTiming??'planned')==='planned'),seed+'/'+c.day+' routine');
   assert.ok(open.filter(k=>k.responseTiming==='immediate'&&!k.recoveryOperatorId).length<=1,seed+'/'+c.day+' emergency cap');
   for(const k of open)observed.add(k.responseTiming??'planned');
   if(i%4===3){
    c=standDownCampaignDay(c);
    assert.equal(c.history.length,previous.history.length);
   }else{
    const k=open.find(k=>!k.deferredUntil);
    const active=acceptContract(c,k.id);
    assert.equal(active.activeContractId,k.id);
    c=resolveOperation(active,{id:'e-pacing-'+seed+'-'+i,contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:55,
     participatingIds:c.squadIds,casualties:[],objective:true,events:[]});
   }
   assert.equal(c.day,previous.day+1);
   const restored=readCampaign(JSON.stringify(c));assert.ok(restored,seed+'/'+c.day+' save');
   for(const k of c.contracts){
    const old=previous.contracts.find(x=>x.id===k.id);
    if(old?.narrative)assert.deepEqual(k.narrative,old.narrative);
    if(old?.dispatchCase)assert.equal(k.dispatchCase?.environmentPolicy,old.dispatchCase.environmentPolicy);
   }
   c=restored;days++;
  }
 }
 assert.ok(observed.has('urgent')&&observed.has('planned'));
 console.log('E career pacing days',days);
});
