import {commandRewardChanges,commandRewardRequirement,validCommandCatalog,type CommandCatalog} from './operations-command-rewards.ts';
import {validRecoveredIntelReceipt} from './breach-optional-intel.ts';
/** Profile-driven command progression. No world, inventory, DOM or settlement
 * side effects. The existing campaign result transaction is the sole caller. */
import {GRADE_CONSEQUENCES,gradedOperation,type OperationGrade} from './breach-operation-grade.ts';
import {advanceCareerStanding,advanceCareerMerit,eligibleCareerGate,careerWhole,careerNetFunding,type CareerGate} from './career-progression-core.ts';
import type {CampaignReport,Contract} from './campaign-state.ts';
const labels=['Standard issue','Expanded service','Modernized infantry','Specialized equipment','Advanced equipment','Veteran detachment'] as const;
const makeGates=():readonly (CareerGate&{label:string;deployment:number;roster:number})[]=>labels.map((label,i)=>({id:'tier-'+(i+1),label,merit:[0,28,63,119,189,273][i],successful:[0,3,7,14,22,32][i],standing:[0,45,55,65,75,85][i],requires:i?['tier-'+i]:[],deployment:[4,4,5,6,7,8][i],roster:[8,8,9,10,11,12][i]}));
export const COMMAND_PROFILES={operations:{gates:makeGates(),initialStanding:50,reviewFloor:35,meritMax:10000000,payout:{S:125,A:110,B:100,C:80,D:55,F:25} satisfies Record<OperationGrade,number>,seriousStanding:-16,seriousMerit:-12,withdrawalPercent:20}} as const;
export type CommandState=Readonly<{version:1;profile:'operations';confidence:number;merit:number;tier:1|2|3|4|5|6;catalog?:CommandCatalog}>;
export type CommandEvidence=Readonly<{version:1;playerCivilianDown:number;restrainedPersonImpacts:number}>;
export type CommandReceipt=Readonly<{version:1;before:CommandState;after:CommandState;successfulBefore:number;successfulAfter:number;verified:boolean;seriousHarm:boolean;confidenceDelta:number;meritDelta:number;allocation:number;payoutPercent:number;completion:number;recoverySupport:number;net:number}>;
const profile=COMMAND_PROFILES.operations;
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validCommandState(v:unknown):v is CommandState{
 return (exact(v,['version','profile','confidence','merit','tier'])||exact(v,['version','profile','confidence','merit','tier','catalog'])&&validCommandCatalog(v.catalog))&&v.version===1&&v.profile==='operations'&&careerWhole(v.confidence,100)&&careerWhole(v.merit,profile.meritMax)&&careerWhole(v.tier,6)&&v.tier>=1;
}
export function validCommandEvidence(v:unknown):v is CommandEvidence{
 return exact(v,['version','playerCivilianDown','restrainedPersonImpacts'])&&v.version===1&&careerWhole(v.playerCivilianDown,1000)&&careerWhole(v.restrainedPersonImpacts,1000000);
}
export function initialCommandState(legacyTier:CommandState['tier']=1):CommandState{
 return {version:1,profile:'operations',confidence:profile.initialStanding,merit:profile.gates[legacyTier-1].merit,tier:legacyTier};
}
export function commandCapacity(s:CommandState){return COMMAND_PROFILES[s.profile].gates[s.tier-1];}
export function commandProgress(s:CommandState,successful:number){
 const current=commandCapacity(s),next=profile.gates[s.tier]??null;
 return {current,next,successful,confidence:s.confidence,merit:s.merit,underReview:s.confidence<profile.reviewFloor};
}
export function commandFundingRange(base:number){return {minimum:Math.round(base*profile.payout.F/100),maximum:Math.round(base*profile.payout.S/100)};}
type ReportFacts=Pick<CampaignReport,'grade'|'operationScore'|'outcome'|'objective'|'disposition'|'evacuatedIds'|'casualties'|'extractedIds'|'participatingIds'|'recoveredEvidence'|'commandEvidence'>;
export function settleCommand(before:CommandState,successfulBefore:number,k:Pick<Contract,'reward'>,r:ReportFacts):{state:CommandState;receipt:CommandReceipt}{
 const performance=gradedOperation(r),verified=!!performance;
 const success=r.outcome==='success'&&r.objective;
 const seriousHarm=validCommandEvidence(r.commandEvidence)&&(r.commandEvidence.playerCivilianDown>0||r.commandEvidence.restrainedPersonImpacts>0);
 const effects=performance?GRADE_CONSEQUENCES[performance.grade]:null;
 const confidenceDelta=seriousHarm?profile.seriousStanding:success?(effects?.standing??0):Math.min(-3,effects?.standing??-3);
 const meritDelta=seriousHarm?profile.seriousMerit:success?(effects?.merit??0):Math.min(-2,effects?.merit??-2);
 const confidence=advanceCareerStanding(before.confidence,confidenceDelta),merit=advanceCareerMerit(before.merit,meritDelta,profile.meritMax);
 const successfulAfter=successfulBefore+Number(r.outcome==='success');
 const next=profile.gates[before.tier],earned=profile.gates.slice(0,before.tier).map(x=>x.id);
 const tier=(success&&verified&&!seriousHarm&&meritDelta>0&&confidence>=profile.reviewFloor&&next&&eligibleCareerGate(next,earned,confidence,merit,successfulAfter)?before.tier+1:before.tier) as CommandState['tier'];
 const nextReward=before.catalog&&commandRewardRequirement(before.catalog);
 const catalog=before.catalog&&nextReward&&success&&verified&&!seriousHarm&&meritDelta>0&&confidence>=profile.reviewFloor&&
  eligibleCareerGate({...nextReward,standing:profile.reviewFloor,requires:[]},before.catalog.earned,confidence,merit,successfulAfter)?
  {...before.catalog,earned:[...before.catalog.earned,nextReward.id]}:before.catalog;
 const state:CommandState={...before,confidence,merit,tier,...(catalog?{catalog}:{})};
 const allocation=k.reward;
 // Historical unscored successes retain their legacy base payment, but no
 // positive standing or merit. Serious harm removes any performance bonus.
 const payoutPercent=success?Math.min(seriousHarm?100:125,performance?profile.payout[performance.grade]:100):0;
 const completion=Math.round(allocation*payoutPercent/100);
 const evacuated=(r.evacuatedIds??[]).some(id=>r.participatingIds.includes(id)&&r.casualties.includes(id));
 const recovered=(r.recoveredEvidence??[]).some(validRecoveredIntelReceipt)&&!!r.extractedIds?.some(id=>r.participatingIds.includes(id));
 // Evidence receipts are validated by the existing result owner; no count-only support.
 const recoverySupport=!success&&verified&&!seriousHarm&&r.disposition==='withdrawn'&&(evacuated||recovered)?Math.round(allocation*(evacuated?profile.withdrawalPercent:profile.withdrawalPercent/2)/100):0;
 const net=careerNetFunding(completion,recoverySupport,0);
 return {state,receipt:{version:1,before,after:state,successfulBefore,successfulAfter,verified,seriousHarm,confidenceDelta,meritDelta,allocation,payoutPercent,completion,recoverySupport,net}};
}
export function validCommandReceipt(v:unknown,r:ReportFacts):v is CommandReceipt{
 if(!exact(v,['version','before','after','successfulBefore','successfulAfter','verified','seriousHarm','confidenceDelta','meritDelta','allocation','payoutPercent','completion','recoverySupport','net'])||v.version!==1||!validCommandState(v.before)||!validCommandState(v.after)||!careerWhole(v.successfulBefore,1000000)||!careerWhole(v.allocation,1000000000))return false;
 const expected=settleCommand(v.before,v.successfulBefore,{reward:v.allocation},r).receipt;
 const same=(a:CommandState,b:CommandState)=>a.version===b.version&&a.profile===b.profile&&a.confidence===b.confidence&&a.merit===b.merit&&a.tier===b.tier&&sameCommandCatalog(a.catalog,b.catalog);
 return same(expected.before,v.before)&&same(expected.after,v.after)&&Object.keys(expected).filter(k=>k!=='before'&&k!=='after').every(k=>expected[k as keyof CommandReceipt]===v[k]);
}
export const sameCommandCatalog=(a:CommandCatalog|undefined,b:CommandCatalog|undefined)=>a===b||
 !!a&&!!b&&a.force===b.force&&a.baseline===b.baseline&&a.earned.length===b.earned.length&&a.earned.every((id,i)=>id===b.earned[i]);
export const commandConfidenceLabel=(n:number)=>n<35?'Under review':n<50?'Developing':n<65?'Established':n<85?'Trusted':'Distinguished';
export function commandReceiptLabel(r:CommandReceipt){
 const signed=(n:number)=>(n>0?'+':'')+n;
 return 'COMMAND '+r.before.confidence+' → '+r.after.confidence+' ('+signed(r.after.confidence-r.before.confidence)+') · MERIT '+signed(r.after.merit-r.before.merit)+' · FUNDING '+r.net+' CR'+(commandRewardChanges(r.before.catalog,r.after.catalog).map(x=>' · AUTHORIZED '+x.label).join(''))+(r.after.tier>r.before.tier?' · COMMAND TIER '+r.after.tier:'')+(!r.verified?' · UNSCORED LEGACY RESULT':'');
}
