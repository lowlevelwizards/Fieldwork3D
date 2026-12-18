/** Briefing insertion picker: map-visible DOM annotations over the existing
 * tactical renderer. No new world renderer, hidden-map discovery or orders.
 */
import type {Pt} from '../breach-core.ts';
import {primaryEntranceSpan} from '../worldgen/primary-entrance.ts';
import type {Site} from '../breach-site.ts';
import type {DeploymentChoice,DeploymentPlacement} from '../breach-deployment.ts';
import {SMART_NEAR_DIST} from '../breach-smart-deployment.ts';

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
export function createBreachEntryMapPicker(hooks:EntryMapPickerHooks){
 const root=node('section','fw-entry-map');
 root.hidden=true;root.setAttribute('role','dialog');
 root.setAttribute('aria-modal','true');
 root.setAttribute('aria-label','Select mission entry on map');
 const header=node('header','fw-entry-map-header');
 const intro=node('div','fw-entry-map-heading');
 intro.append(node('strong','','PREPARE INSERTION'),
   node('span','','Preview Smart Stack, then adjust the starting formation'));
 const back=node('button','fw-entry-map-back','BACK TO BRIEF');
 (back as HTMLButtonElement).type='button';
 header.append(intro,back);
 const pins=node('div','fw-entry-map-pins');
 const footer=node('footer','fw-entry-map-footer');
 const list=node('div','fw-entry-map-choices');
 list.setAttribute('role','group');
 list.setAttribute('aria-label','Available entry points');
 const actions=node('div','fw-entry-map-actions');
 const status=node('strong','fw-entry-map-status');
 status.setAttribute('aria-live','polite');
 const confirm=node('button','fw-entry-map-confirm','CONFIRM ENTRY') as HTMLButtonElement;
 confirm.type='button';
 actions.append(status,confirm);
 const formation=node('div','fw-entry-map-formation');
 const members=node('div','fw-entry-map-choices');
 const adjust=node('div','fw-entry-map-choices');
 formation.append(members,adjust);formation.hidden=!hooks.getPlacements;
 footer.append(list,formation,actions);
 root.append(header,pins,footer);
 document.body.append(root);
 let open=false,selection='FRONT',points:EntryMapPoint[]=[];
 let placements:DeploymentPlacement[]=[];let memberIndex=0;
 const placementPins=new Map<string,HTMLElement>();
 const changePlacement=(change:(p:DeploymentPlacement)=>DeploymentPlacement)=>{
  if(!placements[memberIndex])return;
  const next=placements.map((p,i)=>i===memberIndex?change(p):p);
  if(hooks.validatePlacements&&!hooks.validatePlacements(selection,next)){
   status.textContent='POSITION BLOCKED OR OUTSIDE STAGING AREA';return;
  }
  placements=next;sync();reposition();
 };
 const resetFormation=()=>{placements=hooks.getPlacements?.(selection)??[];memberIndex=0;};
 const renderFormation=()=>{
  members.replaceChildren();adjust.replaceChildren();
  for(const [i,p] of placements.entries()){
   const name=hooks.operatorName?.(p.id)??p.id.toUpperCase();
   const b=node('button','fw-entry-map-choice',name) as HTMLButtonElement;b.type='button';
   b.setAttribute('aria-pressed',String(i===memberIndex));b.onclick=()=>{memberIndex=i;sync();reposition();};members.append(b);
   if(!placementPins.has(p.id)){
    const pin=node('div','fw-entry-map-pin fw-entry-map-member',name.slice(0,2).toUpperCase());
    pin.setAttribute('aria-hidden','true');pins.append(pin);placementPins.set(p.id,pin);
   }
  }
  const controls:[string,(p:DeploymentPlacement)=>DeploymentPlacement][]=[
   ['↑',p=>({...p,p:{x:p.p.x,y:p.p.y-8}})],['↓',p=>({...p,p:{x:p.p.x,y:p.p.y+8}})],
   ['←',p=>({...p,p:{x:p.p.x-8,y:p.p.y}})],['→',p=>({...p,p:{x:p.p.x+8,y:p.p.y}})],
   ['TURN L',p=>({...p,heading:p.heading-Math.PI/4})],['TURN R',p=>({...p,heading:p.heading+Math.PI/4})],
   [placements[memberIndex]?.posture==='crouch'?'STAND':'CROUCH',p=>({...p,posture:p.posture==='crouch'?'stand':'crouch'})]
  ];
  for(const [label,fn] of controls){const b=node('button','fw-entry-map-choice',label) as HTMLButtonElement;b.type='button';b.onclick=()=>changePlacement(fn);adjust.append(b);}
  const reset=node('button','fw-entry-map-choice','RESET FORMATION') as HTMLButtonElement;reset.type='button';reset.onclick=()=>{resetFormation();sync();reposition();};adjust.append(reset);
 };
 const markers=new Map<string,HTMLButtonElement>();
 const listButtons=new Map<string,HTMLButtonElement>();
 const sync=()=>{
  for(const [id,button] of [...markers,...listButtons])
   button.setAttribute('aria-pressed',String(id===selection));
  const item=points.find(point=>point.id===selection);
  let summary='';
  if(placements.some(p=>p.staging==='fallback'))summary=' · STANDARD STAGING';
  else if(item&&placements.some(p=>p.staging)){
   const near=placements.filter(p=>Math.hypot(p.p.x-item.point.x,p.p.y-item.point.y)<=SMART_NEAR_DIST).length;
   summary=` · ${near} NEAR · ${placements.length-near} STAGED`;
  }
  status.textContent=(item?.label??'FRONT ENTRANCE')+summary;
  if(hooks.getPlacements)renderFormation();
 };
 const choose=(id:string)=>{
  if(id===selection)return;
  selection=id;resetFormation();sync();reposition();
 };
 const reposition=()=>{
  if(!open)return;
  const width=innerWidth,height=innerHeight;
  for(const p of placements){const pin=placementPins.get(p.id);if(!pin)continue;
   const at=hooks.project(p.p),ahead=hooks.project({x:p.p.x+Math.cos(p.heading)*16,y:p.p.y+Math.sin(p.heading)*16});
   pin.style.left=at.x+'px';pin.style.top=at.y+'px';pin.style.setProperty('--formation-angle',Math.atan2(ahead.y-at.y,ahead.x-at.x)+'rad');
   pin.dataset.selected=String(p.id===placements[memberIndex]?.id);pin.dataset.posture=p.posture;
  }
  for(const item of points){
   const button=markers.get(item.id);
   if(!button)continue;
   const projected=hooks.project(item.point);
   if(!Number.isFinite(projected.x)||!Number.isFinite(projected.y)){
     button.hidden=true;continue;
   }
   button.hidden=false;
   button.style.left=Math.max(46,Math.min(width-46,projected.x))+'px';
   button.style.top=Math.max(102,Math.min(height-130,projected.y))+'px';
  }
 };
 const dismiss=()=>{
  open=false;root.hidden=true;markers.clear();listButtons.clear();placementPins.clear();
  pins.replaceChildren();list.replaceChildren();
 };
 const close=(confirmed:boolean)=>{dismiss();hooks.onExit(confirmed);};
 back.addEventListener('click',()=>close(false));
 confirm.addEventListener('click',()=>{
  if(!hooks.select(selection,placements.length?placements:undefined)){status.textContent='ENTRY NO LONGER AVAILABLE';return;}
  close(true);
 });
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
   pins.replaceChildren();list.replaceChildren();
   markers.clear();listButtons.clear();placementPins.clear();
   for(const [index,item] of points.entries()){
    const marker=node('button','fw-entry-map-pin',String(index+1)) as HTMLButtonElement;
    marker.type='button';marker.title=item.label;
    marker.setAttribute('aria-label',item.label);
    marker.addEventListener('click',()=>choose(item.id));
    pins.append(marker);markers.set(item.id,marker);
    const entry=node('button','fw-entry-map-choice',
      String(index+1).padStart(2,'0')+'  '+item.label) as HTMLButtonElement;
    entry.type='button';
    entry.addEventListener('click',()=>choose(item.id));
    list.append(entry);listButtons.set(item.id,entry);
   }
   open=true;root.hidden=false;
   sync();reposition();back.focus();
  },
  reposition,dismiss
 };
}
