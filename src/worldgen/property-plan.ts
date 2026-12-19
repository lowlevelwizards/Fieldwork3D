/** Saved, versioned plan choices for independently generated campaign offers.
 * Absent means historical generation, including older accepted assignments. */
import type {BuildingArchetype} from '../breach-site.ts';

const plans={
 house:['domestic-hall','living-hub','angled-wing','side-outbuilding'],
 motel:['guest-gallery','two-wing-court'],
} as const;
export type PropertyPlanV1=typeof plans[keyof typeof plans][number];

export function propertyPlans(archetype:BuildingArchetype):readonly PropertyPlanV1[]{
 return archetype==='house'||archetype==='motel'?plans[archetype]:[];
}

export function rotationPlan(archetype:BuildingArchetype,roll:number,recent:readonly PropertyPlanV1[]):PropertyPlanV1|undefined{
 const choices=propertyPlans(archetype);
 if(!choices.length)return;
 // Prefer the least recently offered plan for this property type. Pick a
 // seeded first choice (or tie) without probing or rerolling world geometry.
 const start=roll%choices.length;
 const ordered=[...choices.slice(start),...choices.slice(0,start)];
 return ordered.reduce((best,plan)=>recent.lastIndexOf(plan)<recent.lastIndexOf(best)?plan:best);
}
