/** HA15: one implementation for the existing clamped cubic carry and
 * handling easing. Retain exact endpoint, infinity and NaN semantics. */
export function smoothPosePhase(progress:number):number{
 const t=Math.max(0,Math.min(1,progress));return t*t*(3-2*t);
}
