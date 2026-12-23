/** Seeded NPC identity, independent from weapon stats, faction art and
 * random draws consumed by the simulation. No extra decision clock. */
import {validOrganizationMembership,type OppositionOrganizationId} from './opposition-organizations.ts';
import type {EncounterRole,EncounterGroup,EncounterPremise} from './worldgen/encounter-types.ts';
import {soundResponse,type SoundResponse} from './breach-sound-evidence.ts';
import {AI_COMPETENCE,AI_GROUP_PROFILES,type AiCompetence,type AiGroupKind,type AiMotivation} from './breach-ai-group-profiles.ts';
export type {AiCompetence,AiGroupKind,AiMotivation} from './breach-ai-group-profiles.ts';
export type NpcIdentity={competence:AiCompetence;motivation:AiMotivation;groupKind:AiGroupKind;
 composure:number;discipline:number;curiosity:number;patience:number;loyalty:number;organizationId?:OppositionOrganizationId};
const sample=(seed:number,id:string,channel:string)=>{
 let h=(2166136261^seed)>>>0;
 for(const ch of id+'/'+channel)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 // Mix the final bits so adjacent actor names do not form obvious bands.
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;
 h=Math.imul(h,0x846ca68b);h^=h>>>16;
 return (h>>>0)/4294967296;
};
export function npcGroupKind(purpose?:EncounterGroup['purpose'],premise?:EncounterPremise,
 explicit?:AiGroupKind):AiGroupKind{
 if(explicit)return explicit;
 if(purpose==='target')return 'fugitives';
 if(purpose==='response')return 'specialists';
 if(purpose==='security')return 'security';
 if(purpose==='organised')return premise==='defensive'?'armed-irregulars':'organised-criminals';
 return 'opportunists';
}
export function npcIdentity(seed:number,id:string,purpose?:EncounterGroup['purpose'],role?:EncounterRole,
 premise?:EncounterPremise,explicit?:AiGroupKind,competenceOverride?:AiCompetence,organizationId?:OppositionOrganizationId):NpcIdentity{
 const groupKind=npcGroupKind(purpose,premise,explicit);
 const roll=sample(seed,id,'competence');
 const profile=AI_GROUP_PROFILES[groupKind];
 const [a,b,c]=profile.competenceCutoffs;
 const rank=competenceOverride?Math.max(0,AI_COMPETENCE.indexOf(competenceOverride)):
  roll<a?0:roll<b?1:roll<c?2:3;
 const trait=(key:string,base:number)=>Math.min(1,Math.max(0,base+(sample(seed,id,key)-.5)*.64));
 return {competence:AI_COMPETENCE[rank],groupKind,...(validOrganizationMembership(organizationId,groupKind)?{organizationId}:{}),motivation:role==='target'?'avoid-capture':profile.motivation,
   composure:trait('composure',.33+rank*.13),discipline:trait('discipline',.28+rank*.19),
   curiosity:trait('curiosity',.5),patience:trait('patience',.48+rank*.06),
   loyalty:trait('loyalty',profile.loyalty)};
}
/** Benign environmental audio is distinct from a warning or urgent event.
 * Keep this vocabulary shared by quiet character choices and intake. */
export const isRoutineNpcSound=(kind:string):boolean=>
 kind==='footstep'||kind==='door'||kind==='furniture'||kind==='window';

/** Personality only changes response to ambiguous routine sounds, never
 * recognition, geometry or urgent violent-event response. */
export function npcSoundResponse(kind:string,intensity:number,identity?:NpcIdentity):SoundResponse{
 const baseline=soundResponse(kind,intensity);
 if(identity&&baseline==='investigate'&&intensity<.60&&
    isRoutineNpcSound(kind)&&identity.curiosity<.32)return 'orient';
 return baseline;
}

const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):.5;
/** This is a quiet visual-orientation dwell, not contact acquisition or
 * weapon response. Existing calm/curious/patient traits are enough. */
export function quietNpcOrientationSeconds(identity?:NpcIdentity):number{
 if(!identity)return 1.15;
 const patience=unit(identity.patience),curiosity=unit(identity.curiosity);
 return Math.max(.75,Math.min(1.65,1.15*(.75+.40*patience+.20*curiosity)));
}
export function quietNpcInspectionOutcome(f:{
 identity?:NpcIdentity;ordinaryOccupant:boolean;benignInspection:boolean;
 completed:boolean;pressure:number;objectiveAttention:boolean;
 unsettledReport:boolean;seriousSuspicion:boolean;retainedObservedContact?:boolean;
}):'resume-routine'|'stay-attentive'{
 if(!f.identity||!f.ordinaryOccupant||!f.benignInspection||!f.completed||
    !Number.isFinite(f.pressure)||f.pressure>.48||f.objectiveAttention||
    f.unsettledReport||f.seriousSuspicion||f.retainedObservedContact)return 'stay-attentive';
 const {composure,curiosity,patience}=f.identity;
 // A composed character may conclude an innocent disturbance; someone
 // still curious or uneasy takes the existing settled-attention outcome.
 const closure=.65*unit(composure)+.20*(1-unit(curiosity))+.15*(1-unit(patience));
 return closure>=.53?'resume-routine':'stay-attentive';
}
