/** Real campaign state APIs with synthetic report inputs. No combat telemetry.
 * Run from repo root with Node 22: node --experimental-strip-types
 * scripts/audit-campaign-pressure-integrated.mjs
 */
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,campaignRecruitBlock,hireRecruit,
 assignOperatorToSlot,removeDeploymentMember,buyWeapon,equipCampaignWeapon,equipCampaignGear,
 purchaseAmmo,purchaseMedical,campaignWeaponPrice,campaignRecruitCost} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {campaignDeploymentCapacity,canDeployPersonnel,personnelReadiness} from '../src/campaign-personnel-readiness.ts';
import {recommendedDeploymentStrength} from '../src/campaign-deployment-readiness.ts';
import {gearOfferings,buyCampaignGearStock} from '../src/campaign-gear-economy.ts';
import {weaponOwnershipIssues} from '../src/equipment-weapon-ownership.ts';
import {careerEquipmentAuthorization} from '../src/dispatch-career-equipment.ts';
import {validInvestigationLineage} from '../src/dispatch-campaign-graph.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditMissionScenario} from '../src/breach-mission-semantics.ts';
import {admissibleHostileCount} from '../src/worldgen/encounter-population-contract.ts';
import {projectedCareerFunding} from '../src/dispatch-career-economy.ts';
const checkpoints=new Set([10,25,50,100]);
const add=(o,key,n=1)=>{o[key]=(o[key]??0)+n;};
const conduct={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};
function siteSample(k,op){
 const dc=k.dispatchCase;
 const ctx={mission:k.kind,risk:k.risk,careerBand:dc?.careerBand,pressure:dc?.pressure,hostileLimit:dc?.hostileLimit,livingNpc:true,enableCivilians:true,enableIncidentIntent:true,strictIncident:!!dc?.incidentId,incidentId:dc?.incidentId,archetype:dc?.archetype,forceContext:'civilian'};
 const start=performance.now(),site=generateSite(k.seed,k.scale,undefined,ctx,{archetype:dc?.archetype}),ms=performance.now()-start;
 const plan=site.encounter;assert.ok(plan,'generated encounter missing');
 assert.equal(auditMissionScenario(site).filter(i=>i.severity==='error').length,0,'scenario semantics '+k.id);
 assert.ok(admissibleHostileCount({...ctx,premise:plan.premise},site.enemies.length),'population '+k.id);
 assert.deepEqual(plan.pressure,dc?.pressure);
 return {op,seed:k.seed,band:dc?.careerBand,scale:k.scale,risk:k.risk,hostiles:site.enemies.length,civilians:plan.neutrals?.length??0,groups:plan.groups?.map(g=>g.behaviorProfile)??[],generationMs:Math.round(ms)};
}
function audit(seed,style){
 let c=newDispatchPatrolCareer(seed,false),spent=0,funding=0,withdrawals=0,injured=0,recovered=0,understrength=0;
 const first={},rows=[],bands={},routine={},scales={},risk={},light={},depth={},purchases={},issued={},sites=[],bought=new Set(),armorBought=new Set();
 const apply=(fn,key,record=true)=>{
  const before=c,next=fn(c);if(next===before)return false;
  c=next;const cost=before.funds-c.funds;assert.ok(cost>=0,'HQ action minted funds '+key);
  spent+=cost;if(record)add(purchases,key);return true;
 };
 function prepare(op){
  let available=c.operators.filter(o=>canDeployPersonnel(o));
  if((available.length===0||available.length<campaignDeploymentCapacity(c)&&op%3===0)&&!campaignRecruitBlock(c)&&
    (available.length===0||c.funds>=campaignRecruitCost(c)+120))apply(hireRecruit,'recruit');
  available=c.operators.filter(o=>canDeployPersonnel(o));
  for(const id of [...c.squadIds])if(!available.some(o=>o.id===id))apply(s=>removeDeploymentMember(s,id),'remove',false);
  for(const o of available)if(!c.squadIds.includes(o.id)){
   const bad=c.squadIds.findIndex(id=>!available.some(o=>o.id===id));
   const slot=bad>=0?bad:c.squadIds.length;
   if(slot<campaignDeploymentCapacity(c))apply(s=>assignOperatorToSlot(s,slot,o.id),'assign',false);
  }
  const member=c.operators.find(o=>c.squadIds.includes(o.id)&&canDeployPersonnel(o));
  assert.ok(member,'no available assigned member '+seed+'/'+style+'/'+op);
  // Authorized prospective buying; a failed issue retains owned stock.
  for(const w of ['shotgun','smg','carbine','rifle'])if(!bought.has(w)&&careerEquipmentAuthorization(c,'equipment','primary-'+w)?.allowed&&c.funds>=campaignWeaponPrice(c,w)+120){
   if(apply(s=>buyWeapon(s,w),w)){bought.add(w);if(apply(s=>equipCampaignWeapon(s,member.id,w),'issue',false))add(issued,w);}break;
  }
  for(const [id,slot] of [['head-helmet','head'],['armor-soft','armor'],['armor-carrier','armor']]){
   const quote=gearOfferings(c).find(x=>x.id===id&&x.eligible);
   if(!armorBought.has(id)&&quote&&c.funds>=quote.price+120&&apply(s=>buyCampaignGearStock(s,id),id)){
    armorBought.add(id);if(apply(s=>equipCampaignGear(s,member.id,slot,id),'issue',false))add(issued,id);break;
   }
  }
  if(op%6===0&&c.funds>=200)apply(purchaseAmmo,'ammo');
  if(op%9===0&&c.funds>=250)apply(purchaseMedical,'medical');
 }
 for(let op=1;op<=100;op++){
  prepare(op);const label=seed+'/'+style+'/'+op;
  const board=calendarProjection(c);
  assert.ok(board.open.length>=1&&board.open.length<=3+Number(board.emergency.length>0),label+' board');
  assert.ok(board.emergency.length<=1,label+' emergency cap');
  const k=(style!=='clean'&&op%3!==0?board.actionable.find(k=>k.followUpOf):undefined)??board.actionable[0];
  assert.ok(k,label+' no case');
  const dc=k.dispatchCase,band=dc?.careerBand??'legacy';
  add(bands,band);add(scales,k.scale);add(risk,k.risk);
  if(!k.followUpOf){add(routine,band===0?'routine':'other');}
  if(dc?.pressure?.version===2){add(depth,dc.pressure.depth);assert.ok(validInvestigationLineage(c.contracts,k),label+' lineage');}
  const env=campaignEnvironment(k.seed,'civilian',dc?.careerBand,dc?.environmentPolicy,dc?.pressure);add(light,env.mode);
  if(seed===812&&checkpoints.has(op))sites.push(siteSample(k,op));
  const participants=c.squadIds.filter(id=>c.operators.some(o=>o.id===id&&canDeployPersonnel(o)));
  if(participants.length<recommendedDeploymentStrength(k))understrength++;
  const fail=style==='mixed'?op%5===0:style==='strained'?op%3===0:false;
  const casualty=style!=='clean'&&op>5&&op%(style==='mixed'?13:9)===0&&participants.length>=2?participants.at(-1):null;
  const critical=!!casualty&&op%2===0,stabilized=!!casualty&&op%3!==0;
  const receipt=style!=='clean'&&k.graph&&op%2===0?[{id:'G-'+seed+'-'+style+'-'+op+'-doc',kind:'documents'},{id:'G-'+seed+'-'+style+'-'+op+'-comm',kind:'communications'}]:[];
  const serious=style==='strained'&&op%11===0;
  const grade=serious?'F':fail?'D':casualty?'C':style==='clean'&&op%3===0?'S':'A';
  const operationScore={S:98,A:94,C:75,D:62,F:42}[grade];
  const r={id:'G-'+seed+'-'+style+'-'+op,contractId:k.id,day:c.day,outcome:fail?'failure':'success',grade,operationScore,elapsed:90,objective:!fail,
   participatingIds:participants,casualties:casualty?[casualty]:[],events:[],
   recoveredEvidence:receipt,intelRecovered:receipt.length,
   dispatchConductEvidence:{...conduct,personsStabilized:stabilized?1:0,discoveredEvidence:receipt.length,recoveredEvidence:receipt.length,...(serious?{restrainedSuspectImpacts:1}:{})},
   ...(casualty?{evacuatedIds:[casualty],criticalIds:critical?[casualty]:[],stabilizedIds:stabilized?[casualty]:[]}:{}),
   ...(fail?{disposition:'withdrawn',objectiveSecured:false,extractedIds:participants.filter(id=>id!==casualty),leftBehindIds:[]}:{})};
  const active=acceptContract(c,k.id);assert.equal(active.activeContractId,k.id,label+' accept');
  const q=projectedCareerFunding(active,k),next=resolveOperation(active,r);
  assert.notEqual(next,active,label+' settle');assert.equal(resolveOperation(next,r),next,label+' duplicate');
  assert.equal(next.day,c.day+1,label+' clock');
  const report=next.history.at(-1),money=report.dispatchFunding.net;
  assert.equal(next.funds-active.funds,money,label+' funding');
  assert.equal(report.dispatchFunding.version,2,label+' grade-linked receipt');
  assert.equal(report.operationScore,operationScore,label+' grade score');
  assert.equal(report.dispatchFunding.conductSupport,serious?0:({S:90,A:75,C:30,D:10,F:0}[grade]),label+' grade bonus');
  assert.ok(money>=q.minimum&&money<=q.maximum,label+' funding quote');
  assert.ok(next.dispatchAuthorizations.earned.length-c.dispatchAuthorizations.earned.length<=2,label+' authorization');
  if(serious)assert.equal(report.dispatchFunding.conductSupport,0,label+' serious harm support');
  for(const old of c.contracts)if(old.dispatchCase){
   const retained=next.contracts.find(n=>n.id===old.id);
   if(retained)assert.deepEqual(retained.dispatchCase,old.dispatchCase,label+' immutable '+old.id);
  }
  if(casualty){injured++;assert.ok(next.operators.find(o=>o.id===casualty).recoveryDays>0,label+' recovery');}
  if(fail)withdrawals++;recovered+=receipt.length;funding+=money;
  assert.ok(next.funds>=0,label+' negative funds');assert.deepEqual(weaponOwnershipIssues(next),[],label+' ownership');
  c=readCampaign(JSON.stringify(next));assert.ok(c,label+' save');
  for(const id of c.dispatchAuthorizations.earned)if(first[id]===undefined)first[id]=op;
  if(checkpoints.has(op))rows.push({op,day:c.day,standing:c.dispatchDepartment.standing,authorized:c.dispatchAuthorizations.earned.length,funds:c.funds,spent,funding,roster:c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').length,ready:calendarProjection(c).ready,capacity:campaignDeploymentCapacity(c),unavailable:c.operators.filter(o=>personnelReadiness(o)==='unavailable').length,withdrawals,injured,recovered,purchases:{...purchases},issued:{...issued}});
 }
 return {seed,style,first,rows,bands,routine,scales,risk,light,depth,understrength,sites};
}
const careers=[812,947,1201].flatMap(seed=>['clean','mixed','strained'].map(style=>audit(seed,style)));
assert.equal(careers.length,9);assert.ok(careers.every(c=>c.rows.at(-1).op===100));
assert.ok(careers.filter(c=>c.style==='clean').every(c=>c.rows.at(-1).injured===0));
assert.ok(careers.filter(c=>c.style!=='clean').every(c=>c.rows.at(-1).withdrawals>0&&c.rows.at(-1).injured>0));
console.log(JSON.stringify({method:'900 explicit synthetic settlements; actual HQ actions, generated maps and save reloads; not live combat',careers},null,2));
