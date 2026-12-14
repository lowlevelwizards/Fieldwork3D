/** One live, read-only marker projection for painting and picking. No orders or intel writes. */
import {liveVisibility,type Session} from '../breach-game.ts';
import type {Pt} from '../breach-core.ts';
import {presentActor,presentCivilian} from '../rendering/breach-3d-disclosure-presenter.ts';
import {canRelocateCover} from '../breach-movable-cover.ts';
import {coverTargetToken} from '../worldgen/site-object-identity.ts';
import {windowCanBash} from '../breach-window-bash.ts';
import {normalizeWindowCovering} from '../breach-window-coverings.ts';
import {visibleElectricalDevices,electricalDeviceState} from './electrical-presentation.ts';
export type InteractionTarget={kind:'person'|'object'|'electrical';id:string;p:Pt;height:number;label:string;radius:number;powerState?:ReturnType<typeof electricalDeviceState>;friendlyWeapon?:boolean};
export function interactionTargets(s:Session,selected:string,peopleOnly=false):InteractionTarget[]{
 const actor=s.operators.find(a=>a.id===selected&&a.side==='blue'&&a.health>0);
 if(!actor)return [];
 const result:InteractionTarget[]=[];
 const add=(kind:InteractionTarget['kind'],id:string,p:Pt,height:number,label:string,powerState?:InteractionTarget['powerState'])=>{
  const distance=Math.hypot(p.x-actor.p.x,p.y-actor.p.y);
  // Distant objects remain physically visible but do not carpet the map with UI.
  if(kind!=='person'&&distance>185)return;
  result.push({kind,id,p:{x:p.x,y:p.y},height,label,powerState,radius:2+3*Math.max(0,Math.min(1,(120-distance)/95))});
 };
 for(const a of s.operators)if((a.side==='red'||a.health<=0)&&presentActor(s,a,false,null))
  add('person',a.id,a.p,a.health>0?24:4,a.side==='red'?'SUSPECT':a.name);
 for(const c of s.civilians)if(presentCivilian(s,c,false,null))
  add('person',c.id,c.p,c.health>0?18:4,'CIVILIAN');
 if(peopleOnly)return result;
 const nearby=(p:Pt)=>Math.hypot(p.x-actor.p.x,p.y-actor.p.y)<=185;
 for(const w of s.windows)if(nearby(w)&&liveVisibility(s,w)&&
  (w.operable&&!w.shattered||windowCanBash(w)||(normalizeWindowCovering(w)?.integrity??0)>0))
  add('object','window:'+w.id,w,Math.max(14,w.sillHeight??14)+5,'WINDOW');
 for(let i=0;i<s.coverState.length;i++){
  const o=s.coverState[i];if(nearby(o)&&s.intel.cover.has(i)&&canRelocateCover(o)&&liveVisibility(s,o))
   add('object','prop:'+coverTargetToken(o,i),o,8,(o.fixture??'OBJECT').replaceAll('-',' ').toUpperCase());
 }
 for(const owner of s.operators)if(owner.droppedFlashlight&&nearby(owner.droppedFlashlight.p)&&liveVisibility(s,owner.droppedFlashlight.p))
  add('object','flashlight:'+owner.id,owner.droppedFlashlight.p,2,'DROPPED FLASHLIGHT');
 for(const w of s.droppedFirearms)if(w.status==='loose'&&nearby(w.p)&&liveVisibility(s,w.p)){
  add('object','weapon:'+w.id,w.p,3,w.temporaryPlacement?(w.ownerId===actor.id?'YOUR GROUNDED PRIMARY':'FRIENDLY GROUNDED PRIMARY'):'DROPPED WEAPON');
  if(w.temporaryPlacement&&result.at(-1)?.id==='weapon:'+w.id)result.at(-1)!.friendlyWeapon=true;
 }
 for(const d of visibleElectricalDevices(s))add('electrical',d.id,d.p,d.height,(d.kind==='breaker'?'ELECTRICAL PANEL':'ROOM SWITCH')+' · '+electricalDeviceState(d,s).toUpperCase(),electricalDeviceState(d,s));
 return result;
}
export function interactionMarkerPoint(t:InteractionTarget,project:(p:Pt,h:number)=>Pt,flat:boolean):Pt{
 const p=project(t.p,flat?0:t.height);
 return t.kind==='person'?{x:p.x+12,y:p.y+9}:p;
}
export function paintInteractionTargets(ctx:CanvasRenderingContext2D,targets:readonly InteractionTarget[],project:(p:Pt,h:number)=>Pt,flat:boolean,dpr:number,focus:string|null){
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const t of targets){
  const p=interactionMarkerPoint(t,project,flat),selected=t.id===focus;
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
  ctx.globalAlpha=selected?1:.48+.1*t.radius;
  ctx.fillStyle=t.powerState==='on'?'#9be8b3':t.powerState==='off'?'#b5bbc2':t.powerState==='unpowered'||t.powerState==='failed'?'#e5ac73':t.powerState==='mixed'?'#e8df8f':t.friendlyWeapon?'#a9cfbd':'#f5f5ef';ctx.strokeStyle='#20322e';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(p.x,p.y,t.radius,0,Math.PI*2);ctx.fill();ctx.stroke();
  if(t.powerState&&t.powerState!=='on'){ctx.beginPath();ctx.moveTo(p.x-t.radius*.6,p.y);ctx.lineTo(p.x+t.radius*.6,p.y);ctx.stroke();}
  if(selected||t.radius>=4.7){ctx.strokeStyle='#e9eee5';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,t.radius+3,0,Math.PI*2);ctx.stroke();}
 }
 ctx.restore();
}
