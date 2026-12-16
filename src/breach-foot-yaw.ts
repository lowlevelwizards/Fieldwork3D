/** Anatomical, world-space boot yaw constraints. Pure fixed-step planning. */
export const BOOT_MAX_STEP_YAW=.52;
/** Stationary corrective replant only; must pass full candidate boot clearance. */
export const BOOT_CORRECTIVE_MAX_STEP_YAW=.72;
export const BOOT_REPLANT_ERROR=.36;
export const angleDifference=(from:number,to:number)=>
 Math.atan2(Math.sin(to-from),Math.cos(to-from));
/** Tactical XY heading and Three.js legacy yaw have opposite signs. */
export const headingToRigYaw=(heading:number)=>-heading;
export const rigYawToHeading=(yaw:number)=>-yaw;
/** Only disambiguate the antipodal tie. Do not take a longer turn merely
 * because the earlier motor episode preferred that side. */
export function plannedBootYaw(current:number,wanted:number,
 limit=BOOT_MAX_STEP_YAW,preferredSide?:-1|1){
 const shortest=angleDifference(current,wanted);
 const delta=preferredSide&&Math.abs(Math.PI-Math.abs(shortest))<1e-6?preferredSide*Math.abs(shortest):shortest;
 return current+Math.max(-limit,Math.min(limit,delta));
}
