import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation} from '../src/campaign-state.ts';
import {filterOperationRecords,projectOperationRecord,projectDepartmentRecord,projectPersonnelRecord} from '../src/ui/campaign/career-records-summary.ts';
import {projectCareerProgression} from '../src/ui/campaign/career-progression.ts';
function settled(n=3){
 let c=newDispatchPatrolCareer(812);
 for(let i=0;i<n;i++){
  const k=c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day);
  c=resolveOperation(acceptContract(c,k.id),{id:'cxr6-'+i,contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:70,objective:true,participatingIds:c.squadIds,casualties:[],events:[]});
 }
 return c;
}
test('CXR6 report filters cover retained history beyond the recent eight without modifying the save',()=>{
 const c=settled(12),raw=JSON.stringify(c);
 assert.equal(filterOperationRecords(c).length,12);
 assert.equal(filterOperationRecords(c)[0].id,'cxr6-11');
 assert.equal(filterOperationRecords(c,'success').length,12);
 assert.equal(filterOperationRecords(c,'unresolved').length,0);
 assert.equal(filterOperationRecords(c,'replay').length,0);
 const old=projectOperationRecord(c,c.history[0]);
 assert.equal(old.report.id,'cxr6-0');
 assert.equal(old.outcome,'Completed');
 assert.equal(old.standing.standingAfter,c.history[0].dispatchCareer.standingAfter);
 assert.equal(projectOperationRecord(c,{...c.history[0],id:'not-retained'}),null);
 assert.equal(JSON.stringify(c),raw);
});
test('CXR6 authorization, scheduled grants and actual delivered stock stay distinct',()=>{
 const c=settled(),raw=JSON.stringify(c),p=projectCareerProgression(c);
 assert.equal(p.chapter.id,'enhanced');assert.equal(p.next.id,'tactical');assert.equal(p.remaining,4);
 const r=projectOperationRecord(c,c.history.at(-1));
 assert.deepEqual(r.milestones.map(m=>m.id),['enhanced']);
 assert.deepEqual(r.delivered,c.history.at(-1).dispatchGrants);
 assert.ok(r.delivered.some(g=>g.id==='r870-police-synthetic'));
 const historical={...c,history:c.history.map(h=>({...h,dispatchGrants:undefined}))};
 assert.equal(projectOperationRecord(historical,historical.history.at(-1)).delivered,null);
 assert.equal(JSON.stringify(c),raw);
});
test('CXR6 lifetime statistics and service identity survive bounded records and distinguish missing from confirmed death',()=>{
 const c=settled(3),p=c.operators[0],truncated={...c,history:c.history.slice(-1)};
 const d=projectDepartmentRecord(truncated);
 assert.equal(d.department.successful,3);assert.equal(d.retained,1);assert.equal(d.unreviewed,d.department.responses-d.department.reviewed);
 assert.equal(projectPersonnelRecord(truncated,p).operations.length,1);
 assert.equal(projectPersonnelRecord(truncated,p).person.missions,3);
 const lost={...p,status:'lost',missingSinceOperationId:'cxr6-0'};
 assert.equal(projectPersonnelRecord(c,lost).condition.label,'Missing');
 const dead={...lost,confirmedDeathOperationId:'cxr6-0',confirmedDeathDay:1};
 assert.equal(projectPersonnelRecord(c,dead).condition.label,'Deceased');
 assert.equal(projectDepartmentRecord({...c,operators:[lost,...c.operators.slice(1)]}).archive.length,1);
});
