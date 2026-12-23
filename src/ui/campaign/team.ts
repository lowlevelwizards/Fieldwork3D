import {campaignDutyPolicy} from '../../campaign-personnel-readiness.ts';
import {assignOperatorToSlot,campaignRecruitCandidates,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';
import {personnelProfile} from '../../campaign-personnel.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {projectCareerTeam,projectOperatorCondition} from './team-summary.ts';
import {operatorPortrait} from './team-assignment.ts';
import {focusCampaignQuickKit,type QuickKitFocus} from './quick-kit.ts';
import {createCareerOperatorInspector} from './team-inspector.ts';
import {campaignPerfEnabled,recordCampaignMeasure} from './workspace-lifecycle.ts';
import './team-touch.css';

type Target={slot:number}|{reserve:string};
export function createCareerTeam(c:CampaignState,a:{
 handlers:CampaignHandlers;selected:string|null;restoreInspector?:string;quickKit?:string|null;quickKitFocus?:QuickKitFocus;onSelect:(id:string|null)=>void;paint:(scope?:HTMLElement)=>void;
 sections:Map<string,string>;openRecord:(id:string)=>void;openLoadout:(id:string)=>void;
}){
 const dispatch=c.rules?.template==='dispatch';
 const p=projectCareerTeam(c),root=node('section','campaign-section cxr-team cxr-touch-team');
 const overview=node('div','cec-team-overview');
 const deployment=node('section','cxr-team-deployment');
 const head=node('div','cxr-team-heading');
 head.append(node('h2','','Deployment team'),node('span','',p.ready+'/'+c.squadIds.length+' ready · '+p.capacity+' slots'));
 const tiles=node('div','campaign-assignment-slots campaign-uxr-squad-grid cxr-team-tiles');
 const canAdd=c.squadIds.length<p.capacity&&!p.locked;
 tiles.dataset.count=String(c.squadIds.length+(canAdd?1:0));
 tiles.style.setProperty('--cxr-team-columns',String(Math.max(1,Math.min(4,c.squadIds.length+(canAdd?1:0)))));
 const hint=node('p','campaign-note cxr-touch-hint');hint.setAttribute('role','status');
 const controls=node('div','cxr-touch-controls');controls.hidden=true;
 const identity=node('strong','');
 const inspector=node('div','cxr-team-inspector-host');inspector.hidden=true;
 let selected=p.active.find(o=>o.id===a.selected)?.id??null;
 // Restored selection is for inspection only; a fresh gesture arms a swap.
 let armed:string|null=null;
 let recruitChoice:number|null=null;
 const recruitControls=node('div','cxr-touch-recruit-controls');recruitControls.hidden=true;
 const candidateTiles=node('div','cxr-touch-candidate-grid');
 const targets=new Map<HTMLElement,Target>();
 const sources=new Map<HTMLElement,string>();
 const loadout=button('Loadout',()=>{if(selected)a.openLoadout(selected);});
 loadout.disabled=p.locked;
 const profile=button('Profile',()=>{if(selected)openProfile(selected);});
 const clear=button('Clear',()=>select(null));
 controls.append(identity,loadout,profile,clear);
 function refresh(){
  const operator=p.active.find(o=>o.id===selected);
  controls.hidden=!operator;identity.textContent=operator?.callsign??'';
  recruitControls.hidden=recruitChoice===null;
  for(const b of candidateTiles.querySelectorAll<HTMLButtonElement>('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.choice)===recruitChoice));
  for(const [el,id] of sources){
   el.dataset.selected=String(id===selected);
   el.querySelector('button')?.setAttribute('aria-pressed',String(id===selected));
  }
  for(const [el,target] of targets)el.dataset.dropReady=String(!!armed&&valid(armed,target));
  hint.textContent=p.locked?'Assignments locked during deployment.':
   armed?'Tap a highlighted position to move or swap. Tap again to clear.':
   'Tap or drag a portrait to manage team.';
 }
 function select(id:string|null){
  if(id&&!p.active.some(o=>o.id===id))return;
  selected=id;armed=p.locked?null:id;recruitChoice=null;a.onSelect(id);
  inspector.hidden=true;inspector.replaceChildren();refresh();
 }
 function openProfile(id:string,section:'personnel'|'loadout'='personnel',focus?:QuickKitFocus,restoring=false){
  const o=p.active.find(o=>o.id===id);if(!o)return;
  selected=id;armed=null;a.onSelect(id);refresh();
  a.sections.set(id,section);
  const start=performance.now();
  inspector.replaceChildren(button('Close profile',()=>{inspector.hidden=true;inspector.replaceChildren();profile.focus({preventScroll:true});},'cec-profile-back'),
   createCareerOperatorInspector(c,o,{handlers:a.handlers,paint:a.paint,openLoadout:a.openLoadout,openRecord:a.openRecord,sections:a.sections,quickKitFocus:focus}));
  inspector.hidden=false;
  if(campaignPerfEnabled())recordCampaignMeasure('mount:operator',performance.now()-start,inspector.querySelectorAll('*').length);
  a.paint();if(!restoring)inspector.scrollIntoView({block:'nearest'});
  if(focus)requestAnimationFrame(()=>focusCampaignQuickKit(inspector,focus));
 }
 function assignment(id:string,target:Target):{slot:number;id:string}|null{
  if(p.locked)return null;
  if('slot' in target)return {slot:target.slot,id};
  const slot=c.squadIds.indexOf(id);
  return slot<0||target.reserve===id?null:{slot,id:target.reserve};
 }
 function valid(id:string,target:Target){
  const change=assignment(id,target);
  return !!change&&assignOperatorToSlot(c,change.slot,change.id)!==c;
 }
 function move(id:string,target:Target){
  const change=assignment(id,target);
  if(!change||!valid(id,target))return false;
  armed=null;selected=id;a.onSelect(id);refresh();
  a.handlers.assignSlot(change.slot,change.id);return true;
 }
 function tap(id:string|null,target:Target){
  if(id&&id===armed){select(null);return;}
  if(armed&&move(armed,target))return;
  if(id){select(id);return;}
  hint.textContent=armed?'This operator cannot be assigned here. Choose an eligible reserve.':'Select a reserve portrait, then tap this slot. Recruit below if needed.';
 }
 let suppressUntil=0;
 function register(el:HTMLElement,target:Target,id?:string){
  targets.set(el,target);
  if(!id)return;
  sources.set(el,id);
  if(p.locked)return;
  const avatar=el.querySelector<HTMLElement>('.campaign-uxr-slot-avatar');if(!avatar)return;
  avatar.classList.add('cxr-touch-drag');
  // Only the portrait starts a touch drag; the name and surrounding page still scroll.
  let gesture:{id:number;x:number;y:number;moved:boolean}|null=null;
  let ghost:HTMLElement|null=null;let over:HTMLElement|null=null;
  function hit(x:number,y:number){
   const hit=document.elementFromPoint(x,y);
   return [...targets.keys()].find(el=>!!hit&&el.contains(hit))??null;
  }
  function clean(){
   ghost?.remove();ghost=null;over?.removeAttribute('data-drag-over');over=null;gesture=null;
  }
  avatar.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};avatar.setPointerCapture(e.pointerId);
  });
  avatar.addEventListener('pointermove',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   if(!gesture.moved&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<9)return;
   if(!gesture.moved){
    gesture.moved=true;ghost=node('div','cxr-touch-ghost',p.active.find(o=>o.id===id)?.callsign??'');
    document.body.append(ghost);armed=id;selected=id;a.onSelect(id);refresh();
   }
   e.preventDefault();
   if(ghost){ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';}
   over?.removeAttribute('data-drag-over');over=hit(e.clientX,e.clientY);
   if(over&&valid(id,targets.get(over)!))over.dataset.dragOver='true';
  });
  avatar.addEventListener('pointerup',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   const moved=gesture.moved,target=hit(e.clientX,e.clientY);
   clean();
   if(moved){
    suppressUntil=performance.now()+350;
    if(target&&move(id,targets.get(target)!))return;
    refresh();
   }
  });
  avatar.addEventListener('pointercancel',clean);
  avatar.addEventListener('lostpointercapture',clean);
 }
 function portraitTile(o:CampaignOperator|null,target:Target,index?:number){
  const tile=node('div','campaign-uxr-slot cxr-touch-tile');
  const active=!!o&&p.active.some(x=>x.id===o.id);
  const condition=o?projectOperatorCondition(o,campaignDutyPolicy(c)):null;
  const inspect=button('',()=>{if(performance.now()>=suppressUntil)tap(active?o!.id:null,target);},'campaign-uxr-slot-main');
  inspect.setAttribute('aria-label',active?'Select '+o!.callsign+(index===undefined?' · reserve':' · squad slot '+(index+1)):index===c.squadIds.length?'Add operator':'Replace unavailable operator in squad slot '+((index??0)+1));
  inspect.setAttribute('aria-pressed','false');
  inspect.disabled=!active&&p.locked;
  inspect.dataset.readiness=!o?'empty':condition?.duty==='fit'?'ready':condition?.duty==='restricted'?'restricted':active?'recovering':'unavailable';
  const top=node('span','campaign-uxr-slot-top');
  top.append(node('span','',index===undefined?'Reserve':String(index+1).padStart(2,'0')),node('span','',condition?.label??'Empty'));
  inspect.append(active?operatorPortrait(c,o!):node('div','campaign-uxr-slot-avatar',o?'—':'+'),node('strong','',o?.callsign??'Add operator'),top);
  tile.dataset.operatorId=o?.id??'';tile.append(inspect);
  if(index!==undefined&&index<c.squadIds.length&&a.handlers.removeDeploymentMember){
   const remove=button('×',()=>{
    const id=c.squadIds[index];if(selected===id){selected=null;armed=null;a.onSelect(null);}
    a.handlers.removeDeploymentMember?.(id);
   },'cxr-touch-remove');
   remove.setAttribute('aria-label','Remove '+(o?.callsign??'operator')+' from team');
   remove.title='Return to roster';remove.disabled=p.locked||(c.squadIds.length<=1&&active);
   tile.append(remove);
  }
  register(tile,target,active?o!.id:undefined);return tile;
 }
 for(const [i,o] of p.assigned.entries())tiles.append(portraitTile(o,{slot:i},i));
 if(canAdd)tiles.append(portraitTile(null,{slot:c.squadIds.length},c.squadIds.length));
 deployment.append(head,tiles,hint);
 const management=node('section','cxr-team-management');
 const reserves=node('section','cec-reserves');
 reserves.append(node('h3','','Roster · '+p.active.length+'/'+p.rosterCapacity+' · '+p.reserves.length+' reserve'));
 const reserveTiles=node('div','campaign-assignment-slots campaign-uxr-squad-grid cxr-team-tiles cxr-touch-reserves');
 reserveTiles.style.setProperty('--cxr-team-columns',String(Math.max(1,Math.min(4,p.reserves.length))));
 for(const o of p.reserves)reserveTiles.append(portraitTile(o,{reserve:o.id}));
 if(!p.reserves.length)reserves.append(node('p','campaign-note','No reserve personnel.'));
 else reserves.append(reserveTiles);
 // Keep recruitment discoverable to existing HQ deep links, without a modal.
 const recruitment=node('details','cxr-team-roster-route cxr-touch-recruit');
 recruitment.dataset.campaignDetail='recruitment';recruitment.open=true;
 recruitment.addEventListener('toggle',()=>{if(recruitment.open)a.paint(recruitment);});
 recruitment.append(node('summary','','Recruitment · '+p.active.length+'/'+p.rosterCapacity));
 if(p.recruitBlock)recruitment.append(node('p','campaign-note',p.recruitBlock));
 else {
  const price=p.recruitCost?p.recruitCost+' CR':'No charge';
  for(const [i,candidate] of campaignRecruitCandidates(c).entries()){
   const tile=button('',()=>{select(null);recruitChoice=i;refresh();},'cxr-touch-candidate');
   tile.dataset.choice=String(i);tile.setAttribute('aria-pressed','false');
   tile.setAttribute('aria-label','Select recruit '+(candidate.serviceName??candidate.callsign));
   const avatar=node('div','campaign-uxr-slot-avatar cxr-touch-recruit-avatar',candidate.callsign.slice(0,2));
   avatar.setAttribute('aria-hidden','true');avatar.dataset.campaignRecruitChoice=String(i);
   tile.append(avatar,node('strong','',candidate.serviceName??candidate.callsign),node('small','',candidate.background+' · '+personnelProfile(candidate).disposition));candidateTiles.append(tile);
  }
  recruitControls.append(button('Recruit · '+price,()=>{if(recruitChoice!==null)a.handlers.recruit(recruitChoice);}));
  if(canAdd&&a.handlers.recruitAndAssign)recruitControls.append(button('Recruit & assign · '+price,()=>{if(recruitChoice!==null)a.handlers.recruitAndAssign?.(recruitChoice);}));
  recruitment.append(candidateTiles,recruitControls);
 }
 const archived=c.operators.filter(o=>o.status==='lost'||o.status==='retired');
 if(archived.length){
  const archive=node('details','cxr-touch-archive');archive.append(node('summary','','Personnel archive · '+archived.length));
  for(const o of archived)archive.append(node('p','campaign-note',o.callsign+' · '+projectOperatorCondition(o,campaignDutyPolicy(c)).label));
  management.append(archive);
 }
 management.append(reserves,recruitment);
 if(!dispatch&&a.handlers.standDown){
  const standDown=button('Stand down · advance one day',a.handlers.standDown,'cxr-team-text-action');
  standDown.disabled=p.locked;management.append(standDown);
 }else if(dispatch&&!p.locked&&!p.ready&&!p.readyReserves&&a.handlers.recoveryBreak)management.append(button('Review recovery break',a.handlers.recoveryBreak,'cxr-team-text-action'));
 overview.append(deployment,controls,management);root.append(overview,inspector);
 if(a.quickKit&&p.active.some(o=>o.id===a.quickKit)){
  root.prepend(inspector);
  openProfile(a.quickKit,'loadout',a.quickKitFocus);
 }else if(a.restoreInspector&&p.active.some(o=>o.id===a.restoreInspector)){
  openProfile(a.restoreInspector,a.sections.get(a.restoreInspector)==='loadout'?'loadout':'personnel',undefined,true);
 }else refresh();
 return {root,select:(id:string)=>openProfile(id)};
}
