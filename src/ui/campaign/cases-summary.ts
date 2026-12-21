import {mapSizeLabel} from '../../map-size.ts';
import {contractEnvironment} from '../../campaign-assignment-policy.ts';
import {recommendedDeploymentStrength} from '../../campaign-deployment-readiness.ts';
import {quoteIncidentFunding,projectedCareerFunding} from '../../dispatch-career-economy.ts';
import type {CampaignState,Contract} from '../../campaign-state.ts';
import {dispatchContinuity} from '../../briefing/dispatch-continuity.ts';
import {publicNarrativeFacts} from '../../briefing/dispatch-narrative.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {calendarProjection,responseIsDeferred,responseTiming,responseScheduleLabel,canReopenResponse,responseWindowView} from '../../dispatch-response-calendar.ts';
import {graphCaseLabel,graphSourceNarrative,validDispatchGraphCase} from '../../dispatch-campaign-graph.ts';
import {operationEnvironmentLabel} from '../../equipment-operation-environment.ts';
import {validRecoveredIntelReceipt} from '../../breach-optional-intel.ts';
import {campaignDeploymentSettings,campaignEnemyContext} from '../../campaign-rules.ts';
export const CASE_FILTERS=[['all','All'],['urgent','Priority'],['planned','Planned'],['related','Linked']] as const;
export type CaseFilter=typeof CASE_FILTERS[number][0];
export function filterCareerCases(c:CampaignState,filter:string,open=calendarProjection(c).open){
 return open.filter(k=>filter==='urgent'? !responseIsDeferred(k,c.day)&&(responseTiming(k)!=='planned'||k.deadline<=c.day+1):
  filter==='scheduled'?responseIsDeferred(k,c.day):filter==='planned'?responseIsDeferred(k,c.day)||responseTiming(k)==='planned'&&k.deadline>c.day+1:filter==='related'?!!k.followUpOf:true);
}
export function caseStatus(c:CampaignState,k:Contract){
 if(k.status==='available')return responseScheduleLabel(k,c.day);
 if(k.responseClosure)return responseScheduleLabel(k,c.day);
 return k.status==='completed'?'Completed':k.status==='failed'?'Unresolved':k.status==='accepted'?'Committed':'Window closed';
}
/** Use the same public map-intel setting deployment consumes. This is not
 * objective certainty, an estimate of opposition, or current room visibility. */
export function orderPlanningMap(c:CampaignState,k:Contract):string{
 const {intel}=campaignDeploymentSettings(c,k);
 return intel==='true-blind'?'No floor plan':intel==='exterior-known'?'Exterior layout only':'Floor plan available';
}
export function summarizeCareerCase(c:CampaignState,k:Contract){
 const narrative=publicNarrativeFacts(k);
 const title=campaignIncidentView(c,k).title;
 const window=responseWindowView(k,c.day);
 const environment=contractEnvironment(k,campaignEnemyContext('mission',c));
 return {id:k.id,title,location:k.region,lead:narrative?.report.lead??k.description,
  site:narrative?.place.label??k.assignment?.archetype.replace(/-/g,' ')??k.dispatchCase?.archetype.replace(/-/g,' ')??'Site',scale:mapSizeLabel(k.scale),
  conditions:operationEnvironmentLabel(environment),hasDeploymentTime:environment.deploymentMinute!==undefined,
  exceptionalConditions:environment.mode!=='day'||environment.power!=='supplied',
  deadlineLabel:window.deferred?'Scheduled day '+k.deferredUntil:window.priority==='emergency'?'Emergency · today':window.days===0?'Due today':window.days===1?'Due tomorrow':window.days+' days left',
  risk:['','Low','Moderate','High'][k.risk]+' risk',status:caseStatus(c,k),
  timing:window.label,window,objective:({clear:'Secure site',rescue:'Recover person',capture:'Apprehend subject',intel:'Recover evidence',hold:'Hold position'} as const)[k.kind],
  deadline:k.deadline,reward:quoteIncidentFunding(c,k),linked:!!k.followUpOf,
  funding:c.dispatchAuthorizations?projectedCareerFunding(c,k):null,
  investigationDepth:k.dispatchCase?.pressure?.version===2?k.dispatchCase.pressure.depth:null,
  recommended:recommendedDeploymentStrength(k),
  urgent:!responseIsDeferred(k,c.day)&&(responseTiming(k)!=='planned'||k.deadline<=c.day+1),
  selected:k.id===c.activeContractId};
}
/** Only persisted, revealed contracts and their recorded links. Never expand
 * the authored template or derive a future node from its ID. Missing archived
 * ancestors are represented explicitly, not fabricated. */
export function projectRevealedInvestigations(c:CampaignState){
 const byId=new Map(c.contracts.map(k=>[k.id,k]));
 const groups=new Map<string,{id:string;label:string;cases:Contract[]}>();
 for(const k of c.contracts){
  const graph=k.graph&&validDispatchGraphCase(k.graph,k)?k.graph:null;
  let root=graph?.rootId;
  if(!root&&k.followUpOf){
   let parent:Contract|undefined=k;const seen=new Set<string>();
   while(parent?.followUpOf&&!seen.has(parent.id)){seen.add(parent.id);root=parent.followUpOf;parent=byId.get(root);}
  }
  if(!root)continue;
  const g=groups.get(root)??{id:root,label:graphCaseLabel(k)??'Related responses',cases:[]};
  g.cases.push(k);groups.set(root,g);
 }
 return [...groups.values()].map(g=>{
  const root=byId.get(g.id);
  const nodes=[...new Map([...(root?[[root.id,root] as const]:[]),...g.cases.map(k=>[k.id,k] as const)]).values()];
  const edges=nodes.flatMap(k=>{
   const sources=k.graph&&validDispatchGraphCase(k.graph,k)?k.graph.sources:k.followUpOf?[{contractId:k.followUpOf}]:[];
   const links=dispatchContinuity(c,k);
   return sources.map(s=>{
    const link=links.find(l=>l.contractId===s.contractId);
    const report=c.history.find(r=>r.contractId===s.contractId);
    return {from:s.contractId,to:k.id,source:link?.title??'Earlier record unavailable',
     narrative:link?.provenance==='verified'&&'trigger' in s?graphSourceNarrative(k,s,report,false):link?.provenance==='recorded'?'Recorded related response':'Supporting source unavailable; relationship retained.',
     evidence:link?.provenance==='verified'?report?.recoveredEvidence?.find(r=>'receiptId' in s&&r.id===s.receiptId&&validRecoveredIntelReceipt(r))?.kind??null:null};
   });
  });
  return {id:g.id,label:g.label,nodes:nodes.map(k=>({contract:k,...summarizeCareerCase(c,k),reopen:canReopenResponse(c,k)})),edges};
 }).filter(g=>g.edges.length>0);
}
