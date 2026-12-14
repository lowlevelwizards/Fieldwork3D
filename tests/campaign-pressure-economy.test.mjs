import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,campaignWeaponPrice,campaignRecruitCost} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {incidentAllocation,projectedCareerFunding,assessCareerFunding,validFundingReceipt} from '../src/dispatch-career-economy.ts';
import {gearOfferings,buyCampaignGearStock} from '../src/campaign-gear-economy.ts';
import {CAPABILITIES} from '../src/dispatch-career-authorizations.ts';
import {assessCampaignAftercare,assessPressureAftercare} from '../src/campaign-casualty-aftercare.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {equipmentGameplaySummary,equipmentComparisonPips} from '../src/equipment-gameplay-role.ts';
import {summarizeCareerCase} from '../src/ui/campaign/cases-summary.ts';
const evidence={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};
test('F1 prospective prices keep entry equipment affordable and ownership atomic',()=>{
 let c=newDispatchPatrolCareer(812,false);assert.equal(c.funds,150);
 c={...c,funds:3000,dispatchAuthorizations:{...c.dispatchAuthorizations,earned:CAPABILITIES.map(x=>x.id)}};
 assert.deepEqual(['shotgun','smg','carbine','rifle'].map(w=>campaignWeaponPrice(c,w)),[240,320,460,650]);
 assert.equal(campaignRecruitCost(c),420);
 const g=gearOfferings(c).find(x=>x.id==='armor-soft');assert.equal(g.price,180);
 const b=buyCampaignGearStock(c,g.id);
 assert.equal(c.funds-b.funds,g.price);assert.equal(b.equipmentEconomy.stock[g.id],(c.equipmentEconomy.stock[g.id]??0)+1);
 assert.equal(buyCampaignGearStock({...c,funds:0},g.id).funds,0);
});
test('F2 new pressure allocations and historical receipts share the same arithmetic',()=>{
 const c=newDispatchPatrolCareer(812,false);
 const k=calendarProjection(c).actionable[0];
 for(const [band,base,raised] of [[0,110,110],[1,130,130],[2,155,170],[3,185,210],[4,220,255]]){
  const legacy={...k,dispatchCase:{...k.dispatchCase,careerBand:band,pressure:undefined}};
  const modern={...legacy,dispatchCase:{...legacy.dispatchCase,pressure:{version:1,tier:4}}};
  assert.equal(incidentAllocation(legacy),base);assert.equal(incidentAllocation(modern),raised);
  const q=projectedCareerFunding(c,modern),r=assessCareerFunding(c,modern,null);
  assert.equal(q.minimum,r.net);assert.equal(q.maximum-q.minimum,90);assert.ok(validFundingReceipt(r));
  assert.ok(validFundingReceipt(assessCareerFunding(c,legacy,null)));
 }
});
test('F2 actual pressure career settlement remains exact-once and roundtrips with new funding',()=>{
 let c=newDispatchPatrolCareer(812,false),pressureCount=0;
 for(let i=0;i<18;i++){
  const board=calendarProjection(c).actionable;
  const k=board.find(k=>k.dispatchCase?.pressure&&k.dispatchCase.careerBand>=2)??board[0];
  assert.ok(k);const q=projectedCareerFunding(c,k);
  assert.deepEqual(summarizeCareerCase(c,k).funding,q);
  const active=acceptContract(c,k.id),r={id:'F-'+i,contractId:k.id,day:c.day,outcome:'success',grade:'A',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[],dispatchConductEvidence:evidence};
  const next=resolveOperation(active,r),f=next.history.at(-1).dispatchFunding;
  assert.equal(next.funds-c.funds,f.net);assert.ok(f.net>=q.minimum&&f.net<=q.maximum);
  assert.equal(resolveOperation(next,r),next);c=readCampaign(JSON.stringify(next));assert.ok(c);
  if(k.dispatchCase?.pressure&&k.dispatchCase.careerBand>=2)pressureCount++;
 }
 assert.ok(pressureCount>0);
});
const injury={downed:true,evacuated:true,leftBehind:false,stabilized:false,critical:true,structured:true,injuryStage:3};
test('F3 structured aftercare differentiates actual severity, stabilization and legacy uncertainty',()=>{
 assert.equal(assessPressureAftercare(injury).recoveryDays,11);
 assert.equal(assessPressureAftercare({...injury,stabilized:true}).recoveryDays,8);
 assert.equal(assessPressureAftercare({...injury,critical:false,stabilized:true}).recoveryDays,5);
 for(const e of [{...injury,structured:false},{...injury,leftBehind:true}]){
  assert.deepEqual(assessPressureAftercare(e),assessCampaignAftercare(e));
 }
 assert.equal(assessPressureAftercare({...injury,downed:false,injuryStage:1}).recoveryDays,1);
});
test('F4 display ratings use the actual equipped summary and heavier armor retains tradeoffs',()=>{
 for(const weapon of ['shotgun','smg','carbine','rifle']){
  const light=setEquipmentChoice(initialEquipmentLoadout(weapon),'armor','armor-none');
  const heavy=setEquipmentChoice(light,'armor','armor-carrier');
  const a=equipmentGameplaySummary(weapon,light),b=equipmentGameplaySummary(weapon,heavy);
  const p=equipmentComparisonPips(a),q=equipmentComparisonPips(b);
  assert.ok(b.kg>a.kg);assert.ok(b.mobility<=a.mobility);assert.ok(q.mobility<=p.mobility);
  assert.ok(b.armor.torso.integrity>a.armor.torso.integrity);
  for(const x of Object.values(p))assert.ok(Number.isInteger(x)&&x>=1&&x<=5);
 }
});
