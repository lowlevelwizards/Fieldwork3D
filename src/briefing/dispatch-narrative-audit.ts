import type {Contract} from '../campaign-state.ts';
import {DISPATCH_D8_INCIDENT_IDS,dispatchIncidentDefinition} from '../dispatch-case-contract.ts';
import {assignDispatchCase} from '../dispatch-case-selection.ts';
import {shapeIndependentCareerOffer} from '../dispatch-career-case-policy.ts';
import {classifyIndependentResponse} from '../dispatch-response-calendar.ts';
import {campaignEnvironment,operationEnvironmentLabel} from '../equipment-operation-environment.ts';
import {retainDispatchNarrative,validDispatchNarrative} from './dispatch-narrative.ts';
import type {CareerCaseBand} from '../dispatch-career-case-band.ts';

const kinds:Contract['kind'][]=['clear','rescue','capture','intel','hold'];
/** Synthetic offer-policy census, not a campaign progression or world sim.
 * No site/session creation; samples cover existing independent case policy. */
export function auditDispatchNarratives(count=10000){
 const n=Math.max(1,Math.min(10000,Math.floor(Number.isFinite(count)?count:1)));
 const start=performance.now();
 const titles=new Set<string>(),leads=new Set<string>(),pairs=new Set<string>(),incidentIds=new Set<string>();
 const issues:string[]=[];
 const bands=Array.from({length:5},()=>({samples:0,timing:{} as Record<string,number>,environment:{} as Record<string,number>,titles:new Set<string>(),incidents:new Set<string>()}));
 const bump=(counts:Record<string,number>,key:string)=>counts[key]=(counts[key]??0)+1;
 let bytes=0,repeatedAdjacent=0,lastTitle='';
 for(let i=0;i<n;i++){
  const seed=(Math.imul(i+1,0x9e3779b1)>>>0)||1,band=(i%5) as CareerCaseBand;
  const base:Contract={id:'audit-'+i,seed,kind:kinds[Math.floor(i/5)%kinds.length],region:'Verdigris City',
   title:'Audit',description:'Audit',risk:1,scale:'small',intel:'unknown',reward:470,deadline:4,status:'available'};
  const k=shapeIndependentCareerOffer(assignDispatchCase(base),band);
  const timing=classifyIndependentResponse(k.kind,seed);
  k.responseTiming=band<=1?'planned':timing.responseTiming;
  k.offeredDay=1;k.deadline=1+(band<=1?3:timing.days);
  const saved=retainDispatchNarrative(k),p=saved.narrative;
  if(!p||!validDispatchNarrative(p,saved)){if(issues.length<30)issues.push(k.id+': invalid narrative');continue;}
  if(retainDispatchNarrative(saved)!==saved&&issues.length<30)issues.push(k.id+': identity replaced');
  titles.add(p.title);leads.add(p.lead);pairs.add(p.incidentId+'/'+p.building);incidentIds.add(p.incidentId);
  bytes+=JSON.stringify(p).length;
  if(lastTitle===p.title)repeatedAdjacent++;lastTitle=p.title;
  const b=bands[band];b.samples++;b.titles.add(p.title);b.incidents.add(p.incidentId);
  bump(b.timing,k.responseTiming);bump(b.environment,operationEnvironmentLabel(campaignEnvironment(seed,'civilian',band)));
 }
 const catalogPairs=DISPATCH_D8_INCIDENT_IDS.flatMap(id=>dispatchIncidentDefinition(id)!.buildings!.map(b=>id+'/'+b));
 return {samples:n,uniqueTitles:titles.size,uniqueLeads:leads.size,uniqueIncidentBuildings:pairs.size,
  eligibleIncidentBuildings:catalogPairs.length,incidents:[...incidentIds].sort(),repeatedAdjacent,
  averageSerializedCharacters:Math.round(bytes/n),elapsedMs:performance.now()-start,issues,
  bands:bands.map((b,band)=>({band,samples:b.samples,timing:b.timing,environment:b.environment,
   uniqueTitles:b.titles.size,uniqueIncidents:b.incidents.size}))};
}
