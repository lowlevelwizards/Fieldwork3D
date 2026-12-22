/** Psychological response to *experienced* danger, not a hidden global event. */
export type Resolve='hold'|'withdraw'|'surrender';
import {npcPressurePolicy,type Temperament} from './breach-ai-pressure-policy.ts';
export type {Temperament} from './breach-ai-pressure-policy.ts';
import type {AiMotivation} from './breach-ai-group-profiles.ts';
import type {NpcIdentity} from './breach-ai-identity.ts';
/** Existing character traits affect only the rate of resolve recovery/loss.
 * No hidden roster inputs, random draws, weapon statistics or extra clocks. */
export function advanceNpcMorale(morale:number,suppression:number,dt:number,
 identity?:Pick<NpcIdentity,'composure'>):number{
 const composure=identity&&Number.isFinite(identity.composure)?Math.max(0,Math.min(1,identity.composure)):.5;
 const recovery=.006*(.8+.4*composure);
 const pressure=suppression>.65?.075*(1.25-.5*composure):0;
 const elapsed=Math.max(0,dt);
 return Math.max(0,Math.min(1,morale+elapsed*recovery-elapsed*pressure));
}
export type MoraleContext={nearbyAllies?:number;motivation?:AiMotivation;
 recentlySeenThreats?:number;retreatBlocked?:boolean;
 perceivedPressure?:number;surprised?:boolean;commanded?:boolean;
 directedCommand?:boolean;commandClarity?:number;collectiveCommandCount?:number;
 /** Fictional capture objective dialogue temperament. No effect on routine resolve. */
 capturePersona?:import('./worldgen/encounter-objective-character.ts').CapturePersona;
 identity?:Partial<Pick<NpcIdentity,'composure'|'loyalty'>>};
export function moraleResponse(morale:number,suppression:number,
 injury:number,personality:Temperament,
 context:MoraleContext={}):Resolve{
 const {courage}=npcPressurePolicy(personality);
 // These bounded dialogue choices do not alter persistent morale or
 // automatic resolve. Existing eligibility/cooldown still gates commands.
 const dialogueOffset=context.commanded?
   context.capturePersona==='receptive'?-.075:context.capturePersona==='reluctant'?.075:0:0;
 // Only actual nearby friends supplied by the runtime provide reassurance.
 // This changes resolve, never who the opponent can see or shoot.
 const support=Math.min(.30,Math.max(0,context.nearbyAllies??0)*.06);
 // Outnumbering is a conclusion from the defender's own recent *direct*
 // sightings, never from the actual hidden blue-team roster. Support counts
 // only nearby friendly bodies and preserves the prior four-arg behavior.
 const outnumbered=Math.max(0,Math.min(3,
   (context.recentlySeenThreats??0)-(context.nearbyAllies??0)-1));
 // Motivation changes willingness to remain in danger, not physical ability.
 // Support-group only benefits from actual nearby allies. No faction-wide
 // knowledge, and no resolve bonus can bypass custody/medical authority.
 const commitment=motivationResolveOffset(context.motivation,support>0);
 const effectiveMorale=Math.max(0,Math.min(1,
   morale+support-outnumbered*.045+commitment));
 const endangered=suppression+Math.min(2,injury)*.12+
   outnumbered*.035+(context.retreatBlocked?.08:0);
 // Transient encounter pressure does not deplete persistent morale.
 const pressure=Math.max(0,Math.min(1,context.perceivedPressure??0));
 if(pressure>0){
   const composure=context.identity?.composure??.5;
   const loyalty=context.identity?.loyalty??.5;
   // The largest groups get a modest additional cohesion term. High
   // pressure can still overcome it; no absolute surrender immunity.
   const cohesion=Math.min(.12,Math.max(0,(context.nearbyAllies??0)-2)*.04);
   const social=support*(.7+loyalty)+cohesion;
   const readiness=context.surprised?.16*(1.25-composure*.5):0;
   // Directed commands are a stronger game compliance cue than a generic order.
   const command=context.commanded?(context.directedCommand?.40:.19)*Math.max(0,Math.min(1,context.commandClarity??1)):0;
   const threshold=.62+effectiveMorale*.25+courage+social+dialogueOffset;
   // Additional distinct completed commands are an abstract game de-escalation cue.
   // Never contribute to visual awareness, targeting, or physical pressure.
   const collective=context.commanded?Math.min(.18,Math.max(0,(context.collectiveCommandCount??1)-1)*.10):0;
   if(pressure+readiness+command+collective>=threshold)return 'surrender';
 }
 // Preserve the established spoken-command response for already shaken
 // characters, but evaluate it here, not in a separate surrender authority.
 if(context.commanded){
   const raw=context.identity?.composure;
   const individual=typeof raw==='number'&&Number.isFinite(raw)?
     (Math.max(0,Math.min(1,raw))-.5)*.08:0;
   const resolve=Math.max(0,Math.min(1,morale+commitment+individual+dialogueOffset+
     support-outnumbered*.045));
   if(resolve<=.34||resolve<=.62&&suppression+Math.min(2,injury)*.11>=.22)
     return 'surrender';
 }
 if(endangered>.64&&effectiveMorale<.19+courage*-1)return 'surrender';
 if(endangered>.37&&effectiveMorale<.54-courage)return 'withdraw';
 return 'hold';
}
export function witnessShock(distance:number,unobstructed:boolean):number{
 if(!unobstructed||distance>160)return 0;
 return .08+.12*(1-distance/160);
}

/** Nearby allies from the same encounter group steady an active enemy.
 * Reuse the same group support in contextual and suppression-based decisions.
 * Iterate the roster directly; no per-enemy filtered array at 60 Hz.
 */
export type MoralePeer={
  side:'blue'|'red';health:number;encounterGroupId?:string;surrendered?:boolean;
  p:{x:number;y:number}
};
export function countNearbyEnemyAllies(
 actor:MoralePeer,roster:readonly MoralePeer[],
 perceptible?:(peer:MoralePeer)=>boolean
):number{
 let nearby=0;
 for(const other of roster){
   if(other===actor||other.side!=='red'||other.health<=0||other.surrendered||
      other.encounterGroupId!==actor.encounterGroupId)continue;
   if(Math.hypot(other.p.x-actor.p.x,other.p.y-actor.p.y)<130&&
     (!perceptible||perceptible(other)))nearby++;
 }
 return nearby;
}

/** Count only independently confirmed and RECENT visually observed subjects,
 * never all actual opponents or an unverified reported/guessed contact.
 * Reuse it when contact or meaningful pressure warrants assessment. */
export function countRecentlySeenThreats(
 contacts:Readonly<Record<string,{lastSeenAt:number|null}>>,
 now:number,horizon=2):number{
 let count=0;
 for(const belief of Object.values(contacts)){
  if(belief.lastSeenAt!==null&&belief.lastSeenAt>=0&&
     now>=belief.lastSeenAt&&now-belief.lastSeenAt<=horizon)count++;
 }
 return Math.min(5,count);
}

/** Shared human resolve policy, no new random roll or health modifier.
 * A spoken challenge does not grant the caller knowledge of the subject. */
export function motivationResolveOffset(motivation?:AiMotivation,supported=false):number{
 return motivation==='protect-assignment'?.065:
  motivation==='support-group'&&supported?.055:
  motivation==='survive'?-.065:
  motivation==='avoid-capture'?-.045:0;
}
export function challengeResolve(morale:number,suppression:number,injury:number,motivation?:AiMotivation,
 identity?:Pick<NpcIdentity,'composure'>,context:MoraleContext={},personality:Temperament='guard'):Resolve{
 return moraleResponse(morale,suppression,injury,personality,{...context,
   motivation:motivation??context.motivation,identity:context.identity??identity,
   commanded:true});
}
export function challengeCompliance(morale:number,suppression:number,injury:number,motivation?:AiMotivation,
 identity?:Pick<NpcIdentity,'composure'>,context:MoraleContext={},personality:Temperament='guard'):boolean{
 return challengeResolve(morale,suppression,injury,motivation,identity,context,personality)==='surrender';
}
/** Cheap group-scoped candidate index. It retains iteration order and
 * references to live actors rather than caching changing health or positions. */
export function fallenAlliesByGroup<T extends MoralePeer>(roster:readonly T[]):Map<string|undefined,T[]>{
 const groups=new Map<string|undefined,T[]>();
 for(const actor of roster){
  if(actor.side!=='red'||actor.health>0||actor.surrendered)continue;
  let members=groups.get(actor.encounterGroupId);
  if(!members)groups.set(actor.encounterGroupId,members=[]);
  members.push(actor);
 }
 return groups;
}

/** Index stable membership once for a decision phase. Read changing health,
 * surrender, heading and position directly from live actors at use time. */
export function enemyPeersByGroup<T extends MoralePeer>(roster:readonly T[]):Map<string|undefined,T[]>{
 const groups=new Map<string|undefined,T[]>();
 for(const actor of roster){
  if(actor.side!=='red')continue;
  let members=groups.get(actor.encounterGroupId);
  if(!members)groups.set(actor.encounterGroupId,members=[]);
  members.push(actor);
 }
 return groups;
}
