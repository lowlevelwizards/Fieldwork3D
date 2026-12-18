/** Fieldwork's fixed-step, two-hand COVER REST. A surface contact grants
 * neither a new order nor a shot. The contact clock also drives replay. */
import type {Obstacle,Pt} from './breach-core.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {coverHeight,effectiveAimHeight} from './breach-cover-height.ts';
import {assessFireLane} from './breach-fire-safety.ts';
import {safetyBodyFor} from './breach-friendly-safety-volume.ts';
import {sampleWeaponSpan,type MuzzleInput} from './breach-muzzle.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {handheldLightHeld} from './equipment-weapon-light-operations.ts';
import {shieldIsHeld} from './breach-shield-state.ts';
import {hasGroundedPrimary} from './breach-grounded-primary.ts';
import {retentionBusy} from './breach-weapon-retention-live.ts';
import {hardWindowCoveringsBlockRay} from './breach-window-covering-optics.ts';
import {physicalContactWeight,type PhysicalContact} from './breach-physical-contact-anchor.ts';
import {sessionWorldGeometry,type SessionWorldGeometry} from './breach-world-context.ts';

import {REST_GRIP_HEIGHT,REST_PULLBACK,restShoulderOffset,coverRestSurfaceKey} from './breach-cover-rest-fit.ts';
export const COVER_REST_SPREAD_REDUCTION=.08;
const MAX_SETTLE=3.7;
const TOP_PAD=1.8;
const onTop=(o:Obstacle,x:number,z:number)=>
  Math.abs(x-o.x)<=o.w/2-TOP_PAD&&Math.abs(z-o.y)<=o.h/2-TOP_PAD;

function stableTop(o:Obstacle):boolean{
 // Explicit square, solid collision tops. No glass, seating, plants, or
 // vehicles (those have a different shape from their broadphase bounds).
 return !o.destroyed&&!o.toppled&&!o.vehicleProfile&&
   (o.low===true||/counter|desk|table|crate|barricade|workbench/i.test(o.fixture??''))&&
   !/glass|mesh|cloth|fence|tree|foliage|window/i.test(o.fixture??'')&&
   coverHeight(o)>=10&&coverHeight(o)<=29;
}

export function coverRestEligible(s:Session,a:TeamActor):boolean{
 const order=a.plan[0];
 return a.health>0&&!a.surrendered&&!a.restrained&&a.velocity<=2&&Math.abs(a.turning)<=.25&&
   a.aim>=.10&&Math.cos(a.heading-a.weaponYaw)>.87&&
   (!!a.targetId||!!a.aimInstruction&&a.aimInstruction.source!=='stack'&&a.aimInstruction.source!=='entry')&&
   !a.traversal&&!a.traversalPending&&!a.squeeze&&!a.fireRetreatTarget&&a.pace!=='run'&&
   !a.reload&&!a.secondaryReload&&a.magazine>0&&!a.treatmentActive&&!a.doorHandContact&&
   !a.transportContact&&!a.carryingId&&!a.carriedById&&a.flashUntil<=s.seconds&&
   s.seconds-a.lastThrowAt>=.70&&s.seconds-a.lastBashAt>=.62&&
   (s.seconds-a.lastDoorAt>=1.12||a.lastDoorMethod==='kick')&&!a.retentionHolstering&&
   (!a.secondarySwitch||a.secondarySwitch.active==='primary'&&a.secondarySwitch.desired==='primary'&&a.secondarySwitch.fraction===0)&&
   (!order||order.kind==='look'||order.kind==='wait'||order.kind==='sync')&&
   !shieldIsHeld(a.shieldState??undefined)&&!handheldLightHeld(a,s.seconds)&&
   hasIssuedPrimary(a.equipment)&&!hasGroundedPrimary(a)&&!retentionBusy(a);
}
function actorMuzzleInput(a:TeamActor,target?:TeamActor):MuzzleInput{
 return {x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:a.weaponYaw,
   shoulderOffset:a.aimSideOffset??0,weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,
   equipment:a.equipment,aim:target?a.aim:0,handlingIntent:target?'engage':'look',
   threatRange:target?Math.hypot(a.p.x-target.p.x,a.p.y-target.p.y):null,posture:a.posture,velocity:a.velocity,recoil:a.recoil,
   coverStanceDrop:a.coverStanceDrop??0};
}

type RestFit={point:{x:number;y:number;z:number};dy:number};
/** Pure footprint / height fit for the supported pose. Reused at ignition
 * after any aim or roster changes in the same simulation tick. */
function restOnTop(s:Session,a:TeamActor,world:SessionWorldGeometry,
 o:Obstacle,base:ReturnType<typeof sampleWeaponSpan>,target?:TeamActor):RestFit|null{
 const grip=base.grips?.[1],rear=base.rear;
 if(!grip||!rear||!base.twoHanded||!onTop(o,grip.x,grip.z)||
    Math.abs(a.p.x-o.x)<o.w/2&&Math.abs(a.p.y-o.y)<o.h/2)return null;
 // Keep the deeper receiver/grip behind the near edge. Only the
 // support furniture belongs over the contact patch.
 const primary=base.grips?.[0];
 if(!primary||Math.abs(primary.x-o.x)<=o.w/2+3.1&&Math.abs(primary.z-o.y)<=o.h/2+3.1)return null;
 const height=coverHeight(o),dy=height+REST_GRIP_HEIGHT-grip.y;
 if(Math.abs(dy)>MAX_SETTLE||base.y+dy<height+1)return null;
 const muzzle={x:base.x,y:base.z},stock={x:rear.x,y:rear.z};
 const y=base.y+dy;
 const marked=a.aimInstruction?.point;
 const lookDistance=marked?Math.hypot(marked.x-muzzle.x,marked.y-muzzle.y):0;
 const probe=Math.min(110,Math.max(22,lookDistance));
 const end:Pt=target?.p??{x:muzzle.x+Math.cos(base.yaw)*probe,y:muzzle.y+Math.sin(base.yaw)*probe};
 const along=(end.x-muzzle.x)*Math.cos(base.yaw)+(end.y-muzzle.y)*Math.sin(base.yaw);
 if(along<2)return null;
 // Passive WATCH/LOOK points have no authored target elevation. Test its
 // horizontal ready lane; actual shot preflight uses the real target height.
 const endY=target?effectiveAimHeight(target):y;
 const people=s.operators.filter(p=>p!==a&&p.health>0&&p.side===a.side).map(safetyBodyFor);
 if(a.side==='blue')for(const p of s.civilians)if(p.health>0&&!p.carriedById)
   people.push(safetyBodyFor({p:p.p,posture:'stand'}));
 if(assessFireLane(stock,rear.y+dy,muzzle,y,world.cover,world.walls,s.doors,people,'weapon').blocker!=='clear'||
    assessFireLane(muzzle,y,end,endY,world.cover,world.walls,s.doors,people).blocker!=='clear'||
    hardWindowCoveringsBlockRay(s,stock,muzzle,y)||hardWindowCoveringsBlockRay(s,muzzle,end,y,endY))return null;
 return {point:{x:grip.x,y:height,z:grip.z},dy};
}

export function sampleCoverWeaponRest(s:Session,a:TeamActor,world:SessionWorldGeometry,
 previous:PhysicalContact|null,target?:TeamActor,bearing=a.weaponYaw):{contact:PhysicalContact;dy:number}|null{
 if(!coverRestEligible(s,a))return null;
 let base:ReturnType<typeof sampleWeaponSpan>|undefined;
 let best:{contact:PhysicalContact;dy:number}|null=null;
 const retained=previous?.intent==='weapon-rest'&&previous.releasedAt===null?previous:null;
 const intended=target??(a.targetId?s.operators.find(p=>p.id===a.targetId&&p.health>0):undefined);
 world.someCoverNearPoint(a.p,33,(o,i)=>{
   if(!stableTop(o))return false;
   const id=coverRestSurfaceKey(o,i);
   if(retained&&retained.anchor.id!==id)return false;
   base??=sampleWeaponSpan({...actorMuzzleInput(a,intended),weaponYaw:bearing,coverRestGrip:true,shoulderOffset:restShoulderOffset(a.aimSideOffset??0,1),shoulderPullback:REST_PULLBACK},true,true);
   const fit=restOnTop(s,a,world,o,base,intended);
   if(!fit)return false;
   // An anchor may slide on the same top, but only within its acquired arc.
   const acquiredYaw=retained?.anchor.restYaw??a.weaponYaw;
   if(Math.cos(bearing-acquiredYaw)<.955)return false;
   if(!best||Math.abs(fit.dy)<Math.abs(best.dy)){
    best={dy:fit.dy,contact:{intent:'weapon-rest',limb:'support-forearm',
      anchor:{target:'surface',id,point:fit.point,normal:{x:0,y:1,z:0},restYaw:acquiredYaw,restLift:fit.dy},
      startedAt:retained?.startedAt??s.seconds,releasedAt:null}};
   }
   return !!retained;
 });
 return best;
}

/** No lingering gameplay benefit from a stale/rest-releasing anchor. The
 * movement out is animated, while a detached gun immediately rolls normally. */
export function coverRestAtShot(s:Session,a:TeamActor,target:TeamActor,bearing=a.weaponYaw):{weight:number;lift:number;pullback:number;side:number}|null{
 const c=a.physicalContact;
 if(c?.intent!=='weapon-rest'||c.releasedAt!==null)return null;
 const found=sampleCoverWeaponRest(s,a,sessionWorldGeometry(s),c,target,bearing);
 const settle=physicalContactWeight(c,s.seconds);
 if(!found||settle<.65)return null;
 const weight=(settle-.65)/.35;
 return {weight,lift:found.dy*settle,pullback:REST_PULLBACK*settle,side:restShoulderOffset(a.aimSideOffset??0,settle)};

}
