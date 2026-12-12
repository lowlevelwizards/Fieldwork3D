import type {CampaignState} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {projectCareerTeam,projectOperatorCondition} from './team-summary.ts';
import {createCareerAssignmentPicker,createCareerRosterRoute,operatorPortrait} from './team-assignment.ts';
import {createCareerOperatorInspector} from './team-inspector.ts';
import {campaignPerfEnabled,recordCampaignMeasure} from './workspace-lifecycle.ts';

export function createCareerTeam(c:CampaignState,a:{
 handlers:CampaignHandlers;selected:string|null;onSelect:(id:string|null)=>void;paint:(scope?:HTMLElement)=>void;
 sections:Map<string,string>;kitSections:Map<string,string>;openRecord:(id:string)=>void;openLoadout:(id:string)=>void;
}){
 const p=projectCareerTeam(c),root=node('section','campaign-section cxr-team');
 const deployment=node('section','cxr-team-deployment');
 const head=node('div','cxr-team-heading');
 head.append(node('h2','','Deployment team'),node('span','',c.squadIds.length+'/'+p.capacity+' assigned'));
 head.lastElementChild!.textContent=p.ready+'/'+c.squadIds.length+' ready · '+p.capacity+' slots';deployment.append(head);
 const picker=createCareerAssignmentPicker(c,a.handlers,()=>{route.open=true;});
 const tiles=node('div','campaign-assignment-slots campaign-uxr-squad-grid cxr-team-tiles');
 tiles.dataset.count=String(c.squadIds.length);
 tiles.style.setProperty('--cxr-team-columns',String(Math.max(1,Math.min(4,c.squadIds.length))));
 let selected=p.active.find(o=>o.id===a.selected)?.id??p.active.find(o=>c.squadIds.includes(o.id))?.id??p.active[0]?.id??null;
 const inspector=node('div','cxr-team-inspector-host');inspector.hidden=true;
 const overview=node('div','cec-team-overview');
 const manage=node('div','cec-deployment-actions');manage.hidden=true;
 let managing=false;let overviewScroll=0;
 const manageToggle=button('Manage deployment',()=>{managing=!managing;manage.hidden=!managing;manageToggle.textContent=managing?'Done':'Manage deployment';manageToggle.setAttribute('aria-expanded',String(managing));});manageToggle.disabled=p.locked;manageToggle.setAttribute('aria-expanded','false');
 const back=button('‹ Back to team',()=>{inspector.hidden=true;overview.hidden=false;root.dataset.inspecting='false';a.onSelect(null);const grid=root.closest<HTMLElement>('.campaign-grid');if(grid)grid.scrollTop=overviewScroll;const origin=Array.from(overview.querySelectorAll<HTMLElement>('[data-operator-id]')).find(el=>el.dataset.operatorId===selected)?.querySelector<HTMLElement>('button')??Array.from(overview.querySelectorAll<HTMLButtonElement>('button[data-operator-id]')).find(el=>el.dataset.operatorId===selected);origin?.focus({preventScroll:true});},'cec-profile-back');
 function select(id:string){
  const o=p.active.find(o=>o.id===id);if(!o)return;
  selected=id;a.onSelect(id);
  for(const tile of tiles.querySelectorAll<HTMLElement>('.campaign-uxr-slot')){
   const active=tile.dataset.operatorId===id;tile.dataset.selected=String(active);
   tile.querySelector('button.campaign-uxr-slot-main')?.setAttribute('aria-pressed',String(active));
  }
  if(!overview.hidden)overviewScroll=root.closest<HTMLElement>('.campaign-grid')?.scrollTop??0;
  inspector.hidden=false;overview.hidden=true;root.dataset.inspecting='true';
  if(inspector.lastElementChild instanceof HTMLElement&&inspector.lastElementChild.dataset.operatorId===id){a.paint();return;}
  const start=performance.now();
  inspector.replaceChildren(back,createCareerOperatorInspector(c,o,{handlers:a.handlers,paint:a.paint,openLoadout:a.openLoadout,openRecord:a.openRecord,sections:a.sections,kitSections:a.kitSections}));
  if(campaignPerfEnabled())recordCampaignMeasure('mount:operator',performance.now()-start,inspector.querySelectorAll('*').length);
  const grid=root.closest<HTMLElement>('.campaign-grid');
  if(grid)grid.scrollTop=0;
  a.paint();
 }
 for(const [i,o] of p.assigned.entries()){
  const condition=o?projectOperatorCondition(o):null;
  const active=o!==null&&p.active.some(x=>x.id===o.id);
  const tile=node('div','campaign-uxr-slot');tile.dataset.operatorId=o?.id??'';tile.dataset.selected=String(!!a.selected&&o?.id===selected);
  const inspect=button('',()=>active?select(o.id):picker.open(i),'campaign-uxr-slot-main');
  inspect.disabled=!active&&p.locked;inspect.setAttribute('aria-pressed',String(!!a.selected&&o?.id===selected));
  inspect.setAttribute('aria-label',active?'Inspect '+o.callsign+' · squad slot '+(i+1):'Replace unavailable operator in squad slot '+(i+1));
  const top=node('span','campaign-uxr-slot-top');
  top.append(node('span','','0'+(i+1)),node('span','',condition?.label??'Empty'));
  inspect.dataset.readiness=condition?.duty==='fit'?'ready':condition?.duty==='restricted'?'restricted':active?'recovering':'unavailable';
  inspect.append(top,active?operatorPortrait(c,o):node('div','campaign-uxr-slot-avatar','—'),node('strong','',o?.callsign??'Unassigned'));
  const change=button('Change slot '+(i+1),()=>picker.open(i),'cxr-team-change');change.disabled=p.locked;change.setAttribute('aria-label','Change squad slot '+(i+1));
  tile.append(inspect);manage.append(change);tiles.append(tile);
 }
 deployment.append(tiles,manageToggle,manage);
 if(c.squadIds.length<p.capacity&&!p.locked)manage.append(button('+ Add operator',()=>picker.open(c.squadIds.length),'cxr-team-add'));
 if(p.locked)deployment.append(node('small','campaign-note','Assignments locked during deployment.'));
 const route=createCareerRosterRoute(c,a.handlers,select,a.paint,true);
 const management=node('div','cxr-team-management');management.append(route.reserveOverview,route);
 if(!p.locked&&!p.ready&&!p.readyReserves&&a.handlers.recoveryBreak)management.append(button('Review recovery break',a.handlers.recoveryBreak,'cxr-team-text-action'));
 overview.append(deployment,management);root.append(overview,inspector,picker.dialog);
 if(a.selected&&selected)select(selected);
 return {root,select};
}
