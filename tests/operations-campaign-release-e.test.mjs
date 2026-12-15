import {quoteCampaignSquadRefill,refillCampaignSquad} from '../src/equipment-campaign-squad-refill.ts';
import {compactPersonnelForRecruit,nextRecruitIndex} from '../src/campaign-personnel-archive.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,readCampaign,acceptContract,resolveOperation,standDownCampaignDay,campaignRecruitCandidates,hireRecruit,purchaseAmmo,purchaseMedical} from '../src/campaign-state.ts';
import {quoteRequisition,requestCampaignRequisition,cancelCampaignRequisition,advanceCampaignDeliveries,routineAllocation} from '../src/campaign-logistics.ts';
import {quoteCampaignWorkshop,serviceCampaignSquad} from '../src/campaign-workshop.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
const veteran=force=>({...newOperationsCampaign(701,force),day:45,operationsSuccessfulCount:39,command:{version:1,profile:'operations',tier:6,confidence:100,merit:300}});
const resolve=(c,consume=0)=>{
 const k=c.contracts.find(k=>k.status==='available'&&k.deadline>=c.day);assert.ok(k);
 const a=acceptContract(c,k.id);assert.equal(a.activeContractId,k.id);
 const participants=a.operators.filter(o=>a.squadIds.includes(o.id));
 const report={id:'e-'+k.id,contractId:k.id,day:c.day,outcome:'success',grade:'B',operationScore:85,elapsed:100,objective:true,participatingIds:a.squadIds,casualties:[],events:[],extractedIds:a.squadIds,
 performance:participants.map(o=>({id:o.id,shots:Math.min(o.magazine,consume),hits:0,pointShots:0,aimedShots:0,longHits:0,injuryStage:0,survived:true,magazine:Math.max(0,o.magazine-consume),reserve:o.reserve}))};
 const next=resolveOperation(a,report);assert.equal(next.activeContractId,null);assert.equal(resolveOperation(next,report),next);
 return next;
};
test('E1–E3: paid request reserves commitment, delivers once on day transition, refunds once before delivery',()=>{
 for(const [force,item] of [['western','ar-m4a1'],['eastern','ak-ak74m']]){
  const c=veteran(force),q=quoteRequisition(c,'weapon',item);assert.ok(q.ok,q.reason);
  const pending=requestCampaignRequisition(c,'weapon',item);
  assert.equal(pending.funds,c.funds-q.cost);
  assert.equal(pending.inventory.serializedWeapons.length,c.inventory.serializedWeapons.length);
  const id=pending.logistics.pending[0].id;
  const cancelled=cancelCampaignRequisition(pending,id);assert.equal(cancelled.funds,c.funds);
  assert.equal(cancelCampaignRequisition(cancelled,id),cancelled);
  let delivered=pending;
  for(let i=0;i<q.days;i++)delivered=standDownCampaignDay(delivered);
  assert.equal(delivered.logistics.pending.length,0);
  assert.equal(delivered.funds,pending.funds);
  assert.equal(delivered.inventory.serializedWeapons.length,c.inventory.serializedWeapons.length+1);
  assert.equal(advanceCampaignDeliveries(delivered),delivered);
  assert.equal(cancelCampaignRequisition(delivered,id),delivered);
  assert.deepEqual(weaponOwnershipIssues(delivered),[]);
  assert.ok(readCampaign(JSON.stringify(delivered)));
  const invalid=structuredClone(pending);invalid.logistics.pending[0].quantity=-1;
  assert.equal(readCampaign(JSON.stringify(invalid)),null);
 }
});
test('E2: routine allocation only for documented consumption by returned participants',()=>{
 const c=newOperationsCampaign(704,'western'),o=c.operators[0];
 const r={operationScore:85,participatingIds:[o.id],extractedIds:[o.id],performance:[{id:o.id,shots:5,magazine:o.magazine-5,reserve:o.reserve}]};
 const after={...c,operators:c.operators.map(x=>x.id===o.id?{...x,magazine:x.magazine-5}:x)};
 assert.equal(routineAllocation(c,after,r).ammo,5);
 assert.equal(routineAllocation(c,after,{...r,extractedIds:[]}).ammo,0);
 assert.equal(routineAllocation(c,after,{...r,operationScore:undefined}).ammo,0);
 assert.equal(routineAllocation(c,after,{...r,primaryReceipts:{[o.id]:{disposition:'lost'}}}).ammo,0);
 const rested=standDownCampaignDay(c);assert.deepEqual(rested.supplies,c.supplies);
});
test('E4–E5: consolidated maintenance quote matches existing paid transactions and stable recruit shortlist',()=>{
 let c=newOperationsCampaign(707,'eastern');
 const candidates=campaignRecruitCandidates(c);assert.equal(candidates.length,3);
 assert.deepEqual(campaignRecruitCandidates(standDownCampaignDay(c)).map(x=>[x.serviceName,x.appearanceSeed,x.background]),candidates.map(x=>[x.serviceName,x.appearanceSeed,x.background]));
 const hired=hireRecruit(c,2);assert.equal(hired.operators.length,5);assert.equal(hired.operators.at(-1).serviceName,candidates[2].serviceName);
 assert.equal(hired.inventory.serializedWeapons.length,c.inventory.serializedWeapons.length+1);
 c={...c,operators:c.operators.map((o,i)=>i?o:{...o,armorCondition:{...o.armorCondition,torso:0}})};
 const q=quoteCampaignWorkshop(c),repaired=serviceCampaignSquad(c);
 assert.equal(c.funds-repaired.funds,q.payable);assert.equal(quoteCampaignWorkshop(repaired).payable,0);
 assert.deepEqual(weaponOwnershipIssues(repaired),[]);
});
test('E7: 80 simulated settlements per conventional force, finite consumption and saved supply accounting',()=>{
 for(const force of ['western','eastern']){
  let c=newOperationsCampaign(709,force);
  for(let i=0;i<80;i++){
   c=resolve(c,3);
   const receipt=c.history.at(-1).routineAllocation;assert.ok(receipt&&receipt.ammo>=0&&receipt.ammo<=480);
   if(i%5===0){c=purchaseAmmo(c);c=purchaseMedical(c);}
   if(i%8===0){const saved=readCampaign(JSON.stringify(c));assert.ok(saved);c=saved;}
   assert.ok(c.funds>=0&&c.supplies.ammo>=0&&c.supplies.medical>=0);
   assert.deepEqual(weaponOwnershipIssues(c),[]);
  }
 }
});

test('E4: scarce primary rounds are distributed before reserve top-up, quote equals actual deduction',()=>{
 const original=newOperationsCampaign(710,'western');
 const c={...original,supplies:{...original.supplies,ammo:12},operators:original.operators.map(o=>({...o,magazine:0,reserve:0,magazines:[]}))};
 const q=quoteCampaignSquadRefill(c),next=refillCampaignSquad(c);
 assert.equal(q.cost.ammo,12);assert.equal(next.supplies.ammo,0);
 assert.ok(q.lines.every(l=>l.roundsIssued===3));
 assert.ok(next.operators.every(o=>o.magazine===3&&o.reserve===0));
});
test('E5: resolved archive compacts without reusing personnel IDs; referenced or missing records are not removed',()=>{
 const base=newOperationsCampaign(711,'eastern');
 const retired=Array.from({length:28},(_,i)=>({...base.operators[0],id:'recruit-'+(i+4),callsign:'ARCHIVE '+i,status:'retired',weaponSerialId:null}));
 const c={...base,operators:[...base.operators,...retired]};
 const compacted=compactPersonnelForRecruit(c);
 assert.equal(compacted.operators.length,31);assert.equal(compacted.personnelArchive[0].id,'recruit-4');
 assert.equal(nextRecruitIndex(compacted),32);
 const recruited=hireRecruit(c,0);assert.equal(recruited.operators.length,32);
 assert.equal(recruited.operators.at(-1).id,'recruit-32');
 assert.equal(recruited.personnelArchive[0].id,'recruit-4');
 assert.ok(readCampaign(JSON.stringify(recruited)));
 const blocked={...c,journal:retired.map(o=>({id:'record-'+o.id,day:1,operatorId:o.id,kind:'retirement',detail:'Retired'}))};
 assert.equal(compactPersonnelForRecruit(blocked),blocked);
});
