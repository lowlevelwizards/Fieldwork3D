/** CORE 0 pressure baseline: real policy/settlement calls with synthetic reports.
 * node --experimental-strip-types scripts/audit-campaign-pressure.mjs [--sites]
 * No browser, live combat, or actual player telemetry. --sites adds slow
 * generation samples; it does not reproduce every deployment option.
 */
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
import {initialAuthorizations,advanceAuthorizations,validAuthorizationState,validAuthorizationReceipt,CAPABILITIES,authorizationReceiptIds} from '../src/dispatch-career-authorizations.ts';
import {careerOfferBand} from '../src/dispatch-career-case-policy.ts';
import {CAREER_CASE_BANDS} from '../src/dispatch-career-case-band.ts';
import {campaignDeploymentCapacity,rosterCapacity} from '../src/campaign-personnel-readiness.ts';
import {recommendedDeploymentStrength} from '../src/campaign-deployment-readiness.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';

const checkpoints=new Set([3,5,10,15,25,50,100]);
const evidence={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};
const add=(obj,key)=>{obj[key]=(obj[key]??0)+1;};
const bands=(c,related=false)=>{
 const result={};
 for(let i=1;i<=512;i++)add(result,String(careerOfferBand(c,i,related)));
 return result;
};
function authorizationEnvelope(score){
 let state=initialAuthorizations();const first={};
 for(let op=1;op<=100;op++){
  const next=advanceAuthorizations(state,{version:1,score,requestedDelta:0,seriousHarm:false,factors:[]},{standing:100});
  assert.ok(validAuthorizationState(next.state));assert.ok(validAuthorizationReceipt(next.receipt));
  for(const id of authorizationReceiptIds(next.receipt))first[id]=op;
  state=next.state;
 }
 return {score,first,remaining:CAPABILITIES.length-state.earned.length};
}
function auditCareer(seed,policy){
 let c=newDispatchPatrolCareer(seed,false);
 const first={},rows=[],offers={},chosen={},lighting={},factions={},siteResults=[];
 let totalFunding=0,understrength=0,stop=null;
 for(let op=1;op<=100;op++){
  const board=calendarProjection(c);
  for(const k of board.actionable)add(offers,String(k.dispatchCase?.careerBand??'unbanded'));
  const k=policy==='related-first'?(board.actionable.find(k=>k.followUpOf)??board.actionable[0]):board.actionable[0];
  if(!k){stop='no actionable case at operation '+op;break;}
  add(chosen,String(k.dispatchCase?.careerBand??'unbanded')+'|'+k.scale+'|risk'+k.risk+'|'+(k.dispatchCase?.pressure?.version===2?'investigation-'+k.dispatchCase.pressure.depth:k.dispatchCase?.pressure?.tier??'legacy'));
  if(recommendedDeploymentStrength(k)>board.assigned)understrength++;
  const env=campaignEnvironment(k.seed,'civilian',k.dispatchCase?.careerBand,k.dispatchCase?.environmentPolicy,k.dispatchCase?.pressure);
  add(lighting,env.mode);
  if(process.argv.includes('--sites')&&checkpoints.has(op)){
   const site=generateSite(k.seed,k.scale,undefined,{risk:k.risk,mission:k.kind,
    livingNpc:true,enableCivilians:true,enableIncidentIntent:true,forceContext:'civilian',
    incidentId:k.dispatchCase?.incidentId,strictIncident:!!k.dispatchCase?.incidentId,
    archetype:k.dispatchCase?.archetype,careerBand:k.dispatchCase?.careerBand,pressure:k.dispatchCase?.pressure,
    hostileLimit:k.dispatchCase?.hostileLimit},{archetype:k.dispatchCase?.archetype});
   const plan=site.encounter;
   for(const g of plan?.groups??[])add(factions,g.behaviorProfile??'unknown');
   siteResults.push({operation:op,seed:k.seed,target:plan?.hostileBudget??null,
    placed:plan?.actors.length??null,civilians:plan?.neutrals?.length??null,
    exterior:plan?.actors.filter(a=>a.zoneId?.startsWith('exterior:')).length??null,
    errors:auditSite(site).errors});
  }
  const fail=policy==='mixed'&&op%4===0;
  const report={id:'pressure-audit-'+seed+'-'+op,contractId:k.id,day:c.day,
   outcome:fail?'failure':'success',grade:fail?'D':'B',elapsed:60,objective:!fail,
   participatingIds:c.squadIds,casualties:[],events:[],dispatchConductEvidence:evidence,
   ...(fail?{disposition:'withdrawn',objectiveSecured:false}:{})};
  const accepted=acceptContract(c,k.id);
  if(accepted.activeContractId!==k.id){stop='acceptance blocked at operation '+op;break;}
  const done=resolveOperation(accepted,report);
  assert.notEqual(done,accepted,'settlement must advance');
  assert.equal(resolveOperation(done,report),done,'settlement must be idempotent');
  assert.ok(readCampaign(JSON.stringify(done)),'settled state must roundtrip');
  c=done;
  const latest=c.history.at(-1);
  totalFunding+=latest?.dispatchFunding?.net??0;
  for(const id of c.dispatchAuthorizations.earned)if(first[id]===undefined)first[id]=op;
  if(checkpoints.has(op))rows.push({operation:op,day:c.day,standing:c.dispatchDepartment.standing,
   funds:c.funds,totalFunding,authorized:c.dispatchAuthorizations.earned.length,
   deployment:campaignDeploymentCapacity(c),roster:rosterCapacity(c),
   ready:calendarProjection(c).ready,independentBandSamples:bands(c),relatedBandSamples:bands(c,true)});
 }
 return {seed,policy,first,rows,offers,chosen,lighting,understrength,stop,factions,siteResults};
}
const result={method:'synthetic reports; no discretionary spending or simulated combat; offers counted per board observation, not unique incidents',
 bandDefinitions:CAREER_CASE_BANDS,authorizationEnvelopes:[100,85,70].map(authorizationEnvelope),
 careers:[812,947,1201].flatMap(seed=>['priority-first','related-first','mixed'].map(policy=>auditCareer(seed,policy)))};
console.log(JSON.stringify(result,null,2));
