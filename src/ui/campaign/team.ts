import type {CampaignState} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {projectCareerTeam,projectOperatorCondition} from './team-summary.ts';
import {createCareerAssignmentPicker,createCareerRosterRoute,operatorPortrait} from './team-assignment.ts';
import {createCareerOperatorInspector} from './team-inspector.ts';
import {campaignPerfEnabled,recordCampaignMeasure} from './workspace-lifecycle.ts';

export function createCareerTeam(c:CampaignState,a:{
 handlers:CampaignHandlers;selected:string|null;onSelect:(id:string)=>void;paint:(scope?:HTMLElement)=>void;
 sections:Map<string,string>;kitSections:Map<string,string>;openRecord:(id:string)=>void;openLoadout:(id:string)=>void;
}){
 const p=projectCareerTeam(c),root=node('section','campaign-section cxr-team');
 const deployment=node('section','cxr-team-deployment');
 const head=node('div','cxr-team-heading');
 head.append(node('h2','','Deployment team'),node('span','',c.squadIds.length+'/'+p.capacity+' assigned'));
 deployment.append(head,node('p','campaign-note',p.ready+' / '+c.squadIds.length+' deployable'+(p.restricted?' · '+p.restricted+' restricted':'')));
 const picker=createCareerAssignmentPicker(c,a.handlers,()=>{route.open=true;});
 const tiles=node('div','campaign-assignment-slots campaign-uxr-squad-grid cxr-team-tiles');
 tiles.dataset.count=String(c.squadIds.length);
 tiles.style.setProperty('--cxr-team-columns',String(Math.max(1,Math.min(4,c.squadIds.length))));
 let selected=p.active.find(o=>o.id===a.selected)?.id??p.active.find(o=>c.squadIds.includes(o.id))?.id??p.active[0]?.id??null;
 const inspector=node('div','cxr-team-inspector-host');
 function select(id:string){
  const o=p.active.find(o=>o.id===id);if(!o)return;
  selected=id;a.onSelect(id);
  for(const tile of tiles.querySelectorAll<HTMLElement>('.campaign-uxr-slot')){
   const active=tile.dataset.operatorId===id;tile.dataset.selected=String(active);
   tile.querySelector('button.campaign-uxr-slot-main')?.setAttribute('aria-pressed',String(active));
  }
  if(inspector.firstElementChild instanceof HTMLElement&&inspector.firstElementChild.dataset.operatorId===id)return;
  const start=performance.now();
  inspector.replaceChildren(createCareerOperatorInspector(c,o,{handlers:a.handlers,paint:a.paint,openLoadout:a.openLoadout,openRecord:a.openRecord,changeSlot:picker.open,sections:a.sections,kitSections:a.kitSections}));
  if(campaignPerfEnabled())recordCampaignMeasure('mount:operator',performance.now()-start,inspector.querySelectorAll('*').length);
  const grid=root.closest<HTMLElement>('.campaign-grid');
  if(grid&&inspector.getBoundingClientRect().top<grid.getBoundingClientRect().top-8)inspector.scrollIntoView({block:'start',behavior:'instant'});
  a.paint();
 }
 for(const [i,o] of p.assigned.entries()){
  const condition=o?projectOperatorCondition(o):null;
  const active=o!==null&&p.active.some(x=>x.id===o.id);
  const tile=node('div','campaign-uxr-slot');tile.dataset.operatorId=o?.id??'';tile.dataset.selected=String(o?.id===selected);
  const inspect=button('',()=>active?select(o.id):picker.open(i),'campaign-uxr-slot-main');
  inspect.disabled=!active&&p.locked;inspect.setAttribute('aria-pressed',String(o?.id===selected));
  inspect.setAttribute('aria-label',active?'Inspect '+o.callsign+' · squad slot '+(i+1):'Replace unavailable operator in squad slot '+(i+1));
  const top=node('span','campaign-uxr-slot-top');
  top.append(node('span','','0'+(i+1)),node('span','',condition?.label??'Empty'));
  inspect.dataset.readiness=condition?.duty==='fit'?'ready':condition?.duty==='restricted'?'restricted':active?'recovering':'unavailable';
  inspect.append(top,active?operatorPortrait(c,o):node('div','campaign-uxr-slot-avatar','—'),node('strong','',o?.callsign??'Unassigned'));
  const change=button('Change',()=>picker.open(i),'cxr-team-change');change.disabled=p.locked;change.setAttribute('aria-label','Change squad slot '+(i+1));
  tile.append(inspect,change);tiles.append(tile);
 }
 deployment.append(tiles);
 if(c.squadIds.length<p.capacity&&!p.locked)deployment.append(button('+ Add operator',()=>picker.open(c.squadIds.length),'cxr-team-add'));
 if(p.locked)deployment.append(node('small','campaign-note','Assignments locked during deployment.'));
 const route=createCareerRosterRoute(c,a.handlers,id=>{select(id);inspector.scrollIntoView({block:'start',behavior:'instant'});},a.paint);
 const management=node('div','cxr-team-management');management.append(route);
 if(p.active.some(o=>o.recoveryDays>0)&&a.handlers.standDown){
  const advance=button('Advance one duty day',a.handlers.standDown,'cxr-team-text-action');advance.disabled=p.locked;management.append(advance);
  if(!p.locked&&!p.ready&&!p.readyReserves&&a.handlers.recoveryBreak)management.append(button('Review recovery break',a.handlers.recoveryBreak,'cxr-team-text-action'));
 }
 root.append(deployment,management,inspector,picker.dialog);
 if(selected)select(selected);else inspector.append(node('p','campaign-note','No active operators. Open the department roster to recruit personnel.'));
 return {root,select};
}
