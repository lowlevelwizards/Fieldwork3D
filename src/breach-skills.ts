import type {NpcIdentity} from './breach-ai-identity.ts';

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

/** Configured NPCs use the same proficiency fields as the player roster.
 * Competence is separate from equipment, organization labels and perception.
 * Preserve baseline defaults for authored encounters without a group profile.
 */
const OPPOSITION_PROFICIENCY={
 untrained:[.31,.22,.27,.32,.32,.33],
 experienced:[.46,.38,.43,.45,.46,.45],
 trained:[.57,.56,.57,.57,.58,.56],
 specialist:[.72,.74,.73,.72,.72,.71]
} as const satisfies Record<NpcIdentity['competence'],readonly number[]>;
export function oppositionShootingSkills(identity?:NpcIdentity):ShootingSkills{
 if(!identity)return {...DEFAULT_SKILLS};
 const [pointShooting,longRange,precision,recoilControl,composure,handling]=OPPOSITION_PROFICIENCY[identity.competence];
 return {pointShooting,longRange,precision,recoilControl,
  composure:normalizedShootingSkill(composure+(identity.composure-.5)*.12),
  handling:normalizedShootingSkill(handling+(identity.discipline-.5)*.10)};
}
