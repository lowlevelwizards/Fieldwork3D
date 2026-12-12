/** V3-C: focus-first combat view; horizontal contact and shot selectors.
 * No scrolling through long forensic ledgers in the primary presentation.
 */
import type {AfterActionReport,ContactAfterAction,ReportShot}
 from '../breach-after-action-report.ts';
import {renderHitPaperDoll} from './breach-hit-paper-doll.ts';
import {inspectForensicEvidence,type ForensicScope}
 from '../breach-forensic-evidence.ts';
type View={selectedContact:string|null;selectedShotId:number|null;
 side:'red'|'blue';back:boolean;inspectionMode:'paper'|'3d';
 scope:ForensicScope};
type Actions={
 chooseContact:(id:string|null)=>void;chooseShot:(id:number|null)=>void;
 chooseSide:(side:'red'|'blue')=>void;chooseView:(back:boolean)=>void;
 chooseMode:(mode:'paper'|'3d')=>void;
 chooseScope:(mode:ForensicScope)=>void;
 viewReplay:(contact:ContactAfterAction,shot:ReportShot|null)=>void;
};
const el=(tag:string,cls='',txt?:string)=>{
 const x=document.createElement(tag);if(cls)x.className=cls;
 if(txt!==undefined)x.textContent=txt;return x;
};
const button=(label:string,click:()=>void,cls='fw-v3-small-button')=>{
 const b=document.createElement('button');b.type='button';b.className=cls;
 b.textContent=label;b.addEventListener('click',click);return b;
};
const stamp=(at:number)=>Math.floor(at/60)+':'+
 String(Math.floor(at%60)).padStart(2,'0');
const status=(c:ContactAfterAction)=>c.resolution==='surrendered'?'SURRENDERED':
 c.resolution==='incapacitated'?'INCAPACITATED':'UNRESOLVED';
const outcome=(s:ReportShot)=>s.down&&s.outcome==='damaging'?'INCAPACITATING HIT':
 s.outcome==='shield-stopped'?'SHIELD STOP':
 s.outcome==='armor-stopped'?'ARMOR STOP':
 s.outcome==='non-damaging'?'NO DAMAGE':
 s.outcome==='damaging'?'WOUND':
 s.outcome==='miss'?'MISS':'UNKNOWN DAMAGE';
function shotDetails(s:ReportShot,shooterName:string){
 const part=el('div','fw-v3-shot-details');
 part.append(el('small','',stamp(s.at)+' · SHOT #'+s.id),
   el('small','fw-v5-shot-outcome-label','SHOT OUTCOME'),
   el('h3','',outcome(s)),
   el('p','',shooterName.toUpperCase()+
     ' · '+(s.receiver??s.weapon??'UNKNOWN WEAPON')),
   el('p','',s.region?.toUpperCase()??'NO RECORDED REGION'));
 if(s.region==='arm'||s.region==='leg'){
   const side=s.anatomy?.side??'unknown';
   part.append(el('p','fw-v4-forensic-side',side==='unknown'?
     'LIMB SIDE UNRECORDED · CANNOT LOCALIZE':
     side.toUpperCase()+' LIMB · TRAJECTORY PROXY'));
 }
 part.append(el('small','fw-v4-forensic-precision',
   s.precision==='proxy'?'COARSE REGION · APPROXIMATE RAY PROXY':
   'REGION ONLY · EXACT LOCATION NOT RECORDED'));
 if(s.caliber)part.append(el('small','','NOMINAL '+s.caliber));
 if(s.ignitionEvidence){
   const e=s.ignitionEvidence;
   const details=el('details','fw-v3-shot-context');
   details.append(el('summary','','RECORDED GAME STATE'),
     el('p','',e.posture.toUpperCase()+' · '+(e.moving?'MOVING':'STATIONARY')),
     el('p','','LOADED ROUNDS '+e.loadedBefore+' → '+e.loadedAfter));
   part.append(details);
 }
 if(s.damage!==null)part.append(el('span','fw-v3-shot-damage',
   String(s.damage)+' DAMAGE'));
 return part;
}
export function renderCombatReport(
 report:AfterActionReport,view:View,act:Actions
):HTMLElement{
 const root=el('section','fw-v3-combat');
 if(view.inspectionMode==='3d')root.classList.add('fw-v4-combat-3d');
 const all=view.side==='red'?report.hostiles:report.friendlyCasualties;
 const active=all.find(c=>c.id===view.selectedContact)??all[0]??null;
 const controls=el('div','fw-v3-combat-top');
 const side=el('div','fw-v3-switch');
 for(const kind of ['red','blue'] as const){
   const b=button(kind==='red'?'HOSTILES':'SQUAD',
     ()=>act.chooseSide(kind),'fw-v3-small-button');
   b.setAttribute('aria-pressed',String(view.side===kind));side.append(b);
 }
 controls.append(side);
 const contacts=el('div','fw-v3-contact-rail');
 contacts.setAttribute('aria-label','Contacts');
 for(const c of all){
   const b=button(c.name,()=>act.chooseContact(c.id),'fw-v3-contact-chip');
   b.setAttribute('aria-pressed',String(c.id===active?.id));
   b.title=status(c);contacts.append(b);
 }
 root.append(controls,contacts);
 if(!active){
   root.append(el('p','fw-after-empty',view.side==='red'?
     'NO HOSTILE CONTACTS RECORDED':'NO RECORDED SQUAD CASUALTIES'));
   return root;
 }
 const contactHeader=el('header','fw-v6-contact-header');
 contactHeader.append(el('strong','',active.name),
   el('span','',status(active)));
 root.append(contactHeader);
 const selected=active.shots.find(s=>s.id===view.selectedShotId)??
   active.shots.find(s=>s.id===active.finalShotId)??
   active.shots.at(-1)??null;
 const scopeBar=el('div','fw-v4-forensic-scope');
 scopeBar.setAttribute('role','group');
 scopeBar.setAttribute('aria-label','Injury evidence scope');
 for(const [scope,label] of [
   ['selected','THIS SHOT'],['cumulative','UP TO THIS SHOT']
 ] as const){
   const choice=button(label,()=>act.chooseScope(scope),
     'fw-v3-small-button fw-v4-scope-choice');
   choice.setAttribute('aria-pressed',String(view.scope===scope));
   scopeBar.append(choice);
 }
 // Scope selection belongs beside the figure and its shot sequence.
 const content=el('div','fw-v3-combat-focus');
 const figureColumn=el('div','fw-v6-inspection-column');
 const figureTools=el('div','fw-v6-inspection-tools');
 const figure=el('div','fw-v3-combat-figure');
 const figureToolbar=el('div','fw-v3-switch fw-v4-inspection-switch');
 for(const mode of ['paper','3d'] as const){
  const b=button(mode==='paper'?'2D':'3D',()=>act.chooseMode(mode));
  b.setAttribute('aria-pressed',String(view.inspectionMode===mode));figureToolbar.append(b);
 }
 // View mode remains accessible even when a shallow landscape screen leaves
 // little vertical room for the figure itself.
 figureTools.append(scopeBar,figureToolbar);
 figureColumn.append(figureTools,figure);
 if(view.inspectionMode==='paper'){
  const pose=el('div','fw-v3-switch');
  for(const back of [false,true]){
    const b=button(back?'BACK':'FRONT',()=>act.chooseView(back));
    b.setAttribute('aria-pressed',String(view.back===back));pose.append(b);
  }
  figure.append(renderHitPaperDoll(active,selected?.id??null,view.back,
    view.scope),pose);
 }else{
  const model=el('div','fw-after-model','LOADING HISTORICAL MODEL');
  model.dataset.afterModel=active.id;
  const evidence=inspectForensicEvidence(active,selected?.id??null,
    view.scope);
  const limbCount=evidence.unknownLimb.length;
  const legend=el('small','fw-v3-paper-key fw-v4-model-evidence-key',
    view.scope.toUpperCase()+' · SCHEMATIC REGIONAL INJURY BANDS · '+
    (evidence.damaged.length+' WOUND(S), '+
     evidence.armorStops.length+' ARMOR STOP(S)')+
    (limbCount?' · '+limbCount+' LIMB SIDE UNKNOWN':'')+
    ' · NO PRECISE IMPACT MARKERS');
  model.dataset.afterForensicScope=view.scope;
  figure.append(model,legend);
 }
 const right=el('div','fw-v3-combat-info');
 const heading=el('div','fw-v3-combat-name');
 heading.append(el('small','',view.side==='red'?'HOSTILE CONTACT':'SQUAD CASUALTY'),
   el('h2','',active.name),
   el('small','fw-v5-outcome-label','FINAL RECORDED OUTCOME'),
   el('span','',status(active)));
 right.append(heading);
 if(selected){
   const shooter=[...report.operators,...report.hostiles,...report.friendlyCasualties]
     .find(a=>a.id===selected.shooterId);
   right.append(shotDetails(selected,shooter?.name??selected.shooterId));
 }
 else right.append(el('p','fw-after-muted','NO RECORDED SHOTS'));
 if(selected?.down&&selected.outcome!=='damaging')
   right.append(el('p','fw-v6-evidence-caveat',
     'DOWN STATE RECORDED · SELECTED IMPACT HAS NO VERIFIED TISSUE DAMAGE'));
 content.append(figureColumn,right);root.append(content);
 if(active.shots.length){
   const shotIndex=active.shots.findIndex(s=>s.id===selected?.id);
   figureColumn.append(el('small','fw-v5-shot-position',
     'SHOT '+(shotIndex+1)+' OF '+active.shots.length+
     ' · '+outcome(selected!)));
   const sequence=el('div','fw-v3-shot-sequence');
   const prev=button('‹',()=>{
     const idx=active.shots.findIndex(s=>s.id===selected?.id);
     const shot=active.shots[Math.max(0,idx-1)];
     if(shot)act.chooseShot(shot.id);
   },'fw-v3-shot-step');
   prev.disabled=selected?.id===active.shots[0]?.id;
   prev.setAttribute('aria-label','Previous recorded shot');prev.title='Previous recorded shot';
   const rail=el('div','fw-v3-shot-rail');rail.setAttribute('aria-label','Shots in order');
   for(const [i,s] of active.shots.entries()){
     const b=button(String(i+1),()=>act.chooseShot(s.id),'fw-v3-shot-chip');
     b.setAttribute('aria-pressed',String(s.id===selected?.id));
     b.dataset.outcome=s.outcome;
    b.setAttribute('aria-label','Shot '+String(i+1)+' · '+
      outcome(s)+(s.anatomy?.side==='left'||s.anatomy?.side==='right'?
        ' · '+s.anatomy.side.toUpperCase()+' LIMB':''));
    rail.append(b);
   }
   const next=button('›',()=>{
     const idx=active.shots.findIndex(s=>s.id===selected?.id);
     const shot=active.shots[Math.min(active.shots.length-1,idx+1)];
     if(shot)act.chooseShot(shot.id);
   },'fw-v3-shot-step');
   next.disabled=selected?.id===active.shots.at(-1)?.id;
   next.setAttribute('aria-label','Next recorded shot');next.title='Next recorded shot';
   sequence.append(prev,rail,next);
   figureColumn.append(sequence);
 }
 const watch=button(selected?'▶ WATCH CLIP':'▶ WATCH INCIDENT',
   ()=>act.viewReplay(active,selected),'fw-v3-play fw-v6-watch-clip');
 watch.title=selected?'Watch the recorded clip around this shot':
   'Watch the recorded incident';
 figureColumn.append(watch);
 return root;
}
