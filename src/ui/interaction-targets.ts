/** One live, read-only marker projection for painting and picking. No orders or intel writes. */
import {liveVisibility,type Session} from '../breach-game.ts';
import type {Pt} from '../breach-core.ts';
import {presentActor,presentCivilian} from '../rendering/breach-3d-disclosure-presenter.ts';
import {canRelocateCover} from '../breach-movable-cover.ts';
import {coverTargetToken} from '../worldgen/site-object-identity.ts';
import {windowCanBash} from '../breach-window-bash.ts';
import {coveringVisible,coveringContactPoint} from '../breach-window-covering-interaction.ts';
import {normalizeWindowCovering} from '../breach-window-coverings.ts';
import {visibleElectricalDevices,electricalDeviceState,electricalDeviceLabel} from './electrical-presentation.ts';
export type InteractionTarget={kind:'person'|'object'|'electrical';id:string;p:Pt;height:number;label:string;radius:number;powerState?:ReturnType<typeof electricalDeviceState>;friendlyWeapon?:boolean;status?:'active'|'surrendered'|'restrained'|'down';glyph?:'person'|'furniture'|'window'|'weapon'|'light'|'switch'|'breaker'};
// Keep the extra action badge only at close range for enemy casualties.
// Their ordinary status cue and direct body hit target are independent.
const ENEMY_CASUALTY_BADGE_RANGE=34;
export function interactionTargets(s:Session,selected:string,peopleOnly=false):InteractionTarget[]{
 const actor=s.operators.find(a=>a.id===selected&&a.side==='blue'&&a.health>0);
 if(!actor)return [];
 const result:InteractionTarget[]=[];
 const add=(kind:InteractionTarget['kind'],id:string,p:Pt,height:number,label:string,powerState?:InteractionTarget['powerState'],status?:InteractionTarget['status'],reach=Infinity,edgeDistance?:number)=>{
  const distance=edgeDistance??Math.hypot(p.x-actor.p.x,p.y-actor.p.y);
  // Distant objects remain physically visible but do not carpet the map with UI.
  const glyph=kind==='person'?'person':id.startsWith('prop:')?'furniture':id.startsWith('weapon:')?'weapon':id.startsWith('window:')?'window':'light';
  const limit=kind==='person'?reach:Math.min(reach,glyph==='furniture'?42:glyph==='weapon'?34:glyph==='window'?65:42);
  if(distance>limit)return;
  result.push({kind,id,p:{x:p.x,y:p.y},height,label,powerState,status,glyph,radius:status==='down'?7:(glyph==='window'?4:2)+3*Math.max(0,Math.min(1,1-distance/(kind==='person'?120:limit)))});
 };
 for(const a of s.operators)if((a.side==='red'||a.health<=0)&&presentActor(s,a,false,null))
  add('person',a.id,a.p,a.health>0?24:4,a.side==='red'?'SUSPECT':a.name,undefined,a.health<=0?'down':a.restrained?'restrained':a.surrendered?'surrendered':'active',
   a.side==='red'&&a.health<=0?ENEMY_CASUALTY_BADGE_RANGE:Infinity);
 for(const c of s.civilians)if(presentCivilian(s,c,false,null))
  add('person',c.id,c.p,c.health>0?18:4,'CIVILIAN',undefined,c.health<=0?'down':c.restrained?'restrained':undefined);
 if(peopleOnly)return result;
 const nearby=(p:Pt)=>Math.hypot(p.x-actor.p.x,p.y-actor.p.y)<=65;
 for(const w of s.windows){
  if(Math.hypot(w.x-actor.p.x,w.y-actor.p.y)>w.width/2+73)continue;
  const c=normalizeWindowCovering(w);
  if(c&&(c.integrity??1)>0&&coveringVisible(w,c,actor.p,p=>liveVisibility(s,p))){
    const contact=coveringContactPoint(w,c,actor.p,actor.posture==='crouch');
    add('object','window:'+w.id,contact.p,contact.height,'WINDOW');
  }else if(nearby(w)&&(w.operable&&!w.shattered||windowCanBash(w))&&liveVisibility(s,w))
    add('object','window:'+w.id,w,Math.max(14,w.sillHeight??14)+5,'WINDOW');
 }
 for(let i=0;i<s.coverState.length;i++){
  const o=s.coverState[i];
   const edge=Math.hypot(Math.max(0,Math.abs(o.x-actor.p.x)-o.w/2),Math.max(0,Math.abs(o.y-actor.p.y)-o.h/2));
   if(edge<=28&&s.intel.cover.has(i)&&canRelocateCover(o)&&liveVisibility(s,o))
    add('object','prop:'+coverTargetToken(o,i),o,8,(o.fixture??'OBJECT').replaceAll('-',' ').toUpperCase(),undefined,undefined,28,edge);
 }
 for(const owner of s.operators)if(owner.droppedFlashlight&&nearby(owner.droppedFlashlight.p)&&liveVisibility(s,owner.droppedFlashlight.p))
  add('object','flashlight:'+owner.id,owner.droppedFlashlight.p,2,'DROPPED FLASHLIGHT');
 for(const w of s.droppedFirearms)if(w.status==='loose'&&nearby(w.p)&&liveVisibility(s,w.p)){
  add('object','weapon:'+w.id,w.p,3,w.temporaryPlacement?(w.ownerId===actor.id?'YOUR GROUNDED PRIMARY':'FRIENDLY GROUNDED PRIMARY'):'DROPPED WEAPON');
  if(w.temporaryPlacement&&result.at(-1)?.id==='weapon:'+w.id)result.at(-1)!.friendlyWeapon=true;
 }
 // Reveal slightly beyond interaction reach so the player can plan an
 // approach. Limit candidates before LOS; no remote or unseen controls.
 for(const d of visibleElectricalDevices(s,d=>Math.hypot(d.p.x-actor.p.x,d.p.y-actor.p.y)<=65)){
  const powerState=electricalDeviceState(d,s);
  result.push({kind:'electrical',id:d.id,p:d.p,height:d.height,
   label:electricalDeviceLabel(d)+' · '+powerState.toUpperCase(),
   powerState,glyph:d.kind,radius:d.kind==='breaker'?10:8});
 }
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
  if(t.kind==='electrical'){
   const r=t.radius;
   ctx.globalAlpha=1;ctx.fillStyle='#14231f';ctx.strokeStyle='#ecf1e4';ctx.lineWidth=selected?2.5:1.5;
   ctx.beginPath();ctx.rect(p.x-r,p.y-r,2*r,2*r);ctx.fill();ctx.stroke();
   ctx.strokeStyle=t.powerState==='on'?'#a8f0b9':t.powerState==='unpowered'||t.powerState==='failed'?'#f6ae79':t.powerState==='mixed'?'#ffe19a':'#c2ccd3';
   ctx.lineWidth=2;ctx.beginPath();
   if(t.glyph==='breaker'){
    ctx.moveTo(p.x+1,p.y-6);ctx.lineTo(p.x-4,p.y+1);ctx.lineTo(p.x+3,p.y+1);ctx.lineTo(p.x-1,p.y+6);
   }else{
    // Toggle direction remains legible without relying on state color.
    ctx.moveTo(p.x-3,p.y+2);ctx.lineTo(p.x+3,p.y+(t.powerState==='on'?-3:2));
    ctx.moveTo(p.x-3,p.y+4);ctx.lineTo(p.x-3,p.y);
   }
   ctx.stroke();continue;
  }
  ctx.globalAlpha=selected?1:t.glyph==='furniture'?.20+.07*t.radius:.40+.10*t.radius;
  ctx.fillStyle=t.friendlyWeapon?'#a9cfbd':'#f5f5ef';ctx.strokeStyle='#20322e';ctx.lineWidth=1.5;
  const r=t.radius;
  ctx.beginPath();
  if(t.status==='active'){ctx.strokeStyle='#d7a97e';ctx.moveTo(p.x-r,p.y-r/2);ctx.lineTo(p.x-r,p.y-r);ctx.lineTo(p.x-r/2,p.y-r);ctx.moveTo(p.x+r,p.y+r/2);ctx.lineTo(p.x+r,p.y+r);ctx.lineTo(p.x+r/2,p.y+r);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.4,r*.45),0,Math.PI*2);ctx.fill();}
  else if(t.status==='surrendered'){ctx.strokeStyle='#e4d9bf';ctx.moveTo(p.x-r,p.y+r);ctx.lineTo(p.x-r,p.y-r);ctx.moveTo(p.x+r,p.y+r);ctx.lineTo(p.x+r,p.y-r);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.4,r*.45),0,Math.PI*2);ctx.fill();}
  else if(t.status==='down'){
    ctx.globalAlpha=1;ctx.fillStyle='#8c2830';ctx.strokeStyle='#fff5dc';
    ctx.arc(p.x,p.y,r+1,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.lineWidth=2.8;ctx.moveTo(p.x-4.5,p.y);ctx.lineTo(p.x+4.5,p.y);
    ctx.moveTo(p.x,p.y-4.5);ctx.lineTo(p.x,p.y+4.5);ctx.stroke();
  }
  else if(t.status==='restrained'){ctx.strokeStyle='#b2cabb';ctx.arc(p.x-r*.55,p.y,r*.55,0,Math.PI*2);ctx.moveTo(p.x+r*1.1,p.y);ctx.arc(p.x+r*.55,p.y,r*.55,0,Math.PI*2);ctx.stroke();}
  else if(t.glyph==='weapon'){ctx.moveTo(p.x-r,p.y-r*.35);ctx.lineTo(p.x+r,p.y-r*.35);ctx.lineTo(p.x+r,p.y+r*.20);ctx.lineTo(p.x+r*.2,p.y+r*.20);ctx.lineTo(p.x-r*.1,p.y+r);ctx.lineTo(p.x-r*.6,p.y+r);ctx.lineTo(p.x-r*.4,p.y+r*.20);ctx.closePath();ctx.fill();ctx.stroke();}
  else if(t.glyph==='furniture'){ctx.strokeStyle='#c6cfc3';ctx.rect(p.x-r,p.y-r,r*2,r*2);ctx.moveTo(p.x-r*.65,p.y);ctx.lineTo(p.x+r*.65,p.y);ctx.moveTo(p.x+r*.15,p.y-r*.42);ctx.lineTo(p.x+r*.65,p.y);ctx.lineTo(p.x+r*.15,p.y+r*.42);ctx.stroke();}
  else if(t.glyph==='window'){ctx.globalAlpha=1;ctx.fillStyle='#18352f';ctx.fillRect(p.x-r-1,p.y-r-1,r*2+2,r*2+2);ctx.strokeStyle='#fff5dc';ctx.rect(p.x-r,p.y-r,r*2,r*2);ctx.moveTo(p.x,p.y-r);ctx.lineTo(p.x,p.y+r);ctx.stroke();}
  else{ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();}
  if(selected||t.radius>=4.7){ctx.strokeStyle='#e9eee5';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,t.radius+3,0,Math.PI*2);ctx.stroke();}
 }
 ctx.restore();
}
