import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,readCampaign,acceptContract,resolveOperation,standDownCampaignDay,declineOperationalContinuation} from '../src/campaign-state.ts';
import {assignmentBand,assignAuthoredCampaignContract,assignmentGeneration,validCampaignAssignment} from '../src/campaign-assignment-policy.ts';
import {assignmentHash} from '../src/campaign-assignment-selection.ts';
import {operationsTier} from '../src/operations-content-policy.ts';
import {advanceOperationalContinuity,validOperationalBoard,validContinuationReceipt,operationalArchive,CONTINUITY_PROFILES,operationalLinkReason} from '../src/operations-continuity.ts';
import {newSession} from '../src/breach-game.ts';
import {compileMissionFacts} from '../src/briefing/mission-facts.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {attachCampaignDossierContext} from '../src/briefing/campaign-context.ts';
const evidence={id:'primary-intel:fixture:office',kind:'communications',model:'phone'};
const safe=c=>c.contracts.some(k=>k.status==='available'&&k.deadline>=c.day&&!k.followUpOf&&k.risk===1&&k.scale!=='expanded'&&k.assignment?.environment.power==='supplied'&&['day','evening'].includes(k.assignment.environment.mode));
function fixture(force='western',kind='intel',incident='ops-records'){
 const c=newOperationsCampaign(813,force);
 // Deterministically choose an opening seed whose child's objective roll
 // qualifies, so the three-stage test exercises the real policy, not a stub.
 let seed=1;
 while(assignmentHash((assignmentHash(seed^0x698f4c13)||1)^0x70d4c17)/0x100000000>=.45)seed++;
 const base={id:'f-root-'+force,seed,kind,region:c.contracts[0].region,title:'Order',description:'',risk:1,scale:'standard',intel:'floor-plan',reward:470,deadline:5,status:'available'};
 const root=assignAuthoredCampaignContract(base,'operations','opening',[],1,true,incident);
 return {...c,contracts:[root,...c.contracts.slice(1)]};
}
function settle(c,k,success=true,extra={}){
 const active=acceptContract(c,k.id);assert.equal(active.activeContractId,k.id);
 const report={id:'f-'+k.id,contractId:k.id,day:c.day,outcome:success?'success':'failure',objective:success,grade:success?'B':'F',operationScore:success?85:45,elapsed:100,participatingIds:[...c.squadIds],casualties:[],events:[],extractedIds:[...c.squadIds],...extra};
 const next=resolveOperation(active,report);assert.equal(next.activeContractId,null);
 assert.equal(resolveOperation(next,report),next);
 assert.equal(next.funds-c.funds,next.history.at(-1).commandReceipt.net);
 assert.ok(validOperationalBoard(next));assert.ok(safe(next));
 return {next,report,child:next.contracts.find(x=>x.continuity?.sourceId===k.id)};
}
test('F1–F3: count-only and unreturned material cannot create a lead; actual returned receipt does',()=>{
 const c=fixture(),root=c.contracts[0];
 for(const extra of [{intelRecovered:5},{recoveredEvidence:[evidence],extractedIds:[]}]){
  const {next,child}=settle(c,root,false,extra);
  assert.equal(child,undefined);assert.equal(next.history.at(-1).continuationOrder,undefined);
 }
 const {next,child}=settle(c,root,false,{intelRecovered:1,recoveredEvidence:[evidence],disposition:'withdrawn'});
 assert.ok(child);assert.equal(child.kind,'capture');assert.equal(child.assignment.incidentId,'ops-courier');
 assert.equal(child.continuity.receiptId,evidence.id);assert.equal(child.continuity.sourceOutcome,'failure');
 assert.equal(child.region,root.region);assert.equal(child.continuity.depth,1);
 assert.ok(operationalLinkReason(child.continuity).includes('unresolved'));
 assert.ok(validContinuationReceipt(next.history.at(-1).continuationOrder,next.history.at(-1)));
 assert.ok(readCampaign(JSON.stringify(next)));
 const tampered=structuredClone(next);tampered.contracts.find(k=>k.id===child.id).continuity.receiptId='unknown';
 assert.equal(readCampaign(JSON.stringify(tampered)),null);
 const forged=structuredClone(next);forged.history.at(-1).recoveredEvidence=[];
 assert.equal(readCampaign(JSON.stringify(forged)),null);
});
test('F2–F4: three-stage sequence, immutable assignment and no recursive or duplicate follow-up',()=>{
 for(const force of ['western','eastern']){
  const c=fixture(force),root=c.contracts[0];
  const first=settle(c,root,true,{recoveredEvidence:[evidence]});assert.ok(first.child);
  const snapshot=structuredClone(first.child);
  const restored=readCampaign(JSON.stringify(first.next));assert.ok(restored);
  assert.deepEqual(restored.contracts.find(k=>k.id===snapshot.id),snapshot);
  const second=settle(restored,snapshot,true);assert.ok(second.child);
  assert.equal(second.child.kind,'clear');assert.equal(second.child.assignment.incidentId,'ops-depot');
  assert.equal(second.child.continuity.depth,2);assert.equal(second.child.continuity.rootId,root.id);
  assert.ok(validCampaignAssignment(second.child.assignment,second.child.kind));
  const third=settle(second.next,second.child,true,{recoveredEvidence:[{...evidence,id:'another-verified-record'}]});
  assert.equal(third.child,undefined);
  assert.equal(third.next.contracts.filter(k=>k.continuity?.rootId===root.id).length,2);
  assert.ok(readCampaign(JSON.stringify(third.next)));
  const bad=structuredClone(second.next);bad.contracts.find(k=>k.id===second.child.id).continuity.sourceId=second.child.id;
  assert.equal(readCampaign(JSON.stringify(bad)),null);
 }
});
test('F4: expiration permits independent orders, no money or progression for revealing or waiting',()=>{
 const c=fixture(),root=c.contracts[0],first=settle(c,root,true,{recoveredEvidence:[evidence]});
 let next=first.next;
 while(next.day<=first.child.deadline){const before=next;next=standDownCampaignDay(next);assert.equal(next.funds,before.funds);assert.deepEqual(next.command,before.command);assert.ok(safe(next));}
 assert.equal(next.contracts.find(k=>k.id===first.child.id)?.status,'expired');
 assert.ok(validOperationalBoard(next));assert.ok(readCampaign(JSON.stringify(next)));
});
test('F5: exact linked authored site and prior evidence reason are projected through the existing briefing',()=>{
 const c=fixture(),root=c.contracts[0],{next,child}=settle(c,root,true,{recoveredEvidence:[evidence]});
 const ctx={risk:child.risk,forceContext:'military',operationsOpposition:'eastern',enableIncidentIntent:true,strictIncident:true,electricalInfrastructure:true,...assignmentGeneration(child)};
 const s=newSession(0,child.seed,'true-blind',child.scale,child.kind,undefined,ctx,4);
 assert.equal(s.site.encounter.incidentIntentId,child.assignment.incidentId);
 assert.equal(s.site.archetype,child.assignment.archetype);
 const dossier=createOperationDossier(compileMissionFacts(s,{contractRisk:child.risk}),{style:'operations',quality:'low'});
 const contextual=attachCampaignDossierContext(dossier,acceptContract(next,child.id));
 assert.equal(contextual.campaign.title,child.title);
 assert.equal(contextual.campaign.followUp.contractId,root.id);
 assert.equal(contextual.campaign.followUp.recoveredEvidenceSummary,'Recovered communications');
 assert.ok(contextual.campaign.priorRecordNotes[0].includes('do not confirm'));
 assert.ok(contextual.claims.every(c=>c.disclosure==='general'));
});
test('F6: 96 mixed settlements per force retain whole bounded chains, optional continuations, and routine work',()=>{
 for(const force of ['western','eastern']){
  let c=newOperationsCampaign(826,force),chains=0,independent=0;
  for(let i=0;i<96;i++){
   const open=c.contracts.filter(k=>k.status==='available'&&k.deadline>=c.day&&!k.recoveryOperatorId);
   const k=i%3===0?open.find(k=>k.continuity)??open[0]:open.find(k=>!k.followUpOf)??open[0];assert.ok(k);
   const success=i%5!==0;
   const extra=i%3===0?{recoveredEvidence:[{...evidence,id:'record-'+k.id}],intelRecovered:1}:{};
   const result=settle(c,k,success,extra);c=result.next;
   if(result.child)chains++;else independent++;
   const roots=new Set(c.contracts.filter(k=>k.continuity).map(k=>k.continuity.rootId));
   const active=new Set(c.contracts.filter(k=>k.continuity&&k.status==='available'&&k.deadline>=c.day).map(k=>k.continuity.rootId));
   assert.ok(roots.size<=CONTINUITY_PROFILES.operations.maxRoots);assert.ok(active.size<=2);
   assert.ok(c.contracts.length<=120);
   if(i%7===0){const loaded=readCampaign(JSON.stringify(c));assert.ok(loaded,force+' day '+c.day);c=loaded;}
  }
  assert.ok(chains>5&&independent>5);
  assert.ok(readCampaign(JSON.stringify(c)));
 }
});

test('F4: explicit decline is optional and cannot change command, funds, stock or calendar',()=>{
 const c=fixture(),{next,child}=settle(c,c.contracts[0],true,{recoveredEvidence:[evidence]});
 const declined=declineOperationalContinuation(next,child.id);
 assert.equal(declined.day,next.day);assert.equal(declined.funds,next.funds);
 assert.deepEqual(declined.command,next.command);assert.deepEqual(declined.supplies,next.supplies);
 assert.deepEqual(declined.regionalPressure,next.regionalPressure);
 assert.equal(declined.contracts.find(k=>k.id===child.id).continuityDeclined,true);
 assert.equal(declineOperationalContinuation(declined,child.id),declined);
 assert.ok(safe(declined));assert.ok(readCampaign(JSON.stringify(declined)));
});

test('F3–F4: missing-person recovery remains a separate physical obligation and an expired window is reoffered',()=>{
 const c=fixture(),root=c.contracts[0],missing=c.squadIds[1],returned=c.squadIds.filter(id=>id!==missing);
 const first=settle(c,root,false,{casualties:[missing],leftBehindIds:[missing],extractedIds:returned,disposition:'withdrawn',recoveredEvidence:[evidence]});
 const recovery=first.next.contracts.find(k=>k.recoveryOperatorId===missing&&k.status==='available');
 assert.ok(recovery);assert.equal(recovery.kind,'rescue');assert.equal(recovery.continuity,undefined);
 let next=first.next;
 while(next.day<=recovery.deadline)next=standDownCampaignDay(next);
 const retry=next.contracts.find(k=>k.recoveryOperatorId===missing&&k.status==='available');
 assert.ok(retry);assert.notEqual(retry.id,recovery.id);
 assert.equal(retry.continuity,undefined);assert.equal(retry.kind,'rescue');
 assert.equal(next.operators.find(o=>o.id===missing).status,'lost');
 assert.equal(next.contracts.filter(k=>k.recoveryOperatorId===missing&&k.status==='available').length,1);
 assert.ok(readCampaign(JSON.stringify(next)));
});
