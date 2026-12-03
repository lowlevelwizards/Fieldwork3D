/** EB2: single auditable pressure policy. Separate high-level intent,
 * contact action and injury/resolve thresholds are retained in this first
 * extraction to preserve exact existing outcomes. Later EB behavior work
 * must prove any threshold unification with real-session witnesses. */
export type Temperament='guard'|'aggressor'|'cautious';
const thresholds={
 guard:{intentDefend:.35,intentWithdraw:.67,intentMorale:.62,contactHold:.55,contactWithdraw:.72,contactMorale:.62,courage:0},
 cautious:{intentDefend:.27,intentWithdraw:.56,intentMorale:.70,contactHold:.41,contactWithdraw:.59,contactMorale:.70,courage:-.09},
 aggressor:{intentDefend:.48,intentWithdraw:.79,intentMorale:.43,contactHold:.67,contactWithdraw:.84,contactMorale:.42,courage:.12}
} as const;
export const npcPressurePolicy=(temperament:Temperament='guard')=>thresholds[temperament];


/** IR8/10: read-only area-response profile. The existing seeded identity
 * supplies the traits; later player-authored doctrine can supply a profile
 * without granting any autonomous player action. No geometry or aim bonuses. */
import type {NpcIdentity} from './breach-ai-identity.ts';
import type {GroupRole} from './breach-ai-coordination.ts';
export type AreaResponseProfile=Readonly<{
 persistence:number;delay:number;doorAreaDuration:number;braceDuration:number;
 willingToBrace:boolean;prefersArea:boolean;available:boolean;
}>;
const unit=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):.5;
export function npcAreaResponseProfile(temperament:Temperament,
 identity?:NpcIdentity,activeRole?:GroupRole|null):AreaResponseProfile{
 const discipline=unit(identity?.discipline??.55),composure=unit(identity?.composure??.6);
 const competence=identity?.competence==='specialist'?1:
   identity?.competence==='trained'?.75:identity?.competence==='experienced'?.5:.25;
 const base=temperament==='aggressor'?2.5:temperament==='guard'?1.8:composure>.7?1.2:0;
 return {persistence:base*(1-.22*discipline),
   delay:.10+(1-composure)*.18+(1-competence)*.12,
   doorAreaDuration:1.35+(1-discipline)*.75,
   braceDuration:1.65+composure*1.25,
   willingToBrace:temperament==='guard'&&composure>.4,
   prefersArea:temperament==='aggressor'&&discipline<.73,
   available:!activeRole||activeRole==='watch'};
}
