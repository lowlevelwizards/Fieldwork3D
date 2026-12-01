/** HA20: continuous contact-phase expression for passive armed locomotion.
 * Broad weight transfer, no extra oscillator, no history or contact writes.
 * The weapon and arms remain in the chest frame; foot IK owns the feet. */
import type {FootTarget} from './breach-footsteps.ts';
import type {BodyMotion} from './breach-body-motion.ts';
const unit=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const smooth=(x:number)=>{const t=unit(x);return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export type CarryCadence={transfer:number;rise:number;gain:number};
export function sampleCarryCadence(feet:readonly [FootTarget,FootTarget],speed:number,turning:number):CarryCadence{
 // A single broad pulse spanning the entire step, with zero slope at
 // each phase boundary. The moving leg unloads toward the bearing leg.
 // Unlike normalized support weights, the sum never divides by zero
 // or alternates abruptly during overlapping run steps.
 const pulse=(f:FootTarget)=>{
  const t=unit(f.progress??0),s=smooth(t);
  switch(f.phase){
   case 'unloading':return {side:.18*s,rise:.22*s};
   case 'swinging':return {side:mix(.18,.70,s)+.50*Math.sin(Math.PI*t)**2,rise:mix(.22,-.12,s)+.65*Math.sin(Math.PI*t)**2};
   case 'landing':return {side:mix(.70,.36,s),rise:mix(-.12,-.48,s)};
   case 'recovering':return {side:.36*(1-s),rise:-.48*(1-s)};
   default:return {side:0,rise:0};
  }
 };
 const l=pulse(feet[0]),r=pulse(feet[1]);
 const gain=smooth(speed/22),pivot=(1-gain)*smooth(Math.abs(turning)/1.4)*.32;
 return {transfer:Math.max(-1,Math.min(1,l.side-r.side))*(gain+pivot),
  rise:Math.max(-1,Math.min(1,l.rise+r.rise))*gain,gain};
}
/** HA21: the hip travels only a small fraction of its 9.6-unit width.
 * Broad contact pulse, independent of the weapon's ready/low/high mode.
 * No support-centroid division, binary bearing-side choice or extra sway. */
/** Keep a launched step's lateral expression through landing/recovery,
 * even when instantaneous motor velocity falls to zero. A planted pair
 * already evaluates to zero. No extra state or replay clock required. */
export function samplePelvisCadence(feet:readonly [FootTarget,FootTarget]):CarryCadence{
 return sampleCarryCadence(feet,22,0);
}
export function naturalPelvisSide(c:CarryCadence,gait:'walk'|'run'|'pie'|'squeeze'|undefined,posture:'stand'|'crouch',injury:number):number{
 const amplitude=gait==='run'?.30:gait==='pie'||gait==='squeeze'?.14:.25;
 return Math.max(-1,Math.min(1,c.transfer))*amplitude*(posture==='crouch'?.6:1)*(injury>=2?.65:1);
}
/** Exponential approach is applied only to the scalar hip request before
 * reach and leg IK. Deterministic replay samples the contact curve directly. */
export function approachPelvisSide(previous:number,target:number,dt:number):number{
 return mix(previous,target,1-Math.exp(-Math.max(0,dt)/.075));
}
export function naturalCarryTorso(m:BodyMotion,speed:number,direction:number,crouch:boolean,weight:number,c:CarryCadence,run:boolean){
 const t=unit(weight),s=unit(speed/72),scale=crouch?.55:1;
 const f=-Math.cos(direction)*s*.075*scale;
 const side=Math.sin(direction)*s*.045*scale;
 // Restore visible counter-rotation and rise, but distribute them across
 // the whole step rather than independently peaking in each short phase.
 const amplitude=run?1.25:1;
 const roll=c.transfer*.060*scale*amplitude;
 const yaw=-c.transfer*.095*scale*amplitude;
 const forward=f-c.rise*.032*scale*amplitude;
 return {forward:mix(m.torsoForward,forward,t),
  side:mix(m.torsoSide,side+roll,t),
  yaw:mix(m.torsoYaw,yaw,t),
  pelvisY:m.pelvisY*mix(.5,.28,t),
  pelvisSide:m.pelvisSide*mix(.75,.62,t),
  chestLift:mix(m.chestLift*1.4,c.rise*.85*amplitude*scale,t)};
}
/** Passive gun direction follows the thorax during wide pivots, not a
 * distant requested heading that would sweep the barrel through the
 * torso. Sine is continuous across the +/-pi branch; actual aim is exempt. */
export function passiveCarryTurn(residual:number):number{
 return .30*Math.tanh(Math.sin(residual)/.65);
}
/** Keep the normal small-angle anticipation but avoid the 180-degree
 * branch-cut snap when the requested heading is opposite planted boots. */
export function passiveChestTurn(residual:number,limit=.58):number{
 return limit*Math.tanh(Math.sin(residual)/limit);
}
