/** Synthetic actual-state settlement audit, not a live gameplay benchmark.
 * Repeatable purchase policy, no simulated wounds or false tactical claims.
 * Exercises normal/mixed outcomes, ownership, authorization, affordability,
 * case board, save reload and exact-once settlement at 10/25/50/100 responses.
 */
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,campaignRecruitBlock,hireRecruit,purchaseAmmo,purchaseMedical,purchaseFlash,buyWeapon,WEAPON_PRICES} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {gearOfferings,buyCampaignGearStock,gearPrice} from '../src/campaign-gear-economy.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {careerEquipmentAuthorization,CAREER_EQUIPMENT_LADDER} from '../src/dispatch-career-equipment.ts';
import {EQUIPMENT_CATALOG} from '../src/equipment-catalog.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {WEAPON_ATTACHMENTS} from '../src/equipment-weapon-assemblies.ts';
import {attachmentPrice} from '../src/equipment-weapon-inventory.ts';
import {SUPPLY_OFFERS,supplyOfferQuote} from '../src/equipment-supply-offers.ts';
import {SHIELD_GAME_PRICE} from '../src/equipment-shields.ts';
const seed=812, checkpoints=new Set([10,25,50,100]);
const outcomes={consistent:i=>true,mixed:i=>i%4!==0};
const result={scenarios:{},catalog:{}};
for(const [name,succeeded] of Object.entries(outcomes)){
 let c=newDispatchPatrolCareer(seed),spent=0,purchases=0,minFunds=c.funds,maxAssigned=0;
 const rows=[];
 const apply=fn=>{const before=c;c=fn(c);if(c!==before){spent+=Math.max(0,before.funds-c.funds);purchases++;}};
 for(let i=1;i<=100;i++){
  const board=calendarProjection(c);
  assert.ok(board.open.length<=3+Number(board.emergency.length>0));
  maxAssigned=Math.max(maxAssigned,board.open.length);
  const job=board.actionable[0];assert.ok(job,name+' no actionable assignment '+i);
  const active=acceptContract(c,job.id);assert.equal(active.activeContractId,job.id);
  const ok=succeeded(i);
  const r={id:'audit-'+name+'-'+i,contractId:job.id,day:c.day,outcome:ok?'success':'failure',grade:ok?'B':'D',elapsed:120,objective:ok,participatingIds:[...c.squadIds],casualties:[],events:[]};
  const next=resolveOperation(active,r);assert.equal(resolveOperation(next,r),next);
  c=next;
  // Predetermined periodic procurement, no hypothetical purchases or refunds.
  if(i%3===0)apply(purchaseAmmo);
  if(i%5===0)apply(purchaseMedical);
  if(i%7===0)apply(purchaseFlash);
  if(i%8===0&&c.funds>=600&&!campaignRecruitBlock(c))apply(hireRecruit);
  if(i%6===0){const g=gearOfferings(c).find(x=>x.id==='head-helmet'&&x.eligible&&x.stock===0);if(g)apply(s=>buyCampaignGearStock(s,g.id));}
  if(i%10===0){const weapon=['shotgun','smg','carbine','rifle'].find(id=>careerEquipmentAuthorization(c,'equipment','primary-'+id,'primary')?.allowed&&c.funds>=WEAPON_PRICES[id]+200);if(weapon)apply(s=>buyWeapon(s,weapon));}
  assert.ok(c.funds>=0);assert.deepEqual(weaponOwnershipIssues(c),[]);
  minFunds=Math.min(minFunds,c.funds);
  const saved=readCampaign(JSON.stringify(c));assert.ok(saved,name+' save '+i);c=saved;
  if(checkpoints.has(i))rows.push({operations:i,successful:c.dispatchDepartment.successful,standing:c.dispatchDepartment.standing,funds:c.funds,spent,purchases,roster:c.operators.length,maxAssigned,minFunds});
 }
 result.scenarios[name]=rows;
}
const c=newDispatchPatrolCareer(seed);
const thresholds=(kind,id)=>CAREER_EQUIPMENT_LADDER.find(row=>({equipment:row.equipment,weapons:row.weapons,attachments:row.attachments}[kind]??[]).includes(id))?.at??null;
result.catalog={equipment:Object.values(EQUIPMENT_CATALOG).map(x=>({id:x.id,slot:x.slot,category:x.category,description:x.description,massKg:x.massKg,bulk:x.bulk,capacity:x.capacity??null,capability:x.capability??null,price:gearPrice(x.id),legacyUnlock:thresholds('equipment',x.id)})),weaponPresets:FAMILY_PRESETS.map(p=>({id:p.id,platform:p.weapon,price:WEAPON_PRICES[p.weapon],legacyUnlock:thresholds('weapons',p.id)})),attachments:Object.keys(WEAPON_ATTACHMENTS).map(id=>({id,price:attachmentPrice(id),legacyUnlock:thresholds('attachments',id)})),gearQuotes:gearOfferings(c).map(({id,price,eligible})=>({id,price,eligible})),supplyQuotes:Object.keys(SUPPLY_OFFERS).map(key=>({key,price:supplyOfferQuote(c,key,false).cost,quantity:SUPPLY_OFFERS[key].quantity})),shields:SHIELD_GAME_PRICE};
console.log(JSON.stringify(result,null,2));
