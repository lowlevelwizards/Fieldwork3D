import {restorePrimaryAmmo} from './breach-primary-ammo.ts';
import {groundItemFit} from './breach-ground-item-fit.ts';
import {GROUND_CONTACT_SECONDS,GROUND_RISE_SECONDS} from './breach-ground-action-pose.ts';
import {firearmIdentity} from './breach-firearm-identity.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {shieldIsHeld} from './breach-shield-state.ts';
/** WR10: world ownership for a temporarily grounded primary. Uses the
 * existing Session firearm registry; no duplicate inventory or evidence. */
import type {Session,TeamActor} from './breach-game.ts';
import {readSlingKind} from './breach-weapon-retention.ts';
import {droppedItemPlacement,type DroppedFirearm} from './breach-suspect-weapons.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {sweptBodyClear} from './breach-navigation.ts';
export const GROUNDED_PRIMARY_REACH=30;
export const GROUNDED_CONTACT_REACH=15;
export function orderKeepsPrimaryGrounded(order:TeamActor['plan'][number]|undefined):boolean{
 return !!order&&(['treat','recover-medical','evacuate','tool'].includes(order.kind)||order.kind==='interact'&&['restrain-civilian','unrestrain-civilian','restrain-suspect','search-suspect','shield-control','place-primary'].includes(order.interaction??''));
}
export const hasGroundedPrimary=(a:Pick<TeamActor,'groundedPrimaryId'>)=>a.groundedPrimaryId!=null;
export function usesUnslungPlacement(s:Session,a:TeamActor){
 return a.side==='blue'&&hasIssuedPrimary(a.equipment)&&!!a.weaponConfiguration&&
  readSlingKind(a.weaponConfiguration.slots.sling)==='none'&&
  Array.isArray(s.droppedFirearms)&&Array.isArray(s.doors)&&
  Array.isArray(s.coverState)&&Array.isArray(s.civilians);
}
export function ownGroundedPrimary(s:Session,a:TeamActor):DroppedFirearm|undefined{
 return s.droppedFirearms?.find(w=>w.id===a.groundedPrimaryId&&w.ownerId===a.id&&
  w.temporaryPlacement===true&&w.status==='loose'&&!w.secondaryWeapon);
}
export function canRetrieveGroundedPrimary(s:Session,a:TeamActor){
 const item=ownGroundedPrimary(s,a);
 return !!item&&a.health>0&&Math.hypot(a.p.x-item.p.x,a.p.y-item.p.y)<=GROUNDED_PRIMARY_REACH&&
  sweptBodyClear(a.p,item.p,s.doors,1.5,sessionWorldGeometry(s));
}
export function retrieveGroundedPrimary(s:Session,a:TeamActor):boolean{
 const item=ownGroundedPrimary(s,a);
 if(!item||!canRetrieveGroundedPrimary(s,a))return false;
 // Weapon identity and stored ammunition stay exactly as placed.
 a.primaryFirearmId=item.physicalId??firearmIdentity(a,'primary');
 a.primaryFirearmOriginId=item.originOwnerId??item.ownerId;
 restorePrimaryAmmo(a,item,true);
 item.status='retrieved';a.groundedPrimaryId=null;
 a.primaryPlacement={order:a.plan[0]?.id??-1,kind:'retrieved',elapsed:0,point:{...item.p},heading:item.heading};
 refreshCarriedBurden(a);
 return true;
}
export function prepareGroundedPrimary(s:Session,a:TeamActor,dt:number,deliberate=false):boolean{
 if(deliberate&&(a.side!=='blue'||!hasIssuedPrimary(a.equipment)||!a.weaponConfiguration||a.health<=0||a.surrendered||a.carryingId||shieldIsHeld(a.shieldState)))return false;
 if(hasGroundedPrimary(a)){
  // A deliberate request can promote an existing temporary placement, but
  // cannot reclaim or re-place a firearm another actor already secured.
  if(!deliberate)return true;
  const item=ownGroundedPrimary(s,a);
  if(!item||!canRetrieveGroundedPrimary(s,a))return false;
  item.deliberatePlacement=true;
  return true;
 }
 if(!deliberate&&!usesUnslungPlacement(s,a))return true;
 if(a.reload>0||a.secondaryReload)return false;
 const order=a.plan[0]?.id??-1;
 const prior=a.primaryPlacement;
 let elapsed=(prior?.order===order&&prior.kind==='place'?prior.elapsed:0)+dt;
 const world=sessionWorldGeometry(s);
 const fit=groundItemFit(s,a);
 const reachable=(p:TeamActor['p'])=>Math.hypot(a.p.x-p.x,a.p.y-p.y)<=GROUNDED_CONTACT_REACH&&
   world.passable(p,7)&&sweptBodyClear(a.p,p,s.doors,1.5,world)&&
   !s.operators.some(o=>o!==a&&o.health>0&&Math.hypot(o.p.x-p.x,o.p.y-p.y)<17);
 let chosen=prior?.order===order&&prior.kind==='place'&&prior.point&&reachable(prior.point)?
   fit(prior.point,prior.heading):null;
 if(!chosen){
  search:for(const radius of [13,10,7])for(const angle of [0,-Math.PI/4,Math.PI/4,-Math.PI/2,Math.PI/2,Math.PI]){
   const p={x:a.p.x+Math.cos(a.heading+angle)*radius,y:a.p.y+Math.sin(a.heading+angle)*radius};
   if(reachable(p)&&(chosen=fit(p)))break search;
  }
 }
 const point=chosen?.p;
 if(!point){a.velocity=0;a.aim=0;a.primaryPlacement={order,kind:'place',elapsed};return false;}
 if(!prior?.point||prior.point.x!==point.x||prior.point.y!==point.y||prior.heading!==chosen?.heading)elapsed=dt;
 a.velocity=0;a.aim=0;a.primaryPlacement={order,kind:'place',elapsed,point,heading:chosen?.heading};
 if(elapsed<GROUND_CONTACT_SECONDS)return false;
 if(!sessionWorldGeometry(s).passable(point,1.5)||
    !sweptBodyClear(a.p,point,s.doors,1.5,sessionWorldGeometry(s)))return false;
 const item:DroppedFirearm={id:s.nextEffectId++,ownerId:a.id,physicalId:firearmIdentity(a,'primary'),originOwnerId:a.primaryFirearmOriginId??a.id,p:point,
  heading:a.primaryPlacement.heading??a.heading,at:s.seconds,weapon:a.weapon,
  weaponConfiguration:a.weaponConfiguration?structuredClone(a.weaponConfiguration):undefined,
  loadedRounds:a.magazine,reserveRounds:0,reserveWithCarrier:true,magazineId:a.insertedMagazineId,magazineCapacity:a.insertedMagazineCapacity,
  status:'loose',temporaryPlacement:true,deliberatePlacement:deliberate||undefined};
 s.droppedFirearms.push(item);a.groundedPrimaryId=item.id;
 a.magazine=0;a.insertedMagazineId='';a.insertedMagazineCapacity=undefined; // only the inserted ammunition follows the body
 refreshCarriedBurden(a);
 a.primaryPlacement={order,kind:'placed',elapsed:0,point:{...point},heading:item.heading};
 return true;
}
/** Automatic pickup only if the exact world item remains within reach.
 * Moving away or another actor securing it never teleports it back. */
export function advanceGroundRecovery(s:Session,a:TeamActor,dt:number):boolean{
 const order=a.plan[0];
 if(a.primaryPlacement?.kind==='retrieve'&&(a.primaryPlacement.order!==(order?.id??-1)||!canRetrieveGroundedPrimary(s,a)))a.primaryPlacement=undefined;
 if(a.primaryPlacement?.kind==='place'&&a.primaryPlacement.order!==(order?.id??-1))a.primaryPlacement=undefined;
 const placement=a.primaryPlacement;
 if(placement&&(placement.kind==='placed'||placement.kind==='retrieved')&&placement.point&&
    placement.elapsed<GROUND_RISE_SECONDS&&a.health>0&&!a.surrendered){
  a.primaryPlacement={...placement,elapsed:Math.min(GROUND_RISE_SECONDS,placement.elapsed+dt)};
  a.velocity=0;a.aim=0;
  if(a.primaryPlacement.elapsed<GROUND_RISE_SECONDS)return true;
 }
 if(!hasGroundedPrimary(a)){
  if(a.primaryPlacement?.order!==order?.id)a.primaryPlacement=undefined;
  return false;
 }
 if(a.health<=0||a.surrendered||a.carryingId||shieldIsHeld(a.shieldState)||order?.interaction==='shield-control')return false;
 if(a.primaryPlacement?.kind==='placed'&&a.primaryPlacement.order===order?.id||orderKeepsPrimaryGrounded(order))return false;
 if(order?.kind==='switch-weapon'&&(order.weaponHand??'secondary')==='secondary'||
    (a.secondarySwitch?.fraction??0)>0)return false;
 if(order?.interaction==='secure-firearm'&&order.objectId==='weapon:'+a.groundedPrimaryId)return false;
 if(ownGroundedPrimary(s,a)?.deliberatePlacement||!canRetrieveGroundedPrimary(s,a))return false;
 const item=ownGroundedPrimary(s,a);
 if(!item||Math.hypot(a.p.x-item.p.x,a.p.y-item.p.y)>GROUNDED_CONTACT_REACH)return false;
 return advanceTimedGroundRetrieval(s,a,dt);
}
export function advanceTimedGroundRetrieval(s:Session,a:TeamActor,dt:number):boolean{
 const item=ownGroundedPrimary(s,a);
 if(!item||!canRetrieveGroundedPrimary(s,a)||Math.hypot(a.p.x-item.p.x,a.p.y-item.p.y)>GROUNDED_CONTACT_REACH)return false;
 const order=a.plan[0]?.id??-1;
 const elapsed=(a.primaryPlacement?.kind==='retrieve'&&a.primaryPlacement.order===order?a.primaryPlacement.elapsed:0)+dt;
 a.primaryPlacement={order,kind:'retrieve',elapsed,point:{...item.p},heading:item.heading};
 a.velocity=0;a.aim=0;
 if(elapsed>=GROUND_CONTACT_SECONDS)retrieveGroundedPrimary(s,a);
 return true;
}

/** A downed owner's unslung long gun remains at the pickup site.
 * Existing loose/secured records are authoritative; never publish a duplicate. */
export function releaseCasualtyPrimary(s:Session,a:TeamActor):boolean{
 if(a.health>0||!hasIssuedPrimary(a.equipment)||readSlingKind(a.weaponConfiguration?.slots.sling)!=='none')return false;
 if(hasGroundedPrimary(a)||s.droppedFirearms.some(w=>w.status!=='retrieved'&&!w.secondaryWeapon&&(w.physicalId===firearmIdentity(a,'primary')||w.ownerId===a.id&&!w.physicalId)))return false;
 const item:DroppedFirearm={id:s.nextEffectId++,ownerId:a.id,physicalId:firearmIdentity(a,'primary'),originOwnerId:a.primaryFirearmOriginId??a.id,
  ...droppedItemPlacement(s,a),at:s.seconds,weapon:a.weapon,
  weaponConfiguration:a.weaponConfiguration?structuredClone(a.weaponConfiguration):undefined,
  loadedRounds:a.magazine,reserveRounds:0,reserveWithCarrier:true,magazineId:a.insertedMagazineId,magazineCapacity:a.insertedMagazineCapacity,
  status:'loose',temporaryPlacement:true,deliberatePlacement:true};
 s.droppedFirearms.push(item);a.groundedPrimaryId=item.id;
 a.magazine=0;a.insertedMagazineId='';a.insertedMagazineCapacity=undefined;a.primaryPlacement=undefined;
 refreshCarriedBurden(a);return true;
}

/** End-of-operation disposition of the exact deliberately placed body.
 * Securing by a recovered teammate or clean support handover returns it to HQ;
 * loose property outside a transferred scene does not teleport home. */
export function deliberatePrimarySettlement(s:Pick<Session,'droppedFirearms'|'handoverCompleted'|'handoverUnresolvedThreats'>,
 a:Pick<TeamActor,'id'|'groundedPrimaryId'|'reserve'|'primaryFirearmId'>,recoveredIds:ReadonlySet<string>):{disposition:'returned'|'lost';rounds:number;carriedRounds?:number}|null{
 if(a.groundedPrimaryId==null)return null;
 const item=s.droppedFirearms.find(w=>w.id===a.groundedPrimaryId&&w.ownerId===a.id&&w.temporaryPlacement&&!w.secondaryWeapon&&w.status!=='retrieved');
 if(!item||item.physicalId&&a.primaryFirearmId&&item.physicalId!==a.primaryFirearmId)return null;
 const returned=s.handoverCompleted===true&&(s.handoverUnresolvedThreats??0)===0||
   item.status==='secured'&&!!item.securedById&&recoveredIds.has(item.securedById);
 const carriedRounds=item.reserveWithCarrier&&recoveredIds.has(a.id)?Math.max(0,a.reserve):0;
 return {disposition:returned?'returned':'lost',rounds:returned?item.loadedRounds+item.reserveRounds:0,
  ...(carriedRounds?{carriedRounds}:{})};
}

/** Resolve the original issued serial, even if the original actor still has
 * a stale ground reference after a teammate retrieved the item. The normal
 * held/unchanged path retains legacy campaign settlement behavior. */
export function issuedPrimarySettlement(
 s:Pick<Session,'droppedFirearms'|'handoverCompleted'|'handoverUnresolvedThreats'>,
 a:Pick<TeamActor,'id'|'groundedPrimaryId'|'reserve'|'primaryFirearmId'>,
 members:readonly Pick<TeamActor,'id'|'groundedPrimaryId'|'primaryFirearmId'|'magazine'>[],
 serialId:string,recoveredIds:ReadonlySet<string>
):ReturnType<typeof deliberatePrimarySettlement>{
 if(!a.primaryFirearmId)return deliberatePrimarySettlement(s,a,recoveredIds);
 if(a.primaryFirearmId===serialId){
  if(a.groundedPrimaryId==null)return null;
  const direct=deliberatePrimarySettlement(s,a,recoveredIds);
  if(direct)return direct;
 }
 const holder=members.find(other=>other.primaryFirearmId===serialId&&other.groundedPrimaryId==null);
 const world=s.droppedFirearms.find(w=>w.physicalId===serialId&&!w.secondaryWeapon&&w.status!=='retrieved');
 const returned=holder?recoveredIds.has(holder.id):!!world&&(
  world.status==='secured'&&!!world.securedById&&recoveredIds.has(world.securedById)||
  s.handoverCompleted===true&&(s.handoverUnresolvedThreats??0)===0);
 return {disposition:returned?'returned':'lost',
  rounds:returned?(holder?.magazine??world?.loadedRounds??0):0,
  ...(recoveredIds.has(a.id)&&a.reserve>0?{carriedRounds:a.reserve}:{})};
}
