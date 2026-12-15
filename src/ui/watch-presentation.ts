/** Shared screen-space Watch UI. Never changes aim, route or replay state. */
import {doorCenter,doorLeafSegment,type Pt} from '../breach-core.ts';
import {team,liveVisibility,type Session} from '../breach-game.ts';
import {doorKnown} from '../breach-intel.ts';
import {activeWatchTarget} from './active-watch-marker.ts';
import {screenSegmentDistance} from './tactical-target-resolver.ts';
type Member={owner:string;nodeId:number|null;name:string;point:Pt;origin:Pt;screen:Pt;from:Pt;key:string;dragging:boolean};
type Group={key:string;members:Member[];anchor:Pt;tab:Pt;tabHalfWidth:number;owners:string[];expanded:boolean;handles:{member:Member;screen:Pt}[];next:Member};
export type WatchPresentationInput={state:Session;selected:string;selectedNode:number|null;selectedActiveWatch:boolean;
 project:(p:Pt,height:number)=>Pt;draggingNode?:Pt|null;draggingWatchTarget?:boolean};
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const candidates=[[0,-36],[0,36],[32,-28],[-32,-28],[32,28],[-32,28],[0,-56],[0,56],[56,0],[-56,0],[64,-40],[-64,-40],[64,40],[-64,40],[0,-76],[0,76]];
const expandedGroup=new WeakMap<Session,string>();
export function toggleWatchExpansion(s:Session,key:string){if(expandedGroup.get(s)===key)expandedGroup.delete(s);else expandedGroup.set(s,key);}
export function collapseWatchExpansion(s:Session){expandedGroup.delete(s);}
// Keep a small screen-space deadband across consecutive presentation/pick calls.
const priorPeers=new WeakMap<Session,Map<string,number>>();
const JOIN_PX=30, LEAVE_PX=36;
const average=(members:Member[])=>({x:members.reduce((v,m)=>v+m.screen.x,0)/members.length,y:members.reduce((v,m)=>v+m.screen.y,0)/members.length});
export function watchPresentation(input:WatchPresentationInput):Group[]{
 const {state,selected,selectedNode,selectedActiveWatch,project}=input;
 const members:Member[]=[];
 const actors=team(state).filter(a=>a.health>0);
 const add=(owner:string,name:string,nodeId:number|null,point:Pt,origin:Pt)=>{
  const chosen=owner===selected&&(nodeId===null?selectedActiveWatch:nodeId===selectedNode);
  const dragging=!!(chosen&&input.draggingNode&&(nodeId===null||input.draggingWatchTarget));
  const actual=dragging?input.draggingNode!:point;
  const screen=project(actual,12),from=project(origin,8);
  if(!Number.isFinite(screen.x)||!Number.isFinite(screen.y))return;
  members.push({owner,name,nodeId,point,origin,screen,from,key:owner+':'+(nodeId??'active'),dragging});
 };
 for(const a of actors){
  const active=activeWatchTarget(a);if(active)add(a.id,a.name,null,active,a.p);
  for(const n of a.plan)if(n.aimMode==='track'&&n.aimPoint)add(a.id,a.name,n.id,n.aimPoint,n.p);
 }
 if(!members.length){priorPeers.delete(state);collapseWatchExpansion(state);return [];}
 members.sort((a,b)=>a.key.localeCompare(b.key));
 // Only disclosed doors may influence presentation. Same leaf geometry as picking.
 const doors=state.doors.filter(d=>doorKnown(state.intel,d.id)).map(d=>{
  const center=doorCenter(d);
  const fraction=liveVisibility(state,center)?(d.openFraction??(d.open?1:0)):(state.intel.doorMemory.get(d.id)??0);
  const leaf=doorLeafSegment({...d,openFraction:fraction});
  return {id:d.id,center,screen:project(center,12),a:project(leaf.a,10),b:project(leaf.b,10)};
 });
 const previous=priorPeers.get(state);
 const buckets:Member[][]=[];
 for(const m of members){
  const group=!m.dragging&&buckets.find(g=>g.every(other=>{
   const prior=previous?.get(m.key);
   const threshold=prior!==undefined&&prior===previous?.get(other.key)?LEAVE_PX:JOIN_PX;
   return !other.dragging&&distance(m.screen,other.screen)<=threshold;
  }));
  if(group)group.push(m);else buckets.push([m]);
 }
 const peers=new Map<string,number>();
 buckets.forEach((g,i)=>{if(g.length>1)for(const m of g)peers.set(m.key,i);});
 priorPeers.set(state,peers);
 const occupied=actors.map(a=>project(a.p,24));
 const placed:{p:Pt;r:number}[]=[];
 const clear=(p:Pt,r:number)=>doors.every(d=>distance(p,d.screen)>r+15&&screenSegmentDistance(p,d.a,d.b)>r+15)&&occupied.every(o=>distance(p,o)>r+16)&&placed.every(o=>distance(p,o.p)>r+o.r+3);
 const choose=(anchor:Pt,r:number,offsets:number[][])=>{
  const options=offsets;
  const points=options.map(([x,y])=>({x:anchor.x+x,y:anchor.y+y}));
  const clearance=(p:Pt)=>Math.min(Infinity,...doors.map(d=>Math.min(distance(p,d.screen),screenSegmentDistance(p,d.a,d.b))-r-15),...occupied.map(o=>distance(p,o)-r-16),...placed.map(o=>distance(p,o.p)-r-o.r-3));
  return points.find(p=>clear(p,r))??points.reduce((best,p)=>clearance(p)>clearance(best)?p:best,points[0]??anchor);
 };
 // Reserve direct individual handles first; a shared tab must yield to them.
 return [...buckets].sort((a,b)=>Number(a.length>1)-Number(b.length>1)).map(group=>{
  const anchor=average(group);
  const key=group.map(m=>m.key).join('|');
  const index=group.findIndex(m=>m.owner===selected&&(m.nodeId===null?selectedActiveWatch:m.nodeId===selectedNode));
  const owners=[...new Set(group.map(m=>m.owner))];
  const expanded=group.length>1&&state.phase==='planning'&&expandedGroup.get(state)===key;
  const tabHalfWidth=Math.max(15,group.length*5+5);
  const handles:Group['handles']=[];
  if(group.length===1){
   const member=group[0];
   const screen=member.dragging?member.screen:choose(member.screen,15,[[0,0],...candidates]);
   placed.push({p:screen,r:15});handles.push({member,screen});
   return {key,members:group,anchor,tab:screen,tabHalfWidth,owners,expanded,handles,next:member};
  }
  const tabRadius=Math.hypot(tabHalfWidth,9);
  const row=(p:Pt)=>group.map((_,i)=>({x:p.x+(i-(group.length-1)/2)*28,y:p.y}));
  const tab=expanded?(candidates.map(([x,y])=>({x:anchor.x+x,y:anchor.y+y}))
    .find(p=>row(p).every(q=>clear(q,12)))??choose(anchor,tabRadius,candidates)):
    choose(anchor,tabRadius,candidates);
  if(expanded){row(tab).forEach((screen,i)=>{placed.push({p:screen,r:12});handles.push({member:group[i],screen});});}
  else placed.push({p:tab,r:tabRadius});
  const preferred=group.find(m=>m.owner===selected)??group[0];
  return {key,members:group,anchor,tab,tabHalfWidth,owners,expanded,handles,next:index>=0?group[(index+1)%group.length]:preferred};
 });
}
export function paintWatchPresentation(ctx:CanvasRenderingContext2D,input:WatchPresentationInput,colorFor:(id:string)=>string){
 const groups=watchPresentation(input);
 for(const g of groups){
  ctx.save();
  for(const m of g.members){
   const color=colorFor(m.owner);
   ctx.strokeStyle=color;ctx.fillStyle=color;
   if(m.owner===input.selected||g.members.length===1){
    ctx.globalAlpha=m.owner===input.selected?.64:.36;ctx.lineWidth=1.4;
    ctx.setLineDash(m.nodeId===null?[4,6]:[2,4]);ctx.beginPath();ctx.moveTo(m.from.x,m.from.y);ctx.lineTo(m.screen.x,m.screen.y);ctx.stroke();ctx.setLineDash([]);
   }
   ctx.globalAlpha=.85;ctx.beginPath();ctx.arc(m.screen.x,m.screen.y,2.4,0,Math.PI*2);ctx.fill();
  }
  if(input.state.phase!=='planning'){ctx.restore();continue;}
  if(g.members.length>1){
   ctx.globalAlpha=.85;ctx.strokeStyle='#a6c7be';ctx.lineWidth=1;
   ctx.beginPath();ctx.moveTo(g.anchor.x,g.anchor.y);ctx.lineTo(g.tab.x,g.tab.y);ctx.stroke();
   if(!g.expanded){
   const width=g.tabHalfWidth*2,height=18;
   ctx.fillStyle='#203a36';ctx.strokeStyle='#a6c7be';
   ctx.beginPath();ctx.roundRect(g.tab.x-width/2,g.tab.y-height/2,width,height,9);ctx.fill();ctx.stroke();
   g.members.forEach(({owner},i)=>{
    const x=g.tab.x+(i-(g.members.length-1)/2)*10;
    ctx.globalAlpha=owner===input.selected?1:.8;ctx.fillStyle=colorFor(owner);
    ctx.beginPath();ctx.arc(x,g.tab.y,3.3,0,Math.PI*2);ctx.fill();
    if(owner===input.selected){ctx.strokeStyle='#e1efea';ctx.lineWidth=1;ctx.stroke();}
   });
   }
  }
  for(const {member:m,screen:p} of g.handles){
   const chosen=m.owner===input.selected&&(m.nodeId===null?input.selectedActiveWatch:m.nodeId===input.selectedNode);
   ctx.globalAlpha=chosen?1:.85;ctx.strokeStyle=colorFor(m.owner);ctx.fillStyle='#203a36';ctx.lineWidth=chosen?2.2:1.4;
   if(!g.expanded){ctx.beginPath();ctx.moveTo(m.screen.x,m.screen.y);ctx.lineTo(p.x,p.y);ctx.stroke();}
   ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.fillStyle=colorFor(m.owner);ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();
   if(g.expanded&&chosen){ctx.font='700 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(m.name+(m.nodeId===null?'':' +'),p.x,p.y-11);}
  }
  ctx.restore();
 }
}
