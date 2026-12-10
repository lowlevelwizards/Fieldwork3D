import type {CampaignState} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-handlers.ts';
import {isDispatchPilot} from '../../dispatch-campaign-eligibility.ts';
import {initialDispatchDepartment,dispatchStandingTier} from '../../dispatch-department.ts';
import {historicalDispatchIncident} from '../../dispatch-incident-context.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {recoveredEvidenceSummary} from '../../breach-optional-intel.ts';
import {responseIsDeferred,responseScheduleLabel,canReopenResponse} from '../../dispatch-response-calendar.ts';
import {graphLocationLabel,graphSourceNarrative} from '../../dispatch-campaign-graph.ts';
import {dispatchCaseDossier} from '../../dispatch-case-dossier.ts';
import {dispatchCaseCloseout} from '../../dispatch-case-closeout.ts';
import {personnelProfile} from '../../campaign-personnel.ts';
import {sharedService} from '../../campaign-history.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';

/** Legacy-only chronicle; career uses its direct workspace. Preserve existing DOM and routes. */
export function createLegacyChronicle(c:CampaignState,dispatchHQ:boolean,handlers:Pick<CampaignHandlers,'openCampaignReplay'|'reopenResponse'>,selection:{id:string|null}){
  let serviceRecord:HTMLElement|null=null;
  if(isDispatchPilot(c)){
   const dept=c.dispatchDepartment??initialDispatchDepartment();
   const record=node('details','campaign-section campaign-dispatch-service');
   record.dataset.campaignDetail='service-record';
   record.append(node('summary','','DEPARTMENT SERVICE RECORD · '+dept.standing+'/100'));
   record.append(node('p','campaign-note',
    'OPERATIONAL STANDING · '+dept.standing+' / 100 · '+
    dispatchStandingTier(dept.standing)));
   record.append(node('p','campaign-note',
    'RESPONSES '+dept.responses+' · COMPLETED '+dept.successful+
    ' · DOCUMENTED REVIEWS '+dept.reviewed+' · HARM INCIDENTS '+
    dept.harmResponses));
   record.append(node('p','campaign-note',
    'RECORDED SURRENDERS '+dept.surrenders+
    ' · SUPPLEMENTAL OPERATING SUPPORT '+dept.operatingSupport+' CR'));
   if(dept.recognitions.length)record.append(node('p','campaign-note',
    'SERVICE RECOGNITIONS · '+dept.recognitions.join(' · ')));
   if(!c.dispatchDepartment)record.append(node('p','campaign-note',
    'PRE-D11 DISPATCH SAVE · service tracking begins after the next resolved operation.'));
   record.append(node('p','campaign-note',
    'Standing reflects operational results, not a legal finding. '+
    'Unreviewed incidents are not counted as civilian-harm-free.'));
   serviceRecord=record;
  }
  const chronicle=node('section','campaign-section campaign-chronicle');
  if(isDispatchPilot(c)){
   const dept=c.dispatchDepartment??initialDispatchDepartment();
   const standing=node('section','campaign-career-standing');
   const heading=node('div','campaign-career-standing-heading');
   heading.append(node('span','','DEPARTMENT STANDING'),node('strong','',dept.standing+'/100'));
   const track=node('div','campaign-career-standing-track');const progress=node('span');progress.style.width=dept.standing+'%';track.append(progress);
   const lastReceipt=c.history.at(-1)?.dispatchCareer;
   const tier=node('p','campaign-note',dispatchStandingTier(dept.standing));
   if(lastReceipt){const delta=lastReceipt.standingDelta;
    const change=node('span','campaign-standing-change',(delta>0?'+':'')+delta+' LAST RESPONSE');
    change.dataset.direction=delta<0?'down':delta>0?'up':'steady';tier.append(change);}
   standing.append(heading,track,tier);
   chronicle.append(standing);
   const glance=node('div','campaign-service-glance');
   const openInvestigations=new Set(c.contracts.filter(k=>k.graph&&
    (k.status==='accepted'||k.status==='available'&&k.deadline>=c.day)).map(k=>k.graph!.rootId)).size;
   for(const [label,value] of [
    ['RESPONSES COMPLETED',dept.successful+' / '+dept.responses],
    ['DOCUMENTED REVIEWS',String(dept.reviewed)],
    ['RECORDED SURRENDERS',String(dept.surrenders)],
    ['OPEN INVESTIGATIONS',String(openInvestigations)]
   ]){
    const cell=node('div');cell.append(node('small','',label),node('strong','',value));glance.append(cell);
   }
   chronicle.append(glance);
   if(dept.recognitions.length){
    const honors=node('section','campaign-career-honors');
    honors.append(node('h3','','DEPARTMENT RECOGNITION'));
    for(const recognition of dept.recognitions)honors.append(node('span','campaign-distinction',recognition));
    chronicle.append(honors);
   }
   chronicle.append(node('h2','','RESPONSE HISTORY'));
  }else chronicle.append(node('h2','','UNIT CHRONICLE'));
  if(c.history.length===0)chronicle.append(node('p','campaign-note',
   'First shift · no completed responses recorded yet.'));
  const recentReports=c.history.slice(-8).reverse();
  const operationBoard=node('div','campaign-operation-board campaign-uxr-record-index');
  const renderOperation=(report:(typeof c.history)[number])=>{
   const contract=c.contracts.find(k=>k.id===report.contractId);
   const incident=historicalDispatchIncident(c,report);
   const fallback=isDispatchPilot(c)?
    'UNCLASSIFIED DISPATCH OPERATION · '+report.contractId.toUpperCase():'Operation';
   const article=node('article','campaign-operation-record');
   const heading=node('div','campaign-operation-record-heading');
   const identity=node('div','campaign-operation-record-identity');
   identity.append(node('small','','DAY '+report.day),
    node('strong','',incident?.title??(contract?
     campaignIncidentView(c,contract).title:fallback)));
   heading.append(identity,node('span','campaign-operation-outcome',report.outcome.toUpperCase()));
   article.append(heading);
   const facts=node('div','campaign-operation-facts');
   facts.append(node('span','','GRADE '+report.grade),
    node('span','',report.participatingIds.length+' OPERATORS'));
   article.append(facts);
   if(report.replayId&&handlers.openCampaignReplay)article.append(button('WATCH REPLAY',
    ()=>handlers.openCampaignReplay?.(report.replayId!),'campaign-landing-link'));
   if(report.recoveredEvidence?.length)article.append(node('p','campaign-note',
    'RECOVERED EVIDENCE · '+recoveredEvidenceSummary(report.recoveredEvidence)));
   // Technical references and after-action evidence remain accessible
   // without forcing eight separate expanded report bodies into the log.
   const recordDetail=node('details','campaign-operation-detail');
   recordDetail.dataset.campaignDetail='operation:'+report.id;
   const recordSummary=node('summary','','OPERATION DETAILS');
   recordSummary.setAttribute('aria-label',
    'Operation details: '+(incident?.title??(contract?
     campaignIncidentView(c,contract).title:fallback))+' · DAY '+report.day);
   recordDetail.append(recordSummary);
   const involved=report.participatingIds.map(id=>
    c.operators.find(o=>o.id===id)?.callsign??id);
   recordDetail.append(node('p','campaign-operation-participants',
    'PARTICIPATING · '+(involved.join(' · ')||'NONE RECORDED')));
   if(incident)recordDetail.append(node('small','campaign-operation-reference',incident.reference));
   if(incident&&(report.dispatchForce||report.dispatchCareer)){
    const detail=node('details','campaign-operation-evidence');
    detail.append(node('summary','','AFTER-ACTION RECORD'));
    if(report.dispatchForce)detail.append(node('p','campaign-note',
     (report.dispatchForce.blueCivilianInjured+report.dispatchForce.blueCivilianDown>0?
      'CIVILIAN HARM RECORDED':'NO SQUAD CIVILIAN HARM RECORDED')+
      ' · '+report.dispatchForce.surrenders+' SURRENDERS'+
       (report.dispatchForce.blueCivilianNearMisses?' · '+report.dispatchForce.blueCivilianNearMisses+' NEAR MISSES':'')));
    if(report.dispatchCareer)detail.append(node('p','campaign-note',
     'STANDING '+(report.dispatchCareer.standingDelta>0?'+':'')+
     report.dispatchCareer.standingDelta+' → '+report.dispatchCareer.standingAfter+
     ' · SUPPORT +'+report.dispatchCareer.operatingSupport+' CR'));
    recordDetail.append(detail);
   }
   article.append(recordDetail);
   return article;
  };
  // UXR-07: chronological scan lives in compact rows. Only one complete
  // authoritative report is inspected; old history remains lazy below.
  const inspected=node('section','campaign-uxr-record-inspector');
  if(recentReports.length){
   const selected=c.history.find(report=>report.id===selection.id);
   const initial=selected?recentReports.findIndex(report=>report.id===selected.id):-1;
   let current=initial<0?0:initial;
   const recordButtons:HTMLButtonElement[]=[];
   const inspect=(index:number)=>{
    current=index;
    const report=recentReports[current];
    if(!report)return;
    selection.id=report.id;
    for(let i=0;i<recordButtons.length;i++)
     recordButtons[i].setAttribute('aria-current',i===current?'true':'false');
    inspected.replaceChildren(renderOperation(report));
   };
   for(let i=0;i<recentReports.length;i++){
    const report=recentReports[i];
    const contract=c.contracts.find(k=>k.id===report.contractId);
    const incident=historicalDispatchIncident(c,report);
    const title=incident?.title??(contract?
     campaignIncidentView(c,contract).title:'Operation');
    // Read-only selection uses the shared button helper and report projection.
    const record=button('',()=>inspect(i),'campaign-uxr-record-row');
    record.append(node('span','campaign-uxr-record-day','DAY '+report.day),
     node('span','campaign-uxr-record-title',title),
     node('span','campaign-uxr-record-result',
      report.outcome.toUpperCase()+' · '+report.grade));
    record.setAttribute('aria-label','Inspect day '+report.day+' · '+title+
     ' · '+report.outcome+' · grade '+report.grade);
    record.dataset.reportId=report.id;
   recordButtons.push(record);operationBoard.append(record);
   }
   chronicle.append(node('p','campaign-operation-count',
    'LATEST '+recentReports.length+' OF '+c.history.length+' RECORDED OPERATION'+
    (c.history.length===1?'':'S')),operationBoard,inspected);
   inspect(current);
   if(isDispatchPilot(c))operationBoard.classList.add('campaign-career-rail');
  }
  if(c.history.length>recentReports.length){
   const older=node('details','campaign-operation-more');
   older.dataset.campaignDetail='more-history';
   older.append(node('summary','',
    'VIEW '+(c.history.length-recentReports.length)+' EARLIER OPERATION'+
    (c.history.length-recentReports.length===1?'':'S')));
   const olderBoard=node('div','campaign-operation-board');
   older.append(olderBoard);
   // Build older cards only when requested. Large campaigns keep a light first view.
   older.addEventListener('toggle',()=>{
    if(!older.open||olderBoard.childElementCount)return;
    for(const report of c.history.slice(0,-8).reverse())
     olderBoard.append(renderOperation(report));
   });
   chronicle.append(older);
   if(isDispatchPilot(c))focusCampaignDetail(older,'EARLIER OPERATIONS');
  }
  if(isDispatchPilot(c)){
   const investigation=node('details','campaign-investigation-route');
   investigation.append(node('summary','','INVESTIGATIONS'));
   const roots=c.contracts.filter(k=>k.graph?.nodeId==='opening'&&
    (k.status!=='available'&&k.status!=='accepted'||k.deadline<c.day||
     c.contracts.some(other=>other.id!==k.id&&other.graph?.rootId===k.id)));
   if(!roots.length)investigation.append(node('p','campaign-note','Connected case history appears when responses are resolved or new leads are discovered.'));
   for(const root of roots){
    const cases=c.contracts.filter(k=>k.graph?.rootId===root.id);
    const group=node('details','campaign-investigation-group');
    group.append(node('summary','',campaignIncidentView(c,root).title+
     (cases.length>1?' · '+cases.length+' REVEALED RESPONSES':'')));
    for(const k of cases){
     const row=node('article','campaign-investigation-entry');
     const status=k.responseClosure||responseIsDeferred(k,c.day)?responseScheduleLabel(k,c.day):k.status==='available'&&k.deadline<c.day?'EXPIRED':k.status.toUpperCase();
     row.append(node('strong','',campaignIncidentView(c,k).title),
      node('p','campaign-note',status+' · '+(graphLocationLabel(k)?.split(' · ')[0]??k.region)));
     for(const source of k.graph?.sources??[]){
      const parent=cases.find(p=>p.id===source.contractId);
      row.append(node('p','campaign-note',(parent?campaignIncidentView(c,parent).title:'Earlier response')+
       ' — '+graphSourceNarrative(k,source,c.history.find(r=>r.contractId===source.contractId))));
     }
     if(handlers.reopenResponse&&canReopenResponse(c,k))row.append(button('REOPEN PLANNED FOLLOW-UP · 2 DAY WINDOW',()=>handlers.reopenResponse?.(k.id)));
     group.append(row);
    }
    investigation.append(group);
   }
   if(roots.length){
    chronicle.append(investigation);
    focusCampaignDetail(investigation,'INVESTIGATION HISTORY');
   }
   // Recent linked operations are optional, compact, and derived from real reports.
   const linked=c.contracts.filter(k=>k.followUpOf&&
    c.history.some(report=>report.contractId===k.id)).slice(-8).reverse();
   if(linked.length){
    const trail=node('details','campaign-case-history');
    trail.dataset.campaignDetail='related-cases';
    trail.append(node('summary','',
     'RELATED CASE HISTORY · '+linked.length+' RECENT OPERATION'+
     (linked.length===1?'':'S')));
    for(const operation of linked){
     const dossier=dispatchCaseDossier(c,operation);
     const report=c.history.find(row=>row.contractId===operation.id);
     const prior=dossier?.related.at(-1);
     trail.append(node('p','campaign-note',
      'DAY '+(report?.day??'?')+' · '+campaignIncidentView(c,operation).title+
      ' · '+(report?.outcome.toUpperCase()??'OUTCOME UNRECORDED')+
      ' · PRIOR: '+(prior?.title??'RECORD UNAVAILABLE')+
      ' ('+(prior?.outcome.toUpperCase()??'UNKNOWN')+')'));
    }
    chronicle.append(trail);
   }
   // A read-only comparison of reported leads and settled outcome evidence.
   // Closed by default: the primary eight-operation log stays compact.
   const closeouts=c.history.slice(-4).reverse()
    .map(report=>dispatchCaseCloseout(c,report))
    .filter((entry):entry is NonNullable<typeof entry>=>!!entry);
   if(closeouts.length){
    const notes=node('details','campaign-case-history');
    notes.dataset.campaignDetail='closeout-notes';
    notes.append(node('summary','',
     'OPERATION CLOSEOUT NOTES · '+closeouts.length+' RECENT'));
    for(const entry of closeouts){
     const item=node('div','campaign-case-closeout');
     item.append(node('strong','',
      'DAY '+entry.day+' · '+entry.title));
     item.append(node('p','campaign-note',
      'REPORTED / UNCONFIRMED · '+entry.reported));
     item.append(node('p','campaign-note',
      'RECORDED OUTCOME · '+entry.recorded));
     item.append(node('p','campaign-note',
      'FORCE EVIDENCE · '+entry.forceEvidence));
     item.append(node('p','campaign-note',
      'CASE RELATIONSHIP · '+entry.relationship));
     notes.append(item);
    }
    chronicle.append(notes);
   }
   const awarded=c.history.slice(-8).flatMap(h=>
    h.dispatchCareer?.recognitions.map(name=>({
     id:h.id,name,day:h.day
    }))??[]);
   for(const earned of awarded.slice(-3).reverse())
    chronicle.append(node('p','campaign-note',
     'DAY '+earned.day+' · UNIT RECOGNITION: '+earned.name));
  }
  const highlights=c.journal.filter(e=>
   ['wounded','first-deployment','first-success','objective','intel','down','distinction',
    'operator-missing','operator-recovered','casualty-evacuated','operator-deceased',
    'return-to-duty','restricted-duty','medical-unavailable','lasting-injury','medical-follow-up']
    .includes(e.kind)).slice(-6).reverse();
  if(highlights.length){
   const timeline=node('details','campaign-career-timeline');
   timeline.dataset.campaignDetail='personnel-milestones';
   timeline.append(node('summary','',
    'PERSONNEL MILESTONES · '+highlights.length+' RECENT · DAY '+highlights[0].day));
   const entries=node('div','campaign-career-events');
   for(const event of highlights){
    const person=c.operators.find(o=>o.id===event.operatorId);
    const item=node('article','campaign-career-event');
    item.dataset.kind=event.kind;
    const date=node('span','campaign-career-day','DAY '+event.day);
    const body=node('div','campaign-career-content');
    body.append(node('strong','',person?.callsign??event.operatorId),
     node('p','',event.detail));
    item.append(date,body);entries.append(item);
   }
   timeline.append(entries);chronicle.append(timeline);
  }
  const retirees=c.operators.filter(o=>
   o.status==='retired'||o.status==='lost');
  if(retirees.length){
   const archive=node('section','campaign-career-archive');
   archive.append(node('h3','','SERVICE ARCHIVE'));
   for(const operator of retirees){
    const record=node('article','campaign-archive-record');
    record.dataset.status=operator.status;
    const identity=node('div','campaign-archive-identity');
    const portrait=node('span','campaign-uxr-reserve-avatar',operator.callsign.slice(0,2));portrait.dataset.campaignPortrait=operator.id;
    identity.append(portrait,node('strong','',operator.serviceName??operator.callsign),
     node('span','',operator.confirmedDeathOperationId?'DECEASED · DAY '+operator.confirmedDeathDay:
      operator.missingSinceOperationId&&operator.status==='lost'?'MISSING · FATE UNCONFIRMED':operator.status.toUpperCase()));
    const metrics=node('div','campaign-archive-metrics');
    metrics.append(node('span','',operator.missions+' DEPLOYMENTS'),
     node('span','',operator.successful+' SUCCESSES'));
    record.append(identity,metrics);
    const history=node('details','campaign-inline-service');history.append(node('summary','','SERVICE RECORD'),
     node('p','campaign-note',operator.background+' · '+personnelProfile(operator).experience));
    for(const link of sharedService(c,operator.id).slice(0,3)){
     const teammate=c.operators.find(p=>p.id===link.id);
     history.append(node('p','campaign-note',(teammate?.serviceName??teammate?.callsign??link.id)+' · '+link.count+' shared operations'+(link.rescues?' · '+link.rescues+' verified recoveries':'')));
    }
    for(const event of c.journal.filter(e=>e.operatorId===operator.id).slice(-12).reverse())history.append(node('p','campaign-note','DAY '+event.day+' · '+event.detail));
    record.append(history);archive.append(record);
   }
   chronicle.append(archive);
  }
  if(serviceRecord)chronicle.append(serviceRecord);
  if(dispatchHQ){
   const archiveRoute=node('details','campaign-career-archive-route');
   archiveRoute.append(node('summary','','SERVICE HISTORY & DEPARTMENT'));
   for(const child of Array.from(chronicle.children)){
    if(child.matches('.campaign-career-timeline,.campaign-case-history,.campaign-career-archive,.campaign-dispatch-service')||
     child.matches('p.campaign-note')&&c.history.length)archiveRoute.append(child);
   }
   if(archiveRoute.childElementCount>1){chronicle.append(archiveRoute);focusCampaignDetail(archiveRoute,'SERVICE HISTORY',c.history.length?'page':'sheet');}

  }
  return chronicle;
}
