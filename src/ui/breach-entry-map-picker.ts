/** Briefing insertion picker: map-visible DOM annotations over the existing
 * tactical renderer. No new world renderer, hidden-map discovery or orders.
 */
import type {Pt} from '../breach-core.ts';
import {primaryEntranceSpan} from '../worldgen/primary-entrance.ts';
import type {Site} from '../breach-site.ts';
import type {DeploymentChoice,DeploymentPlacement} from '../breach-deployment.ts';
import {operatorAccent} from '../breach-operator-accent.ts';

export type EntryMapPoint={
 id:string;kind:DeploymentChoice['kind'];status:DeploymentChoice['status'];
 label:string;point:Pt
};
export function entryMapPoints(site:Pick<Site,'doors'|'windows'|'entrance'>,
 choices:readonly DeploymentChoice[]):EntryMapPoint[]{
 const all=[{id:'FRONT',kind:'primary' as const,status:'door' as const,
   approach:site.entrance},...choices.filter(choice=>choice.id!=='FRONT')];
 return all.map(entry=>{
   const door=entry.id==='FRONT'?primaryEntranceSpan(site.doors):
      site.doors.find(door=>door.id===entry.id);
   const window=site.windows?.find(window=>window.id===entry.id);
   const point=door?{x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2}:
     window?{x:window.x,y:window.y}:entry.approach;
   const label=entry.id==='FRONT'?'FRONT ENTRANCE':
     entry.kind==='window'?'WINDOW '+entry.id.toUpperCase().replaceAll('-',' '):
     entry.kind==='shutter'?'SHUTTER '+entry.id.toUpperCase().replaceAll('-',' '):
     entry.id.toUpperCase().replaceAll('-',' ');
   return {id:entry.id,kind:entry.kind,status:entry.status,
     label,point};
 });
}
export type EntryMapPickerHooks={
 getSite:()=>Site|null;getChoices:()=>readonly DeploymentChoice[];
 getSelected:()=>string;project:(point:Pt)=>Pt;
 unproject:(screen:Pt)=>Pt|null;
 pan:(from:Pt,to:Pt)=>void;
 zoom:(factor:number,anchor:Pt)=>void;
 fit:()=>void;
 getPlacements?:(id:string)=>DeploymentPlacement[];
 getCurrentPlacements?:()=>DeploymentPlacement[];
 validatePlacements?:(id:string,placements:readonly DeploymentPlacement[])=>boolean;
 operatorName?:(id:string)=>string;
 select:(id:string,placements?:readonly DeploymentPlacement[])=>boolean;onExit:(confirmed:boolean)=>void;
};
const node=(tag:string,cls:string,text?:string)=>{
 const element=document.createElement(tag);
 element.className=cls;
 if(text!==undefined)element.textContent=text;
 return element;
};
/** Screen-space dragging retains the initial finger-to-token offset. */
export function entryDragPoint(pointer:Pt,offset:Pt,unproject:(screen:Pt)=>Pt|null):Pt|null{
 const point=unproject({x:pointer.x-offset.x,y:pointer.y-offset.y});
 return point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?point:null;
}

export function createBreachEntryMapPicker(hooks:EntryMapPickerHooks){
 const root=node('section','fw-entry-map');
 root.hidden=true;root.setAttribute('role','dialog');
 root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Deployment setup');
 const button=(cls:string,label:string,action:()=>void)=>{
  const b=node('button',cls,label) as HTMLButtonElement;b.type='button';b.onclick=action;return b;
 };
 const control=(label:string,action:()=>void)=>button('fw-entry-map-choice',label,action);
 const header=node('header','fw-entry-map-header');
 const intro=node('div','fw-entry-map-heading');
 intro.append(node('strong','','Deploy team'));
 const back=button('fw-entry-map-back','‹ Brief',()=>close(false));
 const entry=node('select','fw-entry-map-entry') as HTMLSelectElement;
 entry.setAttribute('aria-label','Entry point');entry.onchange=()=>choose(entry.value);
 header.append(back,intro,entry);
 const pins=node('div','fw-entry-map-pins');
 const facing=button('fw-entry-map-facing','→',()=>{});
 facing.setAttribute('aria-label','Drag to set facing direction');
 facing.title='Drag to set facing';pins.append(facing);
 const mapControls=node('div','fw-entry-map-view-controls');
 mapControls.append(control('−',()=>zoomMap(1/1.5)),control('+',()=>zoomMap(1.5)),
  control('Fit',()=>{hooks.fit();reposition();}));
 const footer=node('footer','fw-entry-map-footer');
 const members=node('div','fw-entry-map-members');
 members.setAttribute('role','group');members.setAttribute('aria-label','Select operator');
 const actions=node('div','fw-entry-map-actions');
 const identity=node('strong','fw-entry-map-identity');
 const posture=control('Crouch',()=>changeSelected(p=>({...p,posture:p.posture==='crouch'?'stand':'crouch'})));
 const rotateLeft=control('↶',()=>changeSelected(p=>({...p,heading:p.heading-Math.PI/8})));
 rotateLeft.setAttribute('aria-label','Turn selected operator left');
 const rotateRight=control('↷',()=>changeSelected(p=>({...p,heading:p.heading+Math.PI/8})));
 rotateRight.setAttribute('aria-label','Turn selected operator right');
 actions.append(identity,rotateLeft,rotateRight,posture);
 const hint=node('div','fw-entry-map-hint','Drag an operator to move • drag the arrow to turn');
 hint.setAttribute('aria-live','polite');
 const commit=node('div','fw-entry-map-commit');
 const reset=control('Reset formation',()=>{resetFormation();sync();reposition();});
 const confirm=button('fw-entry-map-confirm','Confirm entry',()=>{
  if(!hooks.select(selection,placements.length?placements:undefined)){
   setHint('Entry no longer available',true);return;
  }
  close(true);
 });
 commit.append(reset,confirm);
 footer.append(members,actions,hint,commit);
 root.append(header,pins,mapControls,footer);
 document.body.append(root);
 let open=false,selection='FRONT',points:EntryMapPoint[]=[];
 let placements:DeploymentPlacement[]=[];let memberIndex=0;
 const placementPins=new Map<string,HTMLButtonElement>();
 const memberButtons=new Map<string,HTMLButtonElement>();
 const markers=new Map<string,HTMLButtonElement>();
 type Gesture={id:number;kind:'move'|'face'|'pan';last:Pt;offset:Pt;target:HTMLElement};
 let gesture:Gesture|null=null;
 const defaultHint='Drag an operator to move • drag the arrow to turn';
 const setHint=(message=defaultHint,blocked=false)=>{
  if(hint.textContent!==message)hint.textContent=message;
  hint.dataset.blocked=String(blocked);
 };
 const selectedPlacement=()=>placements[memberIndex];
 const chooseMember=(id:string)=>{
  const index=placements.findIndex(p=>p.id===id);
  if(index<0||index===memberIndex)return;
  memberIndex=index;setHint();sync();reposition();
 };
 const changeSelected=(change:(p:DeploymentPlacement)=>DeploymentPlacement)=>{
  if(!selectedPlacement())return;
  const next=placements.map((p,i)=>i===memberIndex?change(p):p);
  if(hooks.validatePlacements&&!hooks.validatePlacements(selection,next)){
   setHint('Blocked or outside deployment area',true);return;
  }
  placements=next;setHint();sync();reposition();
 };
 const resetFormation=()=>{placements=hooks.getPlacements?.(selection)??[];memberIndex=0;setHint();};
 const startGesture=(event:PointerEvent,kind:Gesture['kind'],target:HTMLElement,id?:string)=>{
  if(gesture||event.button!==0)return;
  event.preventDefault();event.stopPropagation();
  if(id)chooseMember(id);
  const point={x:event.clientX,y:event.clientY},placement=selectedPlacement();
  if(kind!=='pan'&&!placement)return;
  const at=placement?hooks.project(placement.p):point;
  gesture={id:event.pointerId,kind,last:point,
   offset:{x:point.x-at.x,y:point.y-at.y},target};
  target.setPointerCapture(event.pointerId);
  root.dataset.gesture=kind;
 };
 const endGesture=(event?:PointerEvent)=>{
  if(!gesture||event&&gesture.id!==event.pointerId)return;
  const {target,id}=gesture;gesture=null;
  if(target.hasPointerCapture(id))target.releasePointerCapture(id);
  delete root.dataset.gesture;
 };
 facing.addEventListener('pointerdown',event=>startGesture(event,'face',facing));
 root.addEventListener('pointerdown',event=>{
  if(event.target===root)startGesture(event,'pan',root);
 });
 root.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  event.preventDefault();
  const point={x:event.clientX,y:event.clientY},g=gesture;
  if(Math.hypot(point.x-g.last.x,point.y-g.last.y)<1)return;
  if(g.kind==='pan'){hooks.pan(g.last,point);reposition();}
  else if(g.kind==='move'){
   const target=entryDragPoint(point,g.offset,hooks.unproject);
   if(target)changeSelected(p=>({...p,p:target}));
  }else{
   const target=hooks.unproject(point),placement=selectedPlacement();
   if(target&&placement&&Math.hypot(target.x-placement.p.x,target.y-placement.p.y)>1)
    changeSelected(p=>({...p,heading:Math.atan2(target.y-p.p.y,target.x-p.p.x)}));
  }
  g.last=point;
 });
 root.addEventListener('pointerup',endGesture);
 root.addEventListener('pointercancel',endGesture);
 root.addEventListener('lostpointercapture',endGesture);
 root.addEventListener('wheel',event=>{
  if(event.target!==root&&!pins.contains(event.target as Node))return;
  event.preventDefault();hooks.zoom(event.deltaY<0?1.25:.8,{x:event.clientX,y:event.clientY});reposition();
 },{passive:false});
 const zoomMap=(factor:number)=>{
  const placement=selectedPlacement();
  hooks.zoom(factor,placement?hooks.project(placement.p):{x:innerWidth/2,y:innerHeight/2});
  reposition();
 };
 const renderMembers=()=>{
  const expected=new Set(placements.map(p=>p.id));
  for(const [id,pin] of placementPins)if(!expected.has(id)){pin.remove();placementPins.delete(id);}
  for(const [id,member] of memberButtons)if(!expected.has(id)){member.remove();memberButtons.delete(id);}
  for(const [index,p] of placements.entries()){
   const name=hooks.operatorName?.(p.id)??p.id.toUpperCase();
   const accent=operatorAccent(p.id);
   if(!memberButtons.has(p.id)){
    const b=button('fw-entry-map-member-choice',String(index+1),()=>chooseMember(p.id));
    b.setAttribute('aria-label',name);b.title=name;
    b.style.setProperty('--operator-accent',accent);members.append(b);memberButtons.set(p.id,b);
   }
   if(!placementPins.has(p.id)){
    const pin=button('fw-entry-map-pin fw-entry-map-member',String(index+1),()=>chooseMember(p.id));
    pin.setAttribute('aria-label',name+'; drag to move');pin.title=name;
    pin.style.setProperty('--operator-accent',accent);
    pin.addEventListener('pointerdown',event=>startGesture(event,'move',pin,p.id));
    pin.addEventListener('keydown',event=>{
     const dx=event.key==='ArrowLeft'?-8:event.key==='ArrowRight'?8:0;
     const dy=event.key==='ArrowUp'?-8:event.key==='ArrowDown'?8:0;
     if(dx||dy){event.preventDefault();chooseMember(p.id);changeSelected(v=>({...v,p:{x:v.p.x+dx,y:v.p.y+dy}}));}
    });
    pins.append(pin);placementPins.set(p.id,pin);
   }
  }
 };
 const sync=()=>{
  entry.value=selection;
  for(const [id,marker] of markers)marker.setAttribute('aria-pressed',String(id===selection));
  renderMembers();
  const current=selectedPlacement();
  for(const [id,member] of memberButtons)member.setAttribute('aria-pressed',String(id===current?.id));
  identity.textContent=current?(hooks.operatorName?.(current.id)??current.id):'No operators';
  posture.textContent=current?.posture==='crouch'?'Stand':'Crouch';
  posture.disabled=rotateLeft.disabled=rotateRight.disabled=!current;
 };
 const choose=(id:string)=>{
  if(id===selection)return;
  endGesture();selection=id;resetFormation();sync();reposition();
 };
 const reposition=()=>{
  if(!open)return;
  for(const p of placements){const pin=placementPins.get(p.id);if(!pin)continue;
   const at=hooks.project(p.p),ahead=hooks.project({x:p.p.x+Math.cos(p.heading)*16,y:p.p.y+Math.sin(p.heading)*16});
   pin.style.left=at.x+'px';pin.style.top=at.y+'px';
   const angle=Math.atan2(ahead.y-at.y,ahead.x-at.x);
   pin.style.setProperty('--formation-angle',angle+'rad');
   const selected=p.id===selectedPlacement()?.id;
   pin.setAttribute('aria-pressed',String(selected));pin.dataset.posture=p.posture;
   if(selected){
    facing.style.left=(at.x+Math.cos(angle)*39)+'px';facing.style.top=(at.y+Math.sin(angle)*39)+'px';
    facing.style.setProperty('--formation-angle',angle+'rad');
   }
  }
  facing.hidden=!selectedPlacement();
  for(const item of points){
   const marker=markers.get(item.id);if(!marker)continue;
   const projected=hooks.project(item.point);
   marker.hidden=!Number.isFinite(projected.x)||!Number.isFinite(projected.y);
   marker.style.left=projected.x+'px';marker.style.top=projected.y+'px';
  }
 };
 const dismiss=()=>{
  endGesture();open=false;root.hidden=true;markers.clear();placementPins.clear();memberButtons.clear();
  pins.replaceChildren(facing);entry.replaceChildren();members.replaceChildren();
 };
 const close=(confirmed:boolean)=>{dismiss();hooks.onExit(confirmed);};
 root.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();close(false);}
 });
 return {
  get active(){return open;},
  open(){
   if(open)return;
   const site=hooks.getSite();if(!site)return;
   points=entryMapPoints(site,hooks.getChoices());
   selection=hooks.getSelected();resetFormation();
   const current=hooks.getCurrentPlacements?.();
   if(current&&hooks.validatePlacements?.(selection,current))placements=current.map(p=>({
    ...p,staging:placements.find(b=>b.id===p.id)?.staging}));
   for(const [index,item] of points.entries()){
    const marker=button('fw-entry-map-pin fw-entry-map-portal',String(index+1),()=>choose(item.id));
    marker.title=item.label;marker.setAttribute('aria-label',item.label);
    pins.append(marker);markers.set(item.id,marker);
    const option=node('option','',item.label) as HTMLOptionElement;
    option.value=item.id;entry.append(option);
   }
   open=true;root.hidden=false;sync();reposition();back.focus();
  },
  reposition,dismiss
 };
}
