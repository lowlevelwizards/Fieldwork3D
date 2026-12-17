/** Campaign proficiency feeds the shared simulation. Missing legacy or
 * unassigned scores use the neutral tactical baseline. */
export type ShootingSkills={
  pointShooting:number;longRange:number;precision:number;
  recoilControl:number;composure:number;handling:number;
};
export const DEFAULT_SKILLS:ShootingSkills=Object.freeze({
  pointShooting:.5,longRange:.5,precision:.5,
  recoilControl:.5,composure:.5,handling:.5
});
export const normalizedShootingSkill=(skill:number|undefined)=>
  typeof skill==='number'&&Number.isFinite(skill)?Math.min(1,Math.max(0,skill)):.5;
export const skillMultiplier=(skill:number|undefined,strength=.3)=>
  1+(normalizedShootingSkill(skill)-.5)*strength;

/** Equipment manipulation only, never physical storage/access time. */
export const reloadSkillFactor=(handling:number)=>
 2-skillMultiplier(handling,.16);

/** Shared acquisition factor used by the simulation and equipment projection. */
export const acquisitionSkillFactor=(handling:number)=>
 2-skillMultiplier(handling,.58);
