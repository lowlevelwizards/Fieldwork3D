/** S6.2: pure authored two-hand sidearm silhouette targets.
 * Chest-local axes: +X forward, +Y up, +Z firing side.
 * No world mutation, shot-time clearance, random animation or second IK.
 * Both hands remain bounded inside the existing 10+10 arm reach budget.
 */
import {secondaryFreeAccent} from './breach-manipulation-choreography.ts';
import type {Anchor3} from './breach-anatomy.ts';
export type SecondaryPoseTarget=Readonly<{
 weight:number;firing:Anchor3;support:Anchor3;
}>;
/** Authored pistol art-space offsets for Lab pose presentation only. */
export type LabPistolContacts=Readonly<{
 primaryFromPivot:Anchor3;
 supportOffset:Anchor3;
 slideOffset:Anchor3;
}>;
/** Compact, one-handed Lab retention. Both hands remain in front of the
 * torso, on their own anatomical sides. The support palm guards the left
 * chest rather than crossing over the gun; downward poles keep the elbows
 * hanging near the ribs instead of making a folded X across the vest.
 * Never passed to a live gameplay character.
 */
export const LAB_CLOSE_RETENTION=Object.freeze({
 firing:{x:8.05,y:-1.8,z:6.5},
 support:{x:7.05,y:1.0,z:-5.9},
 firingElbowPole:{x:7,y:-12,z:1},
 supportElbowPole:{x:7,y:-12,z:-1}
}) satisfies Readonly<{
 firing:Anchor3;support:Anchor3;
 firingElbowPole:Anchor3;supportElbowPole:Anchor3
}>;
const clamp=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const smooth=(t:number)=>{const x=clamp(t);return x*x*(3-2*x);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const blend=(a:Anchor3,b:Anchor3,t:number):Anchor3=>({
 x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t)
});
const add=(a:Anchor3,b:Anchor3):Anchor3=>({
 x:a.x+b.x,y:a.y+b.y,z:a.z+b.z
});
/** Follow the pistol's rendered Z pitch for contact offsets, rather than
 * leaving the support palm horizontal while the weapon tilts. */
const pitched=(pt:Anchor3,pitch:number):Anchor3=>{
 const angle=Number.isFinite(pitch)?pitch:0;
 const c=Math.cos(angle),s=Math.sin(angle);
 return {x:pt.x*c-pt.y*s,y:pt.x*s+pt.y*c,z:pt.z};
};
/** At low readiness the pistol is held close to the sternum; ADS extends
 * both wrists together, not a rifle stock into the shoulder. Obstruction
 * draws to a downrange retention grip rather than forcing the muzzle into
 * a surface. Reload reaches from an existing left support hand to the
 * carried magazine's approximate belt/rig/pocket corridor and magwell.
 */
export const secondaryCarryPitch=(stance?:'low'|'high'|'ready'|'retention')=>
 stance==='low'?-.30:stance==='high'?.40:0;
const PISTOL_READY_ENDPOINT=.62;
export const secondaryReadyBlend=(amount:number|undefined)=>
 amount===undefined?1:clamp(amount/PISTOL_READY_ENDPOINT);
/** Game presentation only. Shot-time callers omit the progress sample. */
export function secondaryReadyPitch(stance:'low'|'high'|'ready'|undefined,
 amount?:number,from?:'low'|'high'|'ready'):number{
 const target=secondaryCarryPitch(stance);
 if(amount===undefined)return target;
 if(amount<=PISTOL_READY_ENDPOINT)return lerp(secondaryCarryPitch(from),target,secondaryReadyBlend(amount));
 const end=stance==='high'?1.34:stance==='low'?-1.30:target;
 return lerp(target,end,clamp((amount-PISTOL_READY_ENDPOINT)/(1-PISTOL_READY_ENDPOINT)));
}
export function secondaryUpperBodyTargets(input:Readonly<{
 fraction:number;aim:number;moving:boolean;obstructed:boolean;
 reloadProgress?:number|null;
 authoredManipulation?:boolean;
 /** Optional Lab-only distinction; normal tactical ready/ADS is unchanged. */
 stance?:'high'|'low'|'ready'|'retention';
 /** Live passive posture from the shared carry decision, not a Lab override. */
 liveStance?:'high'|'low'|'ready'|'retention';
 liveFrom?:'high'|'low'|'ready';
 /** Display-only retract toward the existing close-contact pocket. */
 compact?:number;
 /** Lab-only transition toward the requested ready posture. */
 stanceBlend?:number;
 /** Lab-only model-specific G19/G26/M9 contacts. */
 labContacts?:LabPistolContacts;
 /** Lab-only empty-reload support hand animation. */
 labSlideRack?:Readonly<{weight:number;pull:number}>|null;
 /** Lab-only visible muzzle pitch for model-specific hand alignment. */
 labPitch?:number;
}>):SecondaryPoseTarget{
 const weight=smooth((clamp(input.fraction)-.08)/.78);
 const ads=smooth(input.aim)*(input.moving ? .88 : 1);
 // Live readiness and ADS use the shared shot-authoritative hand targets.
 // Keep the wrists forward and elevated without exceeding the arm budget.
 const laboratory=input.stance!==undefined;
 const stance=input.stance??input.liveStance;
 const baseReady:Anchor3=laboratory?
  {x:10.0,y:.65,z:3.2}:{x:13.2,y:.1,z:3.3};
 const readyAt=(stance:string|undefined):Anchor3=>stance==='high'?
  // High ready stays elevated but clear of the chin and face.
  {x:11.8,y:3.65,z:3.1}:stance==='low'?
  // Low ready stays in front of the belt, not near the thigh.
  {x:10.0,y:-4.05,z:3.3}:baseReady;
 const ready=blend(readyAt(input.liveFrom),readyAt(stance),
  clamp(input.stanceBlend??1));
 const extended:Anchor3=laboratory?
  {x:17.4,y:6.1,z:2.55}:{x:18.0,y:3.2,z:2.55};
 const retention:Anchor3=laboratory?
  LAB_CLOSE_RETENTION.firing:{x:5.7,y:-5.7,z:4.9};
 const firing=input.obstructed||stance==='retention'?retention:
  blend(blend(ready,extended,ads),retention,clamp(input.compact??0));
 const supportBase:Anchor3=laboratory?
  {x:9.4,y:.15,z:1.1}:{x:12.1,y:-.5,z:1.0};
 const supportAt=(stance:string|undefined):Anchor3=>stance==='high'?
  {x:10.7,y:3.25,z:1.15}:stance==='low'?
  {x:9.4,y:-4.3,z:1.1}:supportBase;
 const supportReady=blend(supportAt(input.liveFrom),supportAt(stance),
  clamp(input.stanceBlend??1));
 const supportAim:Anchor3=laboratory?
  {x:16.9,y:5.7,z:.85}:{x:16.9,y:2.6,z:.85};
 let support=input.obstructed||stance==='retention'?
  // Support palm retracts independently to guard the chest, not over the
  // firing hand in a cramped pseudo-rifle short-stock hold.
  (laboratory?LAB_CLOSE_RETENTION.support:{x:5.3,y:-5.8,z:1.5}):
  blend(supportReady,supportAim,ads);
 if(input.labContacts&&stance!=='retention'&&!input.obstructed)
  support=add(firing,pitched(input.labContacts.supportOffset,input.labPitch??0));
 if(input.reloadProgress!==undefined&&input.reloadProgress!==null){
  const p=clamp(input.reloadProgress);
  // Travel to real carrier direction, then present an already-owned mag
  // to the pistol. Model/pouch ownership remains a separate S8.3 stage.
  const from=support;
  const pouch:Anchor3={x:1.5,y:-8.1,z:-7.8};
  const magwell:Anchor3=input.labContacts?
   {x:firing.x-.25,y:firing.y-2.15,z:firing.z-.7}:
   {x:7.4,y:-5.1,z:.7};
  if(p<.28)support=blend(from,pouch,smooth(p/.28));
  else if(p<.67)support=blend(pouch,magwell,smooth((p-.28)/.39));
  else support=blend(magwell,from,smooth((p-.67)/.33));
  if(input.authoredManipulation)support=add(support,secondaryFreeAccent(p));
  if(input.labContacts&&p>=.72)
   support=add(firing,pitched(input.labContacts.supportOffset,input.labPitch??0));
 }
 if(input.labContacts&&input.labSlideRack&&stance!=='retention'){
  // Rise to the real rear-slide point, pull rearward, release and regrip.
  const top=add(firing,pitched(input.labContacts.slideOffset,input.labPitch??0));
  top.x-=1.45*clamp(input.labSlideRack.pull);
  support=blend(support,top,clamp(input.labSlideRack.weight));
 }
 return {weight,firing,support};
}
