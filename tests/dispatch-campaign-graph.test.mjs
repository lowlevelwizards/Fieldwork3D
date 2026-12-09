import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPilotCampaign,prepareDispatchOpening} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,assignOperatorToSlot,removeDeploymentMember,campaignSquadPresent,hireRecruit,tacticalSlotOperator} from '../src/campaign-state.ts';
import {dispatchArrivalTiming,graphCaseCause,graphOpeningOffers,graphLocationLabel,graphRecoveredLeads} from '../src/dispatch-campaign-graph.ts';
const fresh=()=>graphOpeningOffers(newDispatchPilotCampaign(503),true);
const receipt=(kind,id)=>({kind,id});
function settle(c,k,{outcome='success',evidence=[],count=evidence.length}={}){
 const active=acceptContract(c,k.id);
 assert.equal(active.activeContractId,k.id);
 const report={id:'operation-'+k.id,contractId:k.id,day:c.day,outcome,grade:'B',
  elapsed:90,participatingIds:[...c.squadIds],casualties:[],objective:outcome==='success',
  recoveredEvidence:evidence,intelRecovered:count,events:[]};
 const next=resolveOperation(active,report);
 assert.equal(resolveOperation(next,report),next);
 assert.ok(readCampaign(JSON.stringify(next)));
 return next;
}
const cases=(c,root)=>c.contracts.filter(k=>k.graph?.rootId===root.id);
test('CG3 receipt types expose separate branches even on unsuccessful withdrawal',()=>{
 const base=fresh(),root=base.contracts[0];
 const next=settle(base,root,{outcome:'failure',evidence:[
  receipt('documents','doc'),receipt('communications','phone')]});
 const nodes=cases(next,root);
 assert.equal(nodes.length,3);
 for(const id of ['records','contact']){
  const branch=nodes.find(k=>k.graph.nodeId===id);
  assert.ok(branch);
  assert.equal(branch.followUpOf,root.id);
  assert.ok(graphCaseCause(branch));
 }
 assert.equal(base.contracts.length,3);
});
test('CG3 success or legacy intel count alone cannot invent recovered evidence',()=>{
 const base=fresh(),root=base.contracts[0];
 assert.equal(cases(settle(base,root,{count:3}),root).length,1);
 assert.equal(cases(settle(base,root,{outcome:'failure',count:3}),root).length,1);
 const docs=settle(base,root,{evidence:[receipt('digital','drive')]});
 assert.deepEqual(cases(docs,root).map(k=>k.graph.nodeId).sort(),['opening','records']);
});
test('CG5 two independently completed branches converge once, and terminal node stops',()=>{
 const base=fresh(),root=base.contracts[0];
 let c=settle(base,root,{evidence:[receipt('documents','doc'),receipt('communications','phone')]});
 const records=cases(c,root).find(k=>k.graph.nodeId==='records');
 const contact=cases(c,root).find(k=>k.graph.nodeId==='contact');
 c=settle(c,records);
 const first=cases(c,root).find(k=>k.graph.nodeId==='conclusion');
 assert.ok(first);
 c=settle(c,contact);
 const endings=cases(c,root).filter(k=>k.graph.nodeId==='conclusion');
 assert.equal(endings.length,1);
 assert.equal(endings[0].id,first.id);
 assert.equal(endings[0].seed,first.seed);
 assert.equal(endings[0].graph.sources.length,2);
 c=settle(c,endings[0],{evidence:[receipt('documents','another')]});
 assert.equal(cases(c,root).length,4);
 assert.equal(cases(c,root).find(k=>k.id===first.id).status,'completed');
});
test('CG2 malformed graph metadata and incompatible node types fail save validation',()=>{
 const base=fresh(),root=base.contracts[0];
 const invalid={...root,graph:{...root.graph,nodeId:'conclusion'}};
 assert.equal(readCampaign(JSON.stringify({...base,contracts:[invalid,...base.contracts.slice(1)]})),null);
});

const newer=(templateId)=>{
 for(let seed=1;seed<=64;seed++){
  const campaign=prepareDispatchOpening(newDispatchPilotCampaign(seed));
  const root=campaign.contracts.find(k=>k.graph?.templateId===templateId);
  if(root)return {campaign,root};
 }
 throw Error('Opening template missing: '+templateId);
};
const findNode=(c,root,id)=>cases(c,root).find(k=>k.graph.nodeId===id);
test('CG6 retail trail reveals contact from a completed records inquiry',()=>{
 const {campaign,root}=newer('retail-trace-v2');
 let c=settle(campaign,root,{evidence:[receipt('documents','retail-ledger')]});
 const records=findNode(c,root,'records');
 assert.ok(records);
 assert.equal(findNode(c,root,'contact'),undefined);
 c=settle(c,records);
 const contact=findNode(c,root,'contact');
 assert.ok(contact);
 assert.equal(contact.graph.sources[0].trigger,'objective');
 assert.equal(findNode(c,root,'conclusion'),undefined);
 c=settle(c,contact);
 assert.ok(findNode(c,root,'conclusion'));
});
test('CG6 welfare trail converges at an intermediate response independent of path',()=>{
 const {campaign,root}=newer('welfare-trace-v2');
 const start=settle(campaign,root,{evidence:[receipt('documents','welfare-doc'),receipt('communications','welfare-phone')]});
 const records=findNode(start,root,'records'),contact=findNode(start,root,'contact');
 const a=settle(start,records),b=settle(start,contact);
 const x=findNode(a,root,'verification'),y=findNode(b,root,'verification');
 assert.ok(x&&y);
 assert.equal(x.seed,y.seed);
 assert.equal(graphLocationLabel(x),graphLocationLabel(y));
 const merged=settle(a,contact);
 const verification=findNode(merged,root,'verification');
 assert.equal(verification.graph.sources.length,2);
 assert.equal(findNode(merged,root,'conclusion'),undefined);
 assert.ok(findNode(settle(merged,verification),root,'conclusion'));
});
test('CG6 shipment records route requires a second physically recovered receipt',()=>{
 const {campaign,root}=newer('shipment-trace-v2');
 const start=settle(campaign,root,{evidence:[receipt('documents','shipment-manifest')]});
 const records=findNode(start,root,'records');
 assert.equal(findNode(settle(start,records),root,'verification'),undefined);
 const next=settle(start,records,{outcome:'failure',evidence:[receipt('digital','equipment-index')]});
 assert.ok(findNode(next,root,'verification'));
 assert.equal(findNode(next,root,'conclusion'),undefined);
});
test('CG7 only revealed edges receive named locations and recovered evidence references',()=>{
 const {campaign,root}=newer('shipment-trace-v2');
 const next=settle(campaign,root,{evidence:[receipt('documents','manifest'),receipt('digital','backup')]});
 const report=next.history.at(-1),leads=graphRecoveredLeads(next,report);
 const records=findNode(next,root,'records');
 assert.equal(leads.length,1);
 assert.equal(leads[0].receiptId,'backup');
 assert.equal(leads[0].location,graphLocationLabel(records));
 assert.match(leads[0].description,/shipment record/);
 assert.ok(!leads[0].description.includes('undefined'));
 const loaded=readCampaign(JSON.stringify(next));
 assert.equal(graphLocationLabel(findNode(loaded,root,'records')),leads[0].location);
 const forged={...records,graph:{...records.graph,sources:[{...records.graph.sources[0],receiptId:'not-extracted'}]}};
 assert.equal(readCampaign(JSON.stringify({...next,contracts:next.contracts.map(k=>k.id===records.id?forged:k)})),null);
});

test('OD11 deterministic new incident timing supports immediate, urgent and planned responses',()=>{
 const timings=Array.from({length:100},(_,seed)=>dispatchArrivalTiming('retail-trace-v2',seed));
 for(const [kind,days] of [['immediate',0],['urgent',1],['planned',4]])assert.ok(timings.some(t=>t.kind===kind&&t.days===days));
 assert.deepEqual(timings,Array.from({length:100},(_,seed)=>dispatchArrivalTiming('retail-trace-v2',seed)));
 const campaign=fresh(),root=campaign.contracts[0];
 const immediate={...campaign,contracts:campaign.contracts.map(k=>k===root?{...k,responseTiming:'immediate',deadline:campaign.day}:k)};
 assert.equal(readCampaign(JSON.stringify(immediate)).contracts[0].responseTiming,'immediate');
 assert.equal(acceptContract({...immediate,day:campaign.day+1},root.id).activeContractId,null);
});

test('OD9 variable Dispatch roster preserves actual careers and round-trips saves',()=>{
 let c={...fresh(),funds:2000,supplies:{...fresh().supplies,flash:0}};
 const startingFunds=c.funds;
 c=removeDeploymentMember(c,c.squadIds[3]);c=removeDeploymentMember(c,c.squadIds[2]);c=removeDeploymentMember(c,c.squadIds[1]);
 assert.equal(c.squadIds.length,1);assert.equal(campaignSquadPresent(c),true);
 assert.equal(removeDeploymentMember(c,c.squadIds[0]),c);
 for(let i=0;i<4;i++){const hired=hireRecruit(c);assert.notEqual(hired,c,'paid recruit '+i+' must be hired');c=hired;}
 assert.equal(c.funds,startingFunds-1800);
 assert.equal(c.operators.length,8);
 for(const o of c.operators.filter(o=>!c.squadIds.includes(o.id)))c=assignOperatorToSlot(c,c.squadIds.length,o.id);
 assert.equal(c.squadIds.length,8);assert.equal(campaignSquadPresent(c),true);
 assert.equal(tacticalSlotOperator(c,'ember').id,c.squadIds[7]);
 assert.deepEqual(readCampaign(JSON.stringify(c)).squadIds,c.squadIds);
});
