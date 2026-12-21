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

test('Records use immutable campaign impact and the effective force-specific catalog',async()=>{
 const {newOperationsCampaign}=await import('../src/campaign-state.ts');
 const {commandCatalogUnlocks}=await import('../src/ui/campaign/records-command.ts');
 const {operationImpact}=await import('../src/ui/campaign/career-records.ts');
 const c=settled(1),r=c.history[0];
 assert.deepEqual(operationImpact({...r,dispatchFunding:undefined}),[
  ['Standing','0'],['Funding',r.dispatchCareer.operatingSupport+' CR']
 ].map(row=>row[0]==='Standing'?[row[0],r.dispatchCareer.standingDelta>0?'+'+r.dispatchCareer.standingDelta:r.dispatchCareer.standingDelta<0?'−'+Math.abs(r.dispatchCareer.standingDelta):'0']:row));
 assert.deepEqual(operationImpact({...r,dispatchFunding:undefined,dispatchCareer:undefined,dispatchAuthorization:undefined}),[]);
 assert.ok(commandCatalogUnlocks('eastern',2).some(n=>/aks-?74/i.test(n)));
 assert.ok(!commandCatalogUnlocks('eastern',2).some(n=>/g3/i.test(n)));
 assert.ok(commandCatalogUnlocks('western',2).some(n=>/g3/i.test(n)));
 assert.ok(newOperationsCampaign(503,'eastern').command);
});

test('Personnel history retains mission consequences and later recovery without exposing raw telemetry',async()=>{
 const {projectPersonnelHistory}=await import('../src/ui/campaign/personnel-history.ts');
 const before=settled(1),r=before.history[0],operatorId=r.participatingIds[0];
 const e=(kind,id=operatorId,day=r.day)=>({id:kind+'-'+id,operatorId:id,operationId:r.id,kind,day,detail:kind});
 const c={...before,history:[{...r,leftBehindIds:[operatorId],events:[e('wounded'),e('spotted'),e('operator-missing')]}],
  journal:[e('wounded'),e('operator-missing'),e('operator-recovered',operatorId,r.day+2)]};
 const raw=JSON.stringify(c);
 const [later,operation]=projectPersonnelHistory(c,operatorId);
 assert.equal(later.rows[0].headline,'operator-recovered');
 assert.equal(operation.rows[0].headline,'operator-missing');
 assert.deepEqual(operation.rows[0].entries.map(x=>x.kind).sort(),['operator-missing','wounded']);
 assert.equal(JSON.stringify(c),raw);
});
