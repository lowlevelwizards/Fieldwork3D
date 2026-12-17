import {operationsForce,isOperationsCareer} from '../../operations-campaign-profile.ts';
import {responseIsQueued} from '../../dispatch-response-calendar.ts';
import {campaignIntelBalance,contractObjectiveIntel,contractThreatIntel,reconContract,researchContractThreat,type CampaignState,type Contract} from '../../campaign-state.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';

export function createCaseIntelligence(c:CampaignState,k:Contract,a:{recon:()=>void;research?:()=>void}){
 const root=node('section','campaign-case-intel-actions cxr-case-analysis');
 const available=campaignIntelBalance(c,k.id),title=campaignIncidentView(c,k).title;
 const operations=isOperationsCareer(c),currency=operationsForce(c)?'support':'intel';
 root.append(node('h3','',operations?'Recon & research':'Evidence analysis'),node('p','campaign-note',operations?available+' '+currency+' available. Reports do not reveal live positions.':available+' related evidence available. Analysis only improves the recorded report; it does not reveal live positions.'));
 const objective=contractObjectiveIntel(k),threat=contractThreatIntel(k);
 const group=(label:string,value:string,certainty:string)=>{
  const section=node('section','campaign-intel-group');
  const fact=node('div','campaign-intel-fact');fact.dataset.certainty=certainty;
  fact.append(node('span','',label),node('strong','',value));section.append(fact);root.append(section);return section;
 };
 const o=group('Objective location',objective.toUpperCase(),objective);
 if(objective!=='confirmed'&&k.status==='available'&&!responseIsQueued(k)&&!c.activeContractId){
  const cost=objective==='unknown'?1:2;
  const b=button((objective==='unknown'?'Narrow search area':'Confirm objective room')+' · '+cost+' '+currency,a.recon);
  b.disabled=reconContract(c,k.id)===c;b.setAttribute('aria-label','Improve objective intelligence for '+title+' · '+cost+' '+currency);o.append(b);
 }
 const t=group('Threat report',({low:'LIMITED',medium:'PARTIAL',high:'DETAILED'} as const)[threat],threat==='high'?'detailed':threat==='medium'?'approximate':'unknown');
 if(threat!=='high'&&k.status==='available'&&!responseIsQueued(k)&&!c.activeContractId&&a.research){
  const cost=threat==='low'?1:2;
  const b=button('Research report · '+cost+' '+currency,a.research);
  b.disabled=researchContractThreat(c,k.id)===c;b.setAttribute('aria-label','Research threat intelligence for '+title+' · '+cost+' '+currency);t.append(b);
 }
 return root;
}
