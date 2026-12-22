/** F6.1 — read-only, fixed-step-observed physical equipment gesture.
 *
 * Uses an already-authorized authored order and the SAME actionTimer used
 * by GO. Flash/wedge gestures reference deployed stock; universal restraint
 * needs no cuff item. No animation timer or alternate inventory is introduced.
 */
import type {TeamActor} from './breach-game.ts';
import {throwableItem} from './breach-utility-kind.ts';
import {quoteDeployedFieldUse,type LiveFieldItem}
 from './equipment-deployed-field-use.ts';
import {FIELD_ITEMS,type FieldCarryLocation} from './equipment-field-inventory.ts';
import {WEDGE_PLACEMENT_SECONDS,CHARGE_UI_SECONDS} from './breach-entry-tools.ts';
import {deployedCarryLocation} from './equipment-unified-deployed.ts';
import {carriedItemPlacement} from './equipment-carry-placement.ts';
import {MARK_SECONDS,INSPECTION_SECONDS} from './breach-information.ts';
import {RESTRAINT_CONTACT_SECONDS} from './equipment-interaction-timings.ts';

export type EquipmentInteractionPose={
 readonly item:LiveFieldItem|'inspection-camera';
 readonly location:FieldCarryLocation;
 readonly contentId?:string;
 /** Actual elapsed fixed-step order time; recorded in the film, not animated. */
 readonly elapsed:number;
 readonly duration:number;
 readonly progress:number;
};
type Observation=Pick<TeamActor,'plan'|'actionTimer'|'equipment'|
 'spareMagazines'|'flashCharges'|'wedgeRemaining'|'restraintRemaining'|'unifiedCarry'>;
/** No effects for hypothetical, failed, or zero-time planned actions.
 * Flash and wedge animations use physical equipment quotes. Both civilian
 * and suspect restraint now share a stock-free fixed-tick contact gesture.
 */
export function readEquipmentInteraction(
 actor:Observation):EquipmentInteractionPose|null{
 const order=actor.plan[0];
 if(!(actor.actionTimer>0)||!Number.isFinite(actor.actionTimer))return null;
 const universalRestraint=order?.kind==='interact'&&
   (order.interaction==='restrain-civilian'&&
     order.objectId?.startsWith('civ:')||
    order.interaction==='restrain-suspect'&&
     order.objectId?.startsWith('suspect:'));
 if(universalRestraint){
  // The animation is still a real fixed-tick hand-contact gesture.
  // No equipped cuff, fake stock or additional timer is required.
  const duration=RESTRAINT_CONTACT_SECONDS;
  return {item:'zip-tie',location:'belt',elapsed:actor.actionTimer,
    duration,progress:Math.max(0,Math.min(1,actor.actionTimer/duration))};
 }
 if(order?.kind==='tool'&&order.toolMethod==='inspect'&&actor.equipment?.slots.utility==='utility-camera'){
  const placement=actor.unifiedCarry?deployedCarryLocation(actor,'kit:utility'):carriedItemPlacement(actor.equipment,actor.spareMagazines,'utility');
  if(!placement||placement.location==='overflow'||!Number.isFinite(placement.accessSeconds))return null;
  const duration=INSPECTION_SECONDS+placement.accessSeconds;
  return {item:'inspection-camera',location:placement.location,contentId:actor.unifiedCarry?'kit:utility':undefined,
    elapsed:actor.actionTimer,duration,progress:Math.max(0,Math.min(1,actor.actionTimer/duration))};
 }
 const item=order?.kind==='flash'&&order.aimPoint?throwableItem(order.utilityItem):
  order?.kind==='tool'&&order.toolMethod==='wedge'&&order.doorId?
   'wedge':order?.kind==='tool'&&order.toolMethod==='prepare-charge'&&order.doorId?'door-charge':order?.kind==='tool'&&order.toolMethod==='mark-location'?'chem-light':null;
 if(!item)return null;
 const quote=quoteDeployedFieldUse(actor,item);
 if(!quote.available||!quote.location||
  !FIELD_ITEMS[item].locations.includes(quote.location)||
  !Number.isFinite(quote.accessSeconds))
  return null;
 const duration=(item==='wedge'?WEDGE_PLACEMENT_SECONDS:item==='door-charge'?CHARGE_UI_SECONDS:item==='chem-light'?MARK_SECONDS:.3)+quote.accessSeconds;
 return {item,location:quote.location,contentId:quote.contentId,elapsed:actor.actionTimer,
  duration,progress:Math.max(0,Math.min(1,actor.actionTimer/duration))};
}
export type EquipmentGesture={
 /** Ease into the real source socket, then lift to a compact throw prep. */
 readonly reach:number;
 readonly lift:number;
 /** One physical hand-held prop, withheld before contact and on GO success. */
 readonly inHand:boolean;
};
/** Pure and seek-invariant: no previous-frame state or counter writes. */
export function sampleEquipmentGesture(p:EquipmentInteractionPose):EquipmentGesture{
 const t=Math.max(0,Math.min(1,p.progress));
 const ease=(a:number,b:number)=>{
  const n=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return n*n*(3-2*n);
 };
 return {reach:ease(0,.42),lift:ease(.42,.78),
  inHand:t>=.42&&t<1};
}

/** Abstract two-hand contact gesture, sampled solely from the existing
 * restraint action progress. No world action or second clock. */
export function restraintGestureWeight(progress:number):number{
 const t=Math.max(0,Math.min(1,progress));
 const p=Math.min(1,t/.30);
 return p*p*(3-2*p);
}
/** Chest-local visual targets for the submitted NPC, shared by kneel and walk. */
export function restrainedNpcArmTarget(side:-1|1){
 return {wrist:{x:-5.5,y:-8,z:side*2.5},pole:{x:1,y:-8,z:side*5}};
}

/** Cosmetic two-character animation sampled from the committed interaction.
 * No timing, inventory, custody, movement or AI changes. */
export function suspectRestraintFrame(progress:number,side:-1|1){
 const t=Math.max(0,Math.min(1,progress));
 const phase=(a:number,b:number)=>{
  const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return x*x*(3-2*x);
 };
 const fold=side===-1?phase(.16,.56):phase(.40,.82);
 const contact=side===-1?phase(0,.23):phase(.34,.69);
 const release=phase(.86,1);
 return {fold,arc:Math.sin(Math.PI*fold),contact:contact*(1-release)};
}
export function indexSuspectRestraintProgress(actors:readonly Pick<TeamActor,
 'id'|'side'|'health'|'surrendered'|'restrained'|'plan'|'actionTimer'>[],
 result=new Map<string,number>()):Map<string,number>{
 result.clear();
 for(const actor of actors){
  const order=actor.plan[0];
  if(actor.health<=0||actor.side!=='blue'||!Number.isFinite(actor.actionTimer)||
    actor.actionTimer<=0||order?.kind!=='interact'||order.interaction!=='restrain-suspect'||
    !order.objectId?.startsWith('suspect:'))continue;
  const id=order.objectId.slice('suspect:'.length);
  const t=Math.min(1,actor.actionTimer/RESTRAINT_CONTACT_SECONDS);
  result.set(id,Math.max(t,result.get(id)??0));
 }
 return result;
}
