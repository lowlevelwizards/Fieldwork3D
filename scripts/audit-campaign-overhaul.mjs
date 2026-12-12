/** Deterministic synthetic settlements through the actual new-career state machine.
 * No live tactical claims: reports are explicit fixtures, not played missions. */
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,campaignRecruitBlock,hireRecruit,purchaseAmmo,purchaseMedical,purchaseFlash,buyWeapon,campaignWeaponPrice} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {gearOfferings,buyCampaignGearStock} from '../src/campaign-gear-economy.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {careerEquipmentAuthorization} from '../src/dispatch-career-equipment.ts';
import {CAPABILITIES} from '../src/dispatch-career-authorizations.ts';
import {equipmentProcurementProfile} from '../src/equipment-procurement-profile.ts';
import {EQUIPMENT_CATALOG} from '../src/equipment-catalog.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {WEAPON_ATTACHMENTS} from '../src/equipment-weapon-assemblies.ts';
import {FIELD_ITEMS} from '../src/equipment-field-inventory.ts';
const rows={},checkpoints=new Set([10,25,50,75,100]);
for(const name of ['consistent','mixed','struggling']){
 let c=newDispatchPatrolCareer(812,false),spent=0,purchases=0,allAt=null,minFunds=c.funds,seriousCount=0;
 const boardCounts={},bought=new Set(),history=[];
 assert.equal(c.funds,150);
 const apply=fn=>{const before=c;c=fn(c);if(c!==before){spent+=Math.max(0,before.funds-c.funds);purchases++;return true;}return false;};
 for(let i=1;i<=100;i++){
  const board=calendarProjection(c);assert.ok(board.open.length>=1&&board.open.length<=3+Number(board.emergency.length>0));assert.ok(board.emergency.length<=1);
  boardCounts[board.open.length]=(boardCounts[board.open.length]??0)+1;
  const job=board.actionable[0];assert.ok(job,name+' no assignment '+i);
  const active=acceptContract(c,job.id);assert.equal(active.activeContractId,job.id);
  const ok=name==='consistent'||(name==='mixed'?i%4!==0:i%2!==0),serious=name==='struggling'&&i%5===0;
  const evidence={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:ok?1:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:ok?1:0,recoveredEvidence:ok?1:0,...(serious?{restrainedSuspectImpacts:1}:{})};
  const r={id:'new-audit-'+name+'-'+i,contractId:job.id,day:c.day,outcome:ok?'success':'failure',grade:ok?'A':'D',elapsed:120,objective:ok,participatingIds:[...c.squadIds],casualties:[],events:[],dispatchConductEvidence:evidence};
  const next=resolveOperation(active,r),last=next.history.at(-1);
  assert.equal(resolveOperation(next,r),next);assert.equal(next.funds-c.funds,last.dispatchFunding.net);
  assert.ok(next.dispatchAuthorizations.earned.length-c.dispatchAuthorizations.earned.length<=1);
  if(serious){seriousCount++;assert.equal(last.dispatchConduct.seriousHarm,true);assert.equal(last.dispatchFunding.conductSupport,0);assert.equal(last.dispatchAuthorization.earned,null);}
  c=next;if(c.dispatchAuthorizations.earned.length===CAPABILITIES.length&&allAt===null)allAt=i;
  // Fixed, conservative spending policy; spare stock, not fictitious refunds.
  if(i%3===0&&c.funds>=200)apply(purchaseAmmo);
  if(i%5===0&&c.funds>=250)apply(purchaseMedical);
  if(i%7===0&&c.funds>=250)apply(purchaseFlash);
  if(i%8===0&&c.funds>=650&&!campaignRecruitBlock(c))apply(hireRecruit);
  for(const id of ['medical-trauma','head-helmet','armor-carrier','utility-camera','nvg:monocular','nvg:dual-tube']){
   const g=gearOfferings(c).find(x=>x.id===id&&x.eligible);if(g&&!bought.has(id)&&c.funds>=g.price+150&&apply(s=>buyCampaignGearStock(s,id))){bought.add(id);break;}
  }
  for(const id of ['shotgun','smg','carbine','rifle'])if(!bought.has(id)&&careerEquipmentAuthorization(c,'equipment','primary-'+id)?.allowed&&c.funds>=campaignWeaponPrice(c,id)+150&&apply(s=>buyWeapon(s,id))){bought.add(id);break;}
  assert.ok(c.funds>=0);assert.deepEqual(weaponOwnershipIssues(c),[]);
  minFunds=Math.min(minFunds,c.funds);const saved=readCampaign(JSON.stringify(c));assert.ok(saved,name+' invalid save '+i);c=saved;
  if(checkpoints.has(i))history.push({operations:i,earned:c.dispatchAuthorizations.earned.length,standing:c.dispatchDepartment.standing,funds:c.funds,spent,purchases,roster:c.operators.length});
 }
 rows[name]={allAt,minFunds,seriousCount,boardCounts,history};
}
assert.ok(rows.consistent.allAt!==null&&rows.consistent.allAt<=75,'consistent progress stalls');
assert.ok(rows.struggling.history.at(-1).earned<rows.consistent.history.at(-1).earned,'conduct has no pacing effect');
assert.ok(rows.struggling.history.at(-1).standing<50,'persistent serious harm recovers too easily');
assert.ok((rows.consistent.boardCounts[1]??0)+(rows.consistent.boardCounts[2]??0)>=20,'board too often fills to maximum');
const ids=[...Object.keys(EQUIPMENT_CATALOG),...FAMILY_PRESETS.map(p=>'weapon:'+p.id),...Object.keys(WEAPON_ATTACHMENTS).map(id=>'attachment:'+id),...Object.keys(FIELD_ITEMS).map(id=>'field:'+id),'nvg:monocular','nvg:dual-tube','shield:compact','shield:heavy'];
const catalog=ids.map(id=>{const p=equipmentProcurementProfile(id);assert.ok(p,id+' missing procurement profile');return {id,...p};});
console.log(JSON.stringify({scenarios:rows,catalog},null,2));
