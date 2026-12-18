import {BODY_CONTACT_DURATION,GLASS_BASH_DURATION} from './breach-contact-reactions.ts';
import {actorActionOwner,doorHandoffOwner,inActionWindow,THROW_HAND_SECONDS} from './breach-action-handoff.ts';
import {coverRestEligible,sampleCoverWeaponRest} from './breach-cover-weapon-rest.ts';
import {handheldLightHeld} from './equipment-weapon-light-operations.ts';
import {shieldIsHeld} from './breach-shield-state.ts';
import {isCoveringAction} from './breach-window-covering-interaction.ts';
/** A3.6–A3.7 fixed-tick physical support contacts.
 * World/actor geometry selects contacts. Existing pose IK renders them;
 * this module never modifies locomotion, inventory, weapon, shots or peers.
 */
import {pointToSegment,type Pt,type Segment,type Obstacle} from './breach-core.ts';
import {coverHeight} from './breach-cover-height.ts';
import type {Session,TeamActor} from './breach-game.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {lockpickContactCandidate} from './breach-lockpick-contact.ts';
import {preOpenDoorCandidate} from './breach-preopen-contact.ts';
import {resolvePoseContactOwners,woundedHandGuard,type ContactOwners} from './breach-pose-contacts.ts';
import {contactWithinReach,sameContact,
  releasePhysicalContact,selectSinglePhysicalContact,
  type PhysicalContact,type ContactClaim,type ContactPoint3}
 from './breach-physical-contact-anchor.ts';

export const SUPPORT_ACQUIRE_REACH=19.6;
export const SUPPORT_RELEASE_REACH=22.5;
export const SUPPORT_RELEASE_WINDOW=.31;
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const forward=(h:number):Pt=>({x:Math.cos(h),y:Math.sin(h)});
const left=(h:number):Pt=>({x:-Math.sin(h),y:Math.cos(h)});
const unit=(v:Pt):Pt=>{
 const n=Math.hypot(v.x,v.y);return n>1e-6?
  {x:v.x/n,y:v.y/n}:{x:0,y:0};
};
const handOrigin=(a:TeamActor,
 f:Pt=forward(a.heading),l:Pt=left(a.heading)):ContactPoint3=>{
 return {x:a.p.x+f.x*4+l.x*4,
   y:(a.posture==='crouch'?13:20)-(a.coverStanceDrop??0),
   z:a.p.y+f.y*4+l.y*4};
};
const sourcePoint=(p:ContactPoint3):Pt=>({x:p.x,y:p.z});
const faceVisible=(s:Session,world:SessionWorldGeometry,
 from:ContactPoint3,point:Pt,normal:Pt):boolean=>{
 // Stop at the actor side of the solid surface, never shoot an optical
 // probe through the very wall/cover that is supposed to be touched.
 const end={x:point.x+normal.x*1.25,y:point.y+normal.y*1.25};
 return world.isClear(sourcePoint(from),end,s.doors);
};
export type SupportSurface={
 readonly id:string;readonly point:Pt;readonly normal:Pt;
 readonly height:number;readonly kind:'wall'|'cover'|'doorframe';
};
/** Streaming equivalent of the previous score-sorted choice list. Same
 * distance and locale tie break; only the lowest and retained candidates
 * need to survive. Contact geometry is still reevaluated each fixed tick. */
type ScoredSupport={claim:ContactClaim;score:number};
const nearerSupport=(a:ScoredSupport,b:ScoredSupport)=>
 a.score-b.score||a.claim.contact.anchor.id.localeCompare(
  b.claim.contact.anchor.id);
const nearestPoint=(p:Pt,segment:Segment):Pt=>{
 const dx=segment.b.x-segment.a.x,dy=segment.b.y-segment.a.y;
 const t=clamp(((p.x-segment.a.x)*dx+(p.y-segment.a.y)*dy)/
  Math.max(1e-9,dx*dx+dy*dy),0,1);
 return {x:segment.a.x+dx*t,y:segment.a.y+dy*t};
};
/** The normal always faces the actor; no attachment to the back of a wall. */
export function wallSupportSurface(
 actor:Pt,wall:Segment,id:string,height=19):SupportSurface|null{
 const tangent={x:wall.b.x-wall.a.x,y:wall.b.y-wall.a.y};
 const length=Math.hypot(tangent.x,tangent.y);
 if(length<1e-6)return null;
 const point=nearestPoint(actor,wall);
 let normal={x:-tangent.y/length,y:tangent.x/length};
 if((actor.x-point.x)*normal.x+
    (actor.y-point.y)*normal.y<0)
  normal={x:-normal.x,y:-normal.y};
 return {id,point,normal,height,kind:'wall'};
}
export function coverSupportSurface(
 actor:Pt,cover:Obstacle,id:string):SupportSurface|null{
 if(cover.destroyed||cover.toppled||
    /fence|foliage|bush|tree|cloth/i.test(cover.fixture??''))return null;
 const height=coverHeight(cover);
 if(!Number.isFinite(height)||height<15)return null;
 const hx=Math.abs(cover.w)/2,hy=Math.abs(cover.h)/2;
 if(!(hx>2&&hy>2))return null;
 const dx=actor.x-cover.x,dy=actor.y-cover.y;
 // Reject an actor INSIDE the solid, rather than produce a false contact.
 if(Math.abs(dx)<=hx+.6&&Math.abs(dy)<=hy+.6)return null;
 const gapX=Math.abs(dx)-hx,gapY=Math.abs(dy)-hy;
 if(gapX>0&&(gapX>=gapY||gapY<=0)){
  const sign=Math.sign(dx);
  return {id,point:{x:cover.x+sign*hx,
    y:clamp(actor.y,cover.y-hy,cover.y+hy)},
   normal:{x:sign,y:0},height,
   kind:'cover'};
 }
 const sign=Math.sign(dy);
 return {id,point:{x:clamp(actor.x,cover.x-hx,cover.x+hx),
   y:cover.y+sign*hy},normal:{x:0,y:sign},
   height:Math.min(21,height),kind:'cover'};
}
const actorFacingSurface=(a:TeamActor,point:Pt,f:Pt,l:Pt):boolean=>{
 const delta={x:point.x-a.p.x,y:point.y-a.p.y};
 const front=delta.x*f.x+delta.y*f.y;
 const supportSide=delta.x*l.x+delta.y*l.y;
 // The left/support arm can brace slightly forward or beside the actor;
 // behind-body, cross-shoulder or remote contacts do not qualify.
 return front>=-8&&front<=22&&supportSide>=-7&&supportSide<=21;
};
function contactForSurface(
 s:Session,a:TeamActor,surface:SupportSurface,
 world:SessionWorldGeometry,retaining:boolean,origin:ContactPoint3,
 f:Pt,l:Pt
):ContactClaim|null{
 if(!actorFacingSurface(a,surface.point,f,l))return null;
 // Surface geometry is a wall centerline or the outer cover face.
 // Keep the glove center on the near side and below low cover edges.
 const inset=surface.kind==='cover'?2.75:7.25;
 const point={x:surface.point.x+surface.normal.x*inset,
   y:Math.min(surface.kind==='cover'?surface.height-1.5:23,origin.y+3),
   z:surface.point.y+surface.normal.y*inset};
 if((origin.x-point.x)*surface.normal.x+(origin.z-point.z)*surface.normal.y<0)return null;
 const contact:PhysicalContact={intent:'brace',limb:'support-hand',
  anchor:{target:'surface',id:surface.id,
    point,
    normal:{x:surface.normal.x,y:0,z:surface.normal.y}},
  startedAt:s.seconds,releasedAt:null};
 // Do not perform world raycasts until the anchor is truly within the
 // physical hand envelope. No candidate that passed before is rejected.
 const evidence={from:origin,acquireReach:15.5,
  retainReach:16.5,lineClear:true};
 if(!contactWithinReach(contact,evidence,retaining))return null;
 evidence.lineClear=faceVisible(s,world,origin,surface.point,surface.normal);
 return evidence.lineClear?{contact,reach:evidence}:null;
}
export function chooseEnvironmentSupport(
 s:Session,a:TeamActor,world:SessionWorldGeometry,
 previous:PhysicalContact|null
):ContactClaim|null{
 const f=forward(a.heading),l=left(a.heading);
 const origin=handOrigin(a,f,l),p=sourcePoint(origin);
 const picks:{best:ScoredSupport|null;retained:ScoredSupport|null}={
  best:null,retained:null};
 function push(surface:SupportSurface|null){
  if(!surface)return;
  const retained=!!previous&&previous.releasedAt===null&&
    previous.anchor.id===surface.id;
  const claim=contactForSurface(s,a,surface,world,retained,origin,f,l);
  if(!claim)return;
  const option={claim,score:Math.hypot(
    surface.point.x-origin.x,surface.height-origin.y,
    surface.point.y-origin.z)};
  if(!picks.best||nearerSupport(option,picks.best)<0)picks.best=option;
  if(retained&&(!picks.retained||
     nearerSupport(option,picks.retained)<0))picks.retained=option;
 }
 world.someWallNearPoint(a.p,30,(wall,index)=>{
  if(pointToSegment(a.p,wall)>29)return false;
  push(wallSupportSurface(p,wall,'wall:'+index));return false;
 });
 world.someCoverNearPoint(a.p,38,(cover,index)=>{
  push(coverSupportSurface(p,cover,'cover:'+index));return false;
 });
 // Doorframes are the immutable door endpoints, not a moving leaf:
 // the D4 hinge contact remains separate and higher priority.
 for(const door of s.doors){
  if(door.kind==='sliding'||door.kind==='shutter')continue;
  for(const [suffix,point] of [['a',door.a],['b',door.b]] as const){
   if(distance(a.p,point)>29)continue;
   const normal=unit({x:a.p.x-point.x,y:a.p.y-point.y});
   if(!normal.x&&!normal.y)continue;
   push({id:'frame:'+door.id+':'+suffix,point,normal,
    height:19,kind:'doorframe'});
  }
 }
 // A planted support hand is stable until reach/occlusion truly breaks.
 return (picks.retained??picks.best)?.claim??null;
}
export function teammateShoulderPoint(
 leader:Pick<TeamActor,'p'|'heading'|'posture'|'coverStanceDrop'>,
 lower=0,side:1|-1=1
):ContactPoint3{
 const f=forward(leader.heading),l=left(leader.heading);
 // The previous 21-unit target was below the shoulder and visually drove
 // the support palm into the leader's ribs. Actual shoulder caps are at
 // chest + ~7 world units; move rearward and OUTBOARD onto the top edge.
 return {x:leader.p.x-f.x*5.5+l.x*6.1*side,
   y:(leader.posture==='crouch'?25.5:33.5)-
     (leader.coverStanceDrop??0)-lower,
   z:leader.p.y-f.y*5.5+l.y*6.1*side};
}
/** A physical rear-shoulder attachment, never a permission to shoot through
 * either actor. The lead unit is NEVER modified by this claim.
 */
export function chooseTeammateSupport(
 s:Session,a:TeamActor,world:SessionWorldGeometry,
 previous:PhysicalContact|null
):ContactClaim|null{
 if(a.side!=='blue')return null;
 const f=forward(a.heading),l=left(a.heading);
 // Shoulder-top contacts originate from the raised support arm, not
 // the low weapon/bracing wrist used for walls. This avoids rejecting
 // an anatomically reachable shoulder solely due to the vertical rise.
 const from={...handOrigin(a,f,l),
   y:(a.posture==='crouch'?20:27)-(a.coverStanceDrop??0)};
 let best:ScoredSupport|null=null;
 let retained:ScoredSupport|null=null;
 for(const lead of s.operators){
  if(lead===a||lead.side!==a.side||lead.health<=0||
     lead.surrendered||lead.traversal||lead.squeeze||
     lead.posture!==a.posture||lead.velocity>7||
     lead.pace==='run'||lead.reload>0||
     lead.targetId!==null||lead.treatmentActive)continue;
  if(Math.cos(lead.heading-a.heading)<.91)continue;
  const dx=lead.p.x-a.p.x,dy=lead.p.y-a.p.y;
  const ahead=dx*f.x+dy*f.y,across=dx*l.x+dy*l.y;
  if(ahead<14||ahead>34||Math.abs(across)>11)continue;
  // Prefer shoulder TOP, then upper deltoid. Never fall back to the
  // old rear rib contact; these are stable alternatives at the same ID.
  const sides: (1|-1)[]=[1,-1];
  const shoulderDistance=(side:1|-1)=>{
   const p=teammateShoulderPoint(lead,0,side);
   return Math.hypot(p.x-from.x,p.z-from.z);
  };
  sides.sort((a,b)=>shoulderDistance(a)-shoulderDistance(b));
  // Use the closest shoulder to the actual support-hand origin, retaining
  // the current side if the distance difference is only incidental.
  const oldSide=previous?.anchor.id===lead.id?previous.anchor.shoulderSide:undefined;
  if(oldSide&&shoulderDistance(oldSide)<=shoulderDistance(sides[0])+1.5)
   sides.sort((a,b)=>Number(b===oldSide)-Number(a===oldSide));
  const side=sides[0];
  for(const drop of [0,2.25,4.5]){
   const shoulder=teammateShoulderPoint(lead,drop,side);
   const target={x:shoulder.x,y:shoulder.z};
   const normal=unit({x:a.p.x-target.x,y:a.p.y-target.y});
   if(!normal.x&&!normal.y)continue;
   const contact:PhysicalContact={intent:'teammate',limb:'support-hand',
    anchor:{target:'teammate',id:lead.id,point:shoulder,shoulderSide:side,
     // Palm rests on a TOP-facing shoulder cap, not the back/rib face.
     normal:{x:normal.x*.25,y:Math.sqrt(1-.25*.25),
      z:normal.y*.25}},
    startedAt:s.seconds,releasedAt:null};
   const e={from,acquireReach:SUPPORT_ACQUIRE_REACH,
    retainReach:SUPPORT_RELEASE_REACH,lineClear:true};
   const retaining=!!previous&&previous.releasedAt===null&&
     sameContact(contact,previous);
   if(!contactWithinReach(contact,e,retaining))continue;
   e.lineClear=world.isClear(sourcePoint(from),target,s.doors);
   if(!e.lineClear)break; // lower deltoid cannot bypass the same wall
   // High point wins wherever physically valid, rather than choosing
   // the numerically closest lower shoulder and burying the wrist.
   const candidate={claim:{contact,reach:e},
    score:drop*100+ahead*.35+Math.hypot(shoulder.x-from.x,
     shoulder.y-from.y,shoulder.z-from.z)};
   if(!best||nearerSupport(candidate,best)<0)best=candidate;
   if(previous?.releasedAt===null&&sameContact(contact,previous)&&
      (!retained||nearerSupport(candidate,retained)<0))
      retained=candidate;
   break;
  }
 }
 return (retained??best)?.claim??null;
}
function contactOwnersForActor(s:Session,a:TeamActor):ContactOwners{
 const now=s.seconds;
 const throwActive=inActionWindow(now-a.lastThrowAt,THROW_HAND_SECONDS);
 const doorActive=doorHandoffOwner(a,now)==='door';
 const bashAge=now-a.lastBashAt;
 const pushActive=bashAge>=0&&((a.lastBashRole==='push'&&bashAge<BODY_CONTACT_DURATION)||
   (a.lastBashRole==='glass'&&bashAge<GLASS_BASH_DURATION));
 const guardActive=woundedHandGuard({
  down:a.health<=0,injury:a.injuryStage,hitRegion:a.lastHitRegion,
  aiming:a.aim>.20,
  firing:now-a.lastShotAt>=0&&now-a.lastShotAt<.12,
  hitAge:now-a.lastHitAt
 });
 return resolvePoseContactOwners({surrender:a.surrendered,
  down:a.health<=0,downProgress:a.health<=0?1:0,
  treatmentActive:a.treatmentActive,reloadActive:a.reload>0,
  reloadProgress:a.reloadDuration>0?
   clamp(1-a.reload/a.reloadDuration,0,1):0,
  reloadMode:a.reloadMode??(a.weapon==='shotgun'?'shells':'emergency'),
  throwActive,
  pushActive,woundedGuard:guardActive,doorActive});
}
/** Calm NPCs can use the same actual nearby support surface. No invented
 * seating, relocation, weapon readiness, or combat contact claim. */
export function hostileIdleSupportAllowed(a:TeamActor):boolean{
 return a.side==='red'&&a.alert==='idle'&&!a.contacted&&!a.contact&&a.velocity<=2&&a.aim<=.16&&
  (a.encounterReadiness==='relaxed'||a.encounterReadiness==='unaware')&&
  (a.encounterActivity==='idle'||a.encounterActivity==='resting')&&
  (a.appearanceSeed>>>0)%3===1;
}
export function contextualSupportAllowed(
 s:Session,a:TeamActor,owners:ContactOwners):boolean{
 if((a.side!=='blue'&&!hostileIdleSupportAllowed(a))||a.health<=0||a.surrendered||
  a.traversal||a.traversalPending||a.squeeze||
  a.pace==='run'||a.reload>0||a.secondaryReload||a.treatmentActive||
  shieldIsHeld(a.shieldState??undefined)||handheldLightHeld(a,s.seconds)||
  a.targetId!==null||a.aim>.24||a.velocity>7||
  a.doorHandContact||a.carryingId||a.carriedById||
  a.flashUntil>s.seconds||a.plan[0]?.kind==='tool'||
  a.plan[0]?.kind==='door'||a.plan[0]?.kind==='move'&&
    !a.plan[0]?.stackDoorId||a.plan[0]?.moveMode==='sprint')
  return false;
 return owners.action==='hold'&&owners.left==='weapon'&&actorActionOwner(a,s.seconds,false)==='free';
}
/** Called exactly once after the actual motor phase, never on render.
 * All anchors are observational; this only changes the support hand pose.
 */
export function advanceContextualSupportContacts(s:Session):void{
 // An empty, moving or busy squad must not even ask for geometry.
 // The first truly eligible actor lazily obtains the one session index.
 let world:SessionWorldGeometry|null=null;
 const geometry=()=>world??(world=sessionWorldGeometry(s));
 for(const a of s.operators){
  const previous=a.physicalContact;
  // A recorded release must finish before any different contact begins.
  if(previous?.releasedAt!==null&&previous!==null){
   // A cancelled OPEN must visibly return to the firearm, not switch
   // immediately to a near-identical idle frame brace at the door.
   // The old contact's .30s fade is already zero by this point.
   const cooling=previous.intent==='door'&&
     previous.anchor.id.endsWith(':pre-open')?
     .90:SUPPORT_RELEASE_WINDOW;
   if(s.seconds-previous.releasedAt<cooling)continue;
   a.physicalContact=null;
  }
  const current=a.physicalContact;
  // The real TOOL order and physical keyway have precedence over ordinary
  // idle bracing and teammate support. Never acquire two support contacts.
  const order=a.plan[0];
  const power=order?.kind==='interact'&&(order.interaction==='power-on'||order.interaction==='power-off');
  if(current?.intent==='environment'){
   const collecting=(s.intelGather?.operatorId===a.id&&s.intelGather.itemId===current.anchor.id)||
     (s.primaryIntelReach?.actorId===a.id&&s.primaryIntelReach.itemId===current.anchor.id);
   if(current.releasedAt===null&&!collecting&&(!power||order?.objectId!==current.anchor.id||a.actionTimer<=0||a.health<=0||a.surrendered))
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  if(power){
   if(current?.releasedAt===null)a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  if(current?.intent==='covering'){
   if(current.releasedAt===null&&(!order||!isCoveringAction(order.interaction)||order.objectId!==current.anchor.id||a.actionTimer<=0||a.health<=0||a.surrendered))
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  if(order?.kind==='interact'&&isCoveringAction(order.interaction)){
   if(current?.releasedAt===null)a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  if(order?.kind==='tool'&&order.toolMethod==='pick'&&
     (a.actionTimer>0||current?.intent==='tool'&&current.releasedAt===null)){
   const door=s.doors.find(d=>d.id===order.doorId);
   const next=door?lockpickContactCandidate(s,a,door,current):null;
   if(next&&current?.intent==='tool'&&current.releasedAt===null&&
      sameContact(next,current)){
    a.physicalContact={...next,startedAt:current.startedAt};
   }else if(current?.releasedAt===null){
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   }else if(next&&!current){
    a.physicalContact=next;
   }
   continue;
  }
  if(current?.intent==='tool'){
   if(current.releasedAt===null)
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  // Queued explicit OPEN acquires a stationary, same-side pre-contact.
  // Never touch a door from a remote authored node or force the hinge.
  // D4's moving door grip supersedes this waiting-for-open anchor.
  if(order?.kind==='door'&&
      (order.method==='open'||order.method===undefined)){
   const door=s.doors.find(d=>d.id===order.doorId);
   const next=door?preOpenDoorCandidate(s,a,door,geometry(),current):null;
   if(next&&current?.intent==='door'&&current.releasedAt===null&&
      sameContact(next,current))
    a.physicalContact={...next,startedAt:current.startedAt};
   else if(current?.releasedAt===null)
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   else if(next&&!current)a.physicalContact=next;
   continue;
  }
  if(current?.intent==='door'){
   if(current.releasedAt===null)
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  const owners=contactOwnersForActor(s,a);
  const restAllowed=owners.action==='hold'&&owners.left==='weapon'&&owners.right==='weapon'&&
    coverRestEligible(s,a);
  if(current?.intent==='weapon-rest'||restAllowed){
   const next=restAllowed?sampleCoverWeaponRest(s,a,geometry(),current):null;
   if(next&&(!current||current.intent==='weapon-rest')){
    a.physicalContact=next.contact;
    continue;
   }
   if(current?.intent==='weapon-rest'){
    a.physicalContact=releasePhysicalContact(current,s.seconds);
    continue;
   }
  }
  const allowed=contextualSupportAllowed(s,a,owners);
  if(!allowed){
   if(current?.releasedAt===null)
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   continue;
  }
  // A genuine close aligned stack outranks decorative world bracing;
  // otherwise prefer retaining the current surface to prevent twitching.
  const currentWorld=geometry();
  const team=a.side==='blue'?chooseTeammateSupport(s,a,currentWorld,current):null;
  // A stack assignment or a deliberate NPC rest supplies intent.
  // Merely stopping beside a wall must leave the support hand free.
  const bracing=a.velocity<=1&&(a.side==='red'?hostileIdleSupportAllowed(a):
    a.aimInstruction?.source==='stack'||!!order?.stackDoorId||
    order?.kind==='wait'&&!!order.doorId);
  const surface=team||!bracing?null:chooseEnvironmentSupport(s,a,currentWorld,current);
  const candidate=team??surface;
  const choice=candidate?selectSinglePhysicalContact(
    candidate,owners,s.seconds,current):null;
  if(choice){
   if(current?.releasedAt===null&&sameContact(current,choice)){
    // Geometry follows the actual leader and wall, but the grip clock is
    // stable and recorded once at first valid physical acquisition.
    a.physicalContact={...choice,startedAt:current.startedAt};
   }else if(current?.releasedAt===null){
    a.physicalContact=releasePhysicalContact(current,s.seconds);
   }else a.physicalContact=choice;
  }else if(current?.releasedAt===null){
   a.physicalContact=releasePhysicalContact(current,s.seconds);
  }
 }
}
