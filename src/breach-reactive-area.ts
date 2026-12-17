/** Short-lived simulated area cues. No target identities, visibility grants,
 * player order mutations, or access to an occluded character's live position. */
import type {Pt} from './breach-core.ts';
import type {ActorAwareness} from './breach-awareness.ts';
import {npcAreaResponseProfile,type Temperament} from './breach-ai-pressure-policy.ts';
import type {NpcIdentity} from './breach-ai-identity.ts';
import type {GroupRole} from './breach-ai-coordination.ts';
import type {ShotPressure} from './breach-shot-pressure.ts';

type Listener={p:Pt;awareness:ActorAwareness};
type Cue={point:Pt;at:number;source:'incoming'|'reported'|'remembered'};
type Response={cue:Cue;rounds:number};
const incoming=new WeakMap<ActorAwareness,Cue>();
const response=new WeakMap<ActorAwareness,Response>();
const ageLimit={incoming:1.5,reported:1.05,remembered:1.30};

/** Called once for a real simulated near miss/hit, never for aimed intent or
 * ambient sound. An ally gets the same coarse cue only across a local path. */
export function recordReactiveArea(from:Pt,end:Pt,receiver:Listener,
 exposure:ShotPressure,at:number,nearby:readonly Listener[],
 canShare:(from:Pt,to:Pt)=>boolean):void{
 if(exposure==='none')return;
 const dx=from.x-end.x,dy=from.y-end.y;
 if(Math.hypot(dx,dy)<1)return;
 const range=Math.hypot(receiver.p.x-from.x,receiver.p.y-from.y);
 const bucket=Math.max(28,Math.round(range/28)*28);
 const bearing=Math.round(Math.atan2(dy,dx)*24)/24;
 const point={x:receiver.p.x+Math.cos(bearing)*bucket,y:receiver.p.y+Math.sin(bearing)*bucket};
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
 incoming.set(receiver.awareness,{point,at,source:'incoming'});
 for(const peer of nearby){
  if(peer===receiver||Math.hypot(peer.p.x-receiver.p.x,peer.p.y-receiver.p.y)>64)continue;
  const old=incoming.get(peer.awareness);
  if(old?.source==='incoming'&&at-old.at<ageLimit.incoming)continue;
  if(canShare(receiver.p,peer.p))incoming.set(peer.awareness,{point,at,source:'reported'});
 }
}

/** A locally delivered teammate report may represent a lost visual
 * contact. Raw footsteps, global alarms and area-clear reports never enter. */
export function recordReportedReactiveArea(memory:ActorAwareness,point:Pt,at:number,uncertainty:number):void{
 const old=incoming.get(memory);
 if(!Number.isFinite(at)||!Number.isFinite(point.x)||!Number.isFinite(point.y)||
    !Number.isFinite(uncertainty)||uncertainty>45||
    old&&(old.at>at||old.source==='incoming'&&at-old.at<ageLimit.incoming))return;
 incoming.set(memory,{at,point:{...point},source:'reported'});
}

/** Looking in a direction doesn't authorize automatic area fire. A short
 *-lived cue or a genuinely recorded last position must justify the attempt. */
export function reactiveAreaResponse(memory:ActorAwareness,now:number,
 accepts:(point:Pt)=>boolean,allowMemory:boolean):Response|null{
 const signal=incoming.get(memory);
 let cue=signal&&now>=signal.at&&now-signal.at<=ageLimit[signal.source]&&accepts(signal.point)?signal:null;
 if(!cue&&allowMemory)for(const id in memory.contacts){
  const c=memory.contacts[id],age=now-c.lastAt;
  if(c.source!=='visual'||c.lastSeenAt===null||age<.12||age>ageLimit.remembered||
    c.confidence<.9||c.uncertainty>22||!accepts(c.estimate))continue;
  if(!cue||c.lastAt>cue.at)cue={point:c.estimate,at:c.lastAt,source:'remembered'};
 }
 if(!cue)return null;
 let state=response.get(memory);
 // Repeated fire and overlapping reports don't refill an active response.
 if(!state||cue.at>state.cue.at+ageLimit[state.cue.source]){
  state={cue,rounds:2};response.set(memory,state);
 }
 if(state.rounds<=0)return null;
 return {...state,cue};
}
export function consumeReactiveAreaRound(memory:ActorAwareness):void{
 const state=response.get(memory);
 if(state&&state.rounds>0)state.rounds--;
}

/** Reuse the defender's existing evidence-response personality and role. */
export function defenderReactiveAreaResponse(actor:{awareness:ActorAwareness;
 personality:Temperament;npcIdentity?:NpcIdentity;morale:number;suppression:number;
 coordinationRole:GroupRole|null;coordinationUntil:number},now:number,
 accepts:(point:Pt)=>boolean){
 if(actor.morale<.35||actor.suppression>.72)return null;
 // Quiet NPCs pay one weak lookup, not a role/profile scan per simulation tick.
 if(!incoming.has(actor.awareness))return null;
 const profile=npcAreaResponseProfile(actor.personality,actor.npcIdentity,
  actor.coordinationUntil>now?actor.coordinationRole:null);
 if(!profile.available||profile.persistence<=0)return null;
 return reactiveAreaResponse(actor.awareness,now,accepts,false);
}
