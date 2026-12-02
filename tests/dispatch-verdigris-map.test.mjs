import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign,prepareDispatchOpening} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {graphLocation,refreshDispatchInvestigations,MAX_GRAPH_ROOTS,MAX_GRAPH_NODES,MAX_ACTIVE_INVESTIGATIONS} from '../src/dispatch-campaign-graph.ts';
import {projectVerdigrisMap} from '../src/ui/campaign/verdigris-map.ts';

const fresh=()=>prepareDispatchOpening(newDispatchPilotCampaign(503));
const open=(k,day)=>k.status==='available'&&k.deadline>=day;
const roots=c=>c.contracts.filter(k=>k.graph?.nodeId==='opening');
const activeRoots=c=>new Set(c.contracts.filter(k=>k.graph&&open(k,c.day)).map(k=>k.graph.rootId));
function settle(c,job,evidence=[]){
 const active=acceptContract(c,job.id);
 assert.equal(active.activeContractId,job.id);
 const report={id:'cg9-operation-'+job.id,contractId:job.id,day:c.day,outcome:'failure',
  grade:'D',elapsed:60,participatingIds:[...c.squadIds],casualties:[],objective:false,
  recoveredEvidence:evidence,intelRecovered:evidence.length,events:[]};
 const next=resolveOperation(active,report);
 assert.equal(resolveOperation(next,report),next);
 assert.ok(readCampaign(JSON.stringify(next)));
 return next;
}
test('CG8 map contains revealed properties only, stable positions and actual edges',()=>{
 const base=fresh(),root=roots(base)[0],initial=projectVerdigrisMap(base);
 assert.equal(initial.groups.length,3);
 assert.ok(initial.groups.every(g=>g.points.length===1&&g.edges.length===0));
 const old=graphLocation(root);
 const next=settle(base,root,[{id:'map-record',kind:'documents'},{id:'map-phone',kind:'communications'}]);
 const model=projectVerdigrisMap(next),group=model.groups.find(g=>g.id===root.id);
 assert.equal(group.points.length,3);
 assert.equal(group.edges.length,2);
 assert.ok(group.edges.every(e=>e.from===root.id&&group.points.some(p=>p.id===e.to)));
 assert.deepEqual(group.points.find(p=>p.id===root.id).location,old);
 assert.deepEqual(projectVerdigrisMap(readCampaign(JSON.stringify(next))),model);
 assert.equal(projectVerdigrisMap(base).groups.find(g=>g.id===root.id).points.length,1);
 assert.ok(model.independent>=1);
 for(const g of model.groups)for(const p of g.points){
  assert.ok(p.location.x>=0&&p.location.x<=100&&p.location.y>=0&&p.location.y<=100);
 }
});
test('CG9 graph careers continually produce new roots without consuming independent offers',()=>{
 let c=fresh();
 const seen=new Set(roots(c).map(k=>k.id));
 for(let i=0;i<50;i++){
  const job=c.contracts.find(k=>k.graph&&open(k,c.day))??c.contracts.find(k=>open(k,c.day));
  assert.ok(job,'career has an available operation');
  c=settle(c,job);
  for(const k of roots(c))seen.add(k.id);
  assert.ok(activeRoots(c).size>=1&&activeRoots(c).size<=MAX_ACTIVE_INVESTIGATIONS);
  assert.ok(roots(c).length<=MAX_GRAPH_ROOTS);
  assert.ok(c.contracts.filter(k=>k.graph).length<=MAX_GRAPH_NODES);
  assert.ok(c.contracts.some(k=>!k.graph&&!k.followUpOf&&open(k,c.day)));
  for(const k of c.contracts.filter(k=>k.graph)){
   assert.ok(c.contracts.some(p=>p.id===k.graph.rootId));
   assert.ok(k.graph.sources.every(s=>c.contracts.some(p=>p.id===s.contractId)));
  }
 }
 assert.ok(seen.size>MAX_GRAPH_ROOTS,'old closed roots rotate as whole graphs');
 assert.ok(roots(c).some(k=>k.id.startsWith('cg-root-')));
});
test('CG9 scheduler is deterministic, idempotent and does not migrate non-graph careers',()=>{
 const base=fresh();
 const closed=base.contracts.map(k=>({...k,status:'expired'}));
 const a=refreshDispatchInvestigations(base,closed,7);
 const b=refreshDispatchInvestigations(base,closed,7);
 assert.deepEqual(a,b);
 assert.equal(a.filter(k=>open(k,7)).length,1);
 assert.equal(refreshDispatchInvestigations(base,a,7),a);
 const legacy=newDispatchPilotCampaign(503);
 assert.equal(refreshDispatchInvestigations(legacy,legacy.contracts,7),legacy.contracts);
});
