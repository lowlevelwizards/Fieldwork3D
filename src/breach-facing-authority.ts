/** Fixed-step facing ownership. Physical motor and contact remain authoritative.
 * Each friendly may spend at most one body-turn budget per simulation tick.
 * Later phases may claim an unused budget, never add a second turn or reverse
 * an already committed body orientation. Standalone lab calls remain valid. */
import type {TeamActor} from './breach-game.ts';
import {angleDifference} from './breach-plan.ts';
export type FacingOwner='physical'|'danger'|'attention'|'travel'|'combat';
type TurnFrame={active:boolean;start:number;owner:FacingOwner|null;spent:boolean;dt:number};
const frames=new WeakMap<TeamActor,TurnFrame>();
export function beginFacingTick(a:TeamActor,dt:number):void{
 if(a.side!=='blue')return;
 let f=frames.get(a);
 if(!f){f={active:true,start:a.heading,owner:null,spent:false,dt};frames.set(a,f);}
 else{f.active=true;f.start=a.heading;f.owner=null;f.spent=false;f.dt=dt;}
 a.turning=0;
}
export function endFacingTick(a:TeamActor):void{const f=frames.get(a);if(f)f.active=false;}
export function claimFacing(a:TeamActor,owner:FacingOwner,goal:number,dt:number):number{
 if(!Number.isFinite(goal)||!Number.isFinite(dt)||dt<=0)return 0;
 const f=frames.get(a);
 if(!f?.active)return dt;
 // A direct, oriented collision or traversal correction already owns this tick.
 if(f.spent||Math.abs(angleDifference(f.start,a.heading))>1e-6)return 0;
 if(owner==='combat'&&(a.squeeze||a.traversal||a.traversalPending||a.transportContact||a.treatmentActive||a.carryingId&&!a.transportArmed))return 0;
 // An already-aligned attention or travel request does not consume time,
 // but an aligned physical/danger commitment must not be redirected by fire.
 if(f.owner==='physical'||f.owner==='danger'||f.owner==='attention'&&owner==='travel')return 0;
 f.owner=owner;
 if(Math.abs(angleDifference(a.heading,goal))>1e-6)f.spent=true;
 return Math.min(dt,f.dt);
}
export function facingOwner(a:TeamActor):FacingOwner|null{
 const f=frames.get(a);return f?.active?f.owner:null;
}
