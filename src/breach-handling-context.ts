/** C4: player-order-aware VISUAL handling intent, not a new movement order.
 * This classifier is pure and stateless for deterministic replay. It must
 * never edit a plan, discover unseen contacts, or authorize a shot.
 */
import type {HandlingIntent} from './breach-weapon-pose.ts';
export type HandlingOrder={
 kind:string;moveMode?:string;stackDoorId?:string;
 entryDoorId?:string;doorId?:string;
};
/** A rear-stack posture requires a real shared authored doorway. */
export function sameStackDoor(door:string|undefined,peer?:HandlingOrder|null):boolean{
 return !!door&&(peer?.stackDoorId===door||peer?.doorId===door);
}
export type HandlingContext={
 order?:HandlingOrder|null;
 running:boolean;squeezing:boolean;traversing:boolean;
 reloading:boolean;treating:boolean;
 hasContact:boolean;hasAuthoredWatch:boolean;doorAhead?:boolean;
 speed:number;
};
export function handlingIntentForMovement(p:HandlingContext):HandlingIntent{
 // Real squeeze and traversal outrank a stale aim meter.
 if(p.squeezing)return 'squeeze';
 if(p.traversing)return 'traverse';
 if(p.running||p.order?.moveMode==='sprint')return 'run';
 // Support hands are already busy; the reload/treatment animations remain
 // the authority for their exact contact poses.
 if(p.treating)return 'treat';
 if(p.reloading)return 'reload';
 // Existing confirmed tactical contact keeps the combat-facing posture.
 // This is merely presentation; acquisition and ignition are separate.
 if(p.hasContact)return 'engage';
 if(p.order?.kind==='door'||p.order?.kind==='wait'&&!!p.order.doorId)return 'door';
 // Mere proximity to a doorway is not a physical task. Keep the ready
 // WATCH pose on ordinary travel or a manual watch on a generated stack.
 if(p.hasAuthoredWatch||p.order?.kind==='look')return 'look';
 if(p.order?.stackDoorId)return 'stack';
 if(p.doorAhead&&p.order?.kind!=='move'&&p.speed<=10)return 'door';
 // Authored squad templates use different muzzle presentation while
 // stacking versus advancing into distinct clearing sectors.
 if(p.order?.entryDoorId)return 'entry';
 if(p.order?.kind==='pie')return 'pie';
 return p.order?.kind==='move'||p.speed>10?'move':'hold';
}

/** Directional, near-body muzzle courtesy for passive visual stances.
 * Uses the caller's current bearing rather than a stale destination; actual firing still
 * calls assessFireLane from the authoritative shot-time muzzle.
 */
export type HandlingTeammate={
 p:{x:number;y:number};side:string;health:number
};
/** Accept the authoritative actor list directly on the render path.
 * No transient filter/map arrays per frame or actor. The point-only
 * form is retained for tiny pure geometric tests and Lab previews. */
/** One shared directional predicate for Lab and live single-pass teammates.
 * Receives already-filtered same-side living peer deltas, with the original
 * inclusive/strict boundaries and cross-product sign unchanged. */
export function teammateAheadProjectedOffset(
 dx:number,dy:number,fx:number,fy:number):boolean{
 const forward=dx*fx+dy*fy;
 const across=Math.abs(dx*fy-dy*fx);
 return forward>=4&&forward<48&&across<8.5;
}
export function teammateAheadForHandling(
 p:{x:number;y:number},heading:number,
 others:readonly ({x:number;y:number}|HandlingTeammate)[],
 self?:HandlingTeammate):boolean{
 const fx=Math.cos(heading),fy=Math.sin(heading);
 for(const other of others){
  if('p' in other&&(other===self||
     self!==undefined&&(other.side!==self.side||other.health<=0)))continue;
  const pt='p' in other?other.p:other;
  const dx=pt.x-p.x,dy=pt.y-p.y;
  // Courtesy is near-body, not a wide 25–30-degree angular exclusion.
  // Only centered close teammates trigger directional muzzle courtesy.
  // Real shots still use independently verified helmet/torso intersections.
  if(teammateAheadProjectedOffset(dx,dy,fx,fy))return true;
 }
 return false;
}
