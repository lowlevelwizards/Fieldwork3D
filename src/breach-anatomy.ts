/** Operator-local anatomical references.
 * +X forward, +Y up, +Z firing-side shoulder. Values are in chest space. */
import type {Handling} from './breach-weapon-pose.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {LEG_HIP_HEIGHT,LEG_REST_RISE} from './breach-leg-geometry.ts';
import {HANDLING_PROFILES,type HandlingProfile}
  from './breach-handling-profiles.ts';
export type Anchor3={x:number;y:number;z:number};
export const ANATOMY={
  shoulderLeft:{x:1,y:4,z:-7},
  shoulderRight:{x:1,y:4,z:7},
  eyeRight:{x:5.0,y:12.7,z:3.0},
  headRest:{x:0,y:10,z:0},
  neutralHip:LEG_HIP_HEIGHT+LEG_REST_RISE,
} as const;
/** Two separate physical contacts: regular ready/aim rests the buttplate
 * on the FRONT upper-chest/shoulder surface. Short-stock RELEASES that
 * shoulder seat and brings the buttplate BACK along the right ribs, under
 * the armpit near the waist. A negative chest-local X is behind the front
 * surface, negative Y is down, positive Z is the firing-side underarm.
 * Both the visible model and shot-time muzzle share this authority. */
export const equipmentStockPush=(equipment?:EquipmentLoadout):number=>
  equipment?.slots.armor==='armor-carrier'?.90:
  equipment?.slots.armor==='armor-soft'?.43:0;
/** Independent underarm stock contact, not an adjustment to the ADS socket.
 * The cap lands beside (not inside) the lower right torso; armor shifts it
 * only slightly outward. Never force a short-stock butt onto the shoulder. */
export function shortStockUnderarmPocket(forwardPush=0):Anchor3{
 const armor=Math.max(0,Math.min(1.25,forwardPush));
 return {x:-1.90+armor*.25,y:-4.65,z:8.15+armor*.20};
}
export function stockPocket(mode:Handling,forwardPush=0):Anchor3{
 const xPush=Math.max(0,Math.min(1.25,forwardPush));
  switch(mode){
    case 'high':return {x:3.9+xPush,y:-2.3,z:6.6};
    case 'low':return {x:3.45+xPush,y:4.45,z:4.8};
    case 'ready':return {x:5.10+xPush,y:4.45,z:5.38};
    // SHORT disengages the front shoulder socket entirely.
    case 'short':return shortStockUnderarmPocket(xPush);
    case 'point':return {x:5.30+xPush,y:5.20,z:5.42};
    case 'ads':return {x:5.38+xPush,y:5.65,z:5.48};
  }
}
/** Target for a two-bone elbow. The rig converts this anatomical point to a
 * shoulder-relative bend direction. Mirrored arms intentionally differ:
 * support reaches forward, firing arm gets a little more outward clearance.
 * The profile supplied by the rig may be mid-transition. */
export function elbowCorridor(mode:Handling,side:-1|1,
  profile:Pick<HandlingProfile,'elbowTuck'|'supportElbowFlare'|
    'firingElbowFlare'>=HANDLING_PROFILES[mode]):Anchor3{
  const tuck=Math.max(0,Math.min(1,profile.elbowTuck));
  const flare=side===-1?profile.supportElbowFlare:
    profile.firingElbowFlare;
  // Carry the tucked stock with a compact firing elbow, still pointing
  // down and slightly out—not a wing flapping backward behind the shoulder.
  if(mode==='short'&&side===1)
    return {x:4.05,y:-2.8,z:8.5+(flare-.74)*.35};
  const forward=mode==='ready'||mode==='point'||mode==='ads'?1.45:0;
  return {x:5+forward-tuck*.55+(side===-1?.15:0),
    y:-7.5-1.2*tuck,z:side*(8.0-.55*tuck+flare)};
}
/** Soft anatomical preference shared by dynamic and fallback IK.
 * Hard armor, hand contacts and bone lengths always remain authoritative. */
export function anatomicalElbowCost(shoulder:Anchor3,elbow:Anchor3,
 _wrist:Anchor3,side:-1|1,outboardFiring=false):number{
 const outward=side*(elbow.z-shoulder.z);
 const forward=elbow.x-shoulder.x;
 const drop=shoulder.y-elbow.y;
 const shortGap=outboardFiring&&side===1?
   Math.max(0,1.0-(elbow.z-shoulder.z)):0;
 return Math.max(0,-outward-.8)*1.05+
   Math.max(0,outward-5.8)*.65+
   Math.max(0,-forward-1.4)*.65+
   Math.max(0,forward-9.5)*.22+
   Math.max(0,.65-drop)*1.45+
   Math.max(0,drop-10)*.32+
   shortGap*1.75;
}
/** Forward/down carry corridor. Zero means an acceptable elbow; a wrist
 * that cannot be solved here reports a constraint failure rather than
 * being solved with a winging, backward limb. */
export function carryElbowViolation(shoulder:Anchor3,elbow:Anchor3,
 side:-1|1):number{
 const rear=Math.max(0,shoulder.x-elbow.x-.45);
 const raised=Math.max(0,elbow.y-shoulder.y+.15);
 const flare=side*(elbow.z-shoulder.z);
 const wing=Math.max(0,flare-6.0);
 // The support arm naturally reaches IN toward a right-shouldered gun;
 // rearward and excessive outward winging remain disallowed.
 const cross=Math.max(0,-flare-(side===-1?5.8:2.7));
 return rear+raised+wing+cross;
}
export function anchorGap(a:Anchor3,b:Anchor3){
  return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
}
