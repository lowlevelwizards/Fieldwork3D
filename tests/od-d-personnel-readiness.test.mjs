import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,campaignSquadPresent,readCampaign,standDownCampaignDay,treatOperator,assignOperatorToSlot,hireRecruit,campaignRecruitBlock,newOperationsCampaign,campaignRecruitCost} from '../src/campaign-state.ts';
import {projectCareerTeam,projectOperatorCondition} from '../src/ui/campaign/team-summary.ts';
import {personnelReadiness,restrictedInjuryStage,updatedAftercare,validPersonnelAftercare,rosterCapacity} from '../src/campaign-personnel-readiness.ts';
import {newSession,team} from '../src/breach-game.ts';
import {applyCampaignRosterToSession} from '../src/breach-campaign-deployment.ts';
import {captureMissionStart,restoreMissionStartingTeam} from '../src/breach-mission-restart.ts';
const fresh=()=>newDispatchPilotCampaign(503);
const report=(c,id,stage,extra={})=>{
 const job=c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day);
 assert.ok(job,'available case');
 const op=c.operators.find(o=>o.id==='rook');
 const active=acceptContract(c,job.id);
 assert.equal(active.activeContractId,job.id);
 const r={id,contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:90,participatingIds:['rook'],casualties:[],objective:true,events:[],
 performance:[{id:'rook',shots:0,hits:0,pointShots:0,aimedShots:0,longHits:0,injuryStage:stage,survived:true,magazine:op.magazine,reserve:op.reserve}],...extra};
 const next=resolveOperation(active,r);
 assert.notEqual(next,active);assert.equal(resolveOperation(next,r),next);
 return next;
};
test('OD-D verified minor wound allows restricted deployment without resetting recovery clock',()=>{
 let c=report(fresh(),'minor',1);
 const op=c.operators[0];assert.equal(op.recoveryDays,1);assert.equal(personnelReadiness(op),'restricted');assert.equal(campaignSquadPresent(c),true);
 const s=newSession(0,78220);applyCampaignRosterToSession(s,c);
 assert.equal(team(s)[0].injuryStage,1);assert.equal(team(s)[0].health,3);
 const start=captureMissionStart(s,'standard');const again=newSession(0,78220);restoreMissionStartingTeam(again,start);
 assert.equal(team(again)[0].injuryStage,1);
 const p={id:'rook',shots:0,hits:0,pointShots:0,aimedShots:0,longHits:0,injuryStage:1,newInjuryStage:0,survived:true,magazine:op.magazine,reserve:op.reserve};
 c=report(c,'no-new-injury',1,{performance:[p]});
 assert.equal(c.operators[0].recoveryDays,0);assert.equal(c.operators[0].injuries,0);assert.equal(personnelReadiness(c.operators[0]),'fit');
 assert.ok(c.journal.some(e=>e.kind==='return-to-duty'&&e.operatorId==='rook'));
 assert.ok(!c.journal.some(e=>e.kind==='wounded'&&e.operationId==='no-new-injury'));
 assert.ok(readCampaign(JSON.stringify(c)));
});
test('OD-D severe cases remain unavailable until the restricted recovery threshold',()=>{
 let c=report(fresh(),'severe',3,{casualties:['rook'],evacuatedIds:['rook'],criticalIds:['rook'],stabilizedIds:['rook']});
 const op=c.operators[0];assert.equal(op.recoveryDays,6);assert.equal(personnelReadiness(op),'unavailable');
 assert.deepEqual(c.squadIds,fresh().squadIds.filter(id=>id!==op.id));
 assert.ok(projectCareerTeam(c).reserves.some(o=>o.id===op.id));
 assert.equal(campaignSquadPresent(c),true);
 assert.equal(assignOperatorToSlot(c,1,op.id),c);
 const treated=treatOperator(c,op.id);assert.notEqual(treated,c);assert.equal(treated.funds,c.funds-90);assert.equal(treated.operators[0].recoveryDays,5);
 assert.equal(treatOperator(treated,op.id),treated);
 c=treated;for(let i=0;i<4;i++)c=standDownCampaignDay(c);
 assert.equal(c.operators[0].recoveryDays,1);assert.equal(personnelReadiness(c.operators[0]),'restricted');
 assert.ok(!c.squadIds.includes(op.id),'recovery must not silently reassign the operator');
 assert.equal(campaignSquadPresent(c),true);
 assert.ok(c.journal.some(e=>e.kind==='restricted-duty'));
 c=standDownCampaignDay(c);assert.equal(personnelReadiness(c.operators[0]),'fit');
});
test('OD-D repeated verified severe episodes preserve lasting limitation without a fictitious new wound',()=>{
 const a=updatedAftercare(undefined,{category:'critical-evacuation',recoveryDays:6},'one',true);
 assert.equal(a.lasting,false);
 const b=updatedAftercare(a,{category:'critical-evacuation',recoveryDays:6},'two',true);
 assert.equal(b.lasting,true);assert.ok(validPersonnelAftercare(b));
 const c=fresh(),op={...c.operators[0],aftercare:b,recoveryDays:0,injuries:0};
 assert.equal(personnelReadiness(op),'restricted');assert.equal(restrictedInjuryStage(op),0);
 const s=newSession(0,78220);applyCampaignRosterToSession(s,{...c,operators:[op,...c.operators.slice(1)]});
 assert.equal(team(s)[0].health,4);assert.equal(team(s)[0].skills.handling,Math.max(.2,op.skills.handling*.92));
 const restored=readCampaign(JSON.stringify({...c,operators:[op,...c.operators.slice(1)]}));
 assert.deepEqual(restored.operators[0].aftercare,b);
});
test('OD-D medical cover permits reserves but never expands eight field slots',()=>{
 let c={...fresh(),funds:8000};
 for(let i=0;i<4;i++)c=hireRecruit(c);
 assert.equal(c.operators.length,8);assert.equal(campaignRecruitBlock(c),'Active roster full');
 const episode=updatedAftercare(undefined,{category:'heavy-wound',recoveryDays:4},'injury',false);
 c={...c,operators:c.operators.map((o,i)=>i===0?{...o,aftercare:episode,recoveryDays:4,injuries:2}:o)};
 assert.equal(rosterCapacity(c),9);assert.equal(campaignRecruitBlock(c),null);
 c=hireRecruit(c);assert.equal(c.operators.length,9);
 for(const o of c.operators.filter(o=>!c.squadIds.includes(o.id)))c=assignOperatorToSlot(c,c.squadIds.length,o.id);
 assert.equal(c.squadIds.length,8);assert.ok(readCampaign(JSON.stringify(c)));
});
test('OD-D legacy unknown recovery, missing and retired personnel remain unavailable',()=>{
 const o=fresh().operators[0];
 assert.equal(personnelReadiness({...o,recoveryDays:1,injuries:1}),'unavailable');
 for(const status of ['lost','retired'])assert.equal(personnelReadiness({...o,status}),'unavailable');
 assert.equal(validPersonnelAftercare({version:1,operationId:'bad',category:'fit',initialDays:0,severeEpisodes:0,lasting:true,followUpUsed:false}),false);
});

test('the shared Team projection includes Operations restricted duty and preserves recruit rules',()=>{
 for(const force of [undefined,'western','eastern']){
  const c=newOperationsCampaign(503,force);
  const operator={...c.operators.find(o=>o.id===c.squadIds[0]),recoveryDays:1,
   aftercare:{version:1,operationId:'fixture',category:'injured',initialDays:2,severeEpisodes:0,lasting:false,followUpUsed:false}};
  const injured={...c,operators:c.operators.map(o=>o.id===operator.id?operator:o)};
  assert.equal(projectOperatorCondition(operator,true).duty,'restricted');
  assert.equal(projectOperatorCondition(operator,false).duty,'unavailable');
  assert.equal(projectOperatorCondition(operator,false).deployableDays,1);
  assert.equal(projectCareerTeam(injured).ready,projectCareerTeam(c).ready);
  assert.equal(projectCareerTeam(injured).restricted,1);
  assert.equal(projectCareerTeam(injured).recruitCost,campaignRecruitCost(injured));
  assert.equal(projectCareerTeam({...injured,activeContractId:'fixture'}).locked,true);
 }
});

test('mission return moves Operations Recovery to reserves, but leaves Restricted assigned',()=>{
 for(const force of [undefined,'western','eastern']){
  const start=newOperationsCampaign(503,force);
  const id=start.squadIds[0];
  const restricted=report(start,'ops-restricted-'+force,1);
  assert.deepEqual(restricted.squadIds,start.squadIds);
  const severe=report(start,'ops-recovery-'+force,2);
  assert.deepEqual(severe.squadIds,start.squadIds.slice(1));
  const reserve=projectCareerTeam(severe).reserves.find(o=>o.id===id);
  assert.equal(reserve.recoveryDays,4);
  assert.deepEqual(readCampaign(JSON.stringify(severe)).squadIds,severe.squadIds);
 }
});
