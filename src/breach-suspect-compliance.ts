import {enemyActionWitnessed} from './breach-visual-acquisition.ts';
import {recordSpokenVisual} from './breach-speech-visual.ts';
/** D9.1: one authoritative surrender transition for morale and spoken commands.
 * Only previously observed physical threats can receive a voiced challenge.
 * A refusal is not a reroll on each simulation tick.
 */
import type {Session,TeamActor} from './breach-game.ts';
import type {BattleEvent} from './breach-combat.ts';
import {releaseSuspectHeldFirearm} from './breach-suspect-weapons.ts';
import {challengeResolve,countNearbyEnemyAllies,countRecentlySeenThreats,type MoraleContext} from './breach-ai-morale.ts';
import {confirmedSight} from './breach-visual-perception.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import {angleDifference,targetAngle} from './breach-plan.ts';
import {clearNpcTasks,interruptUnavailableNpc} from './breach-ai-task-state.ts';
import {segmentsCross,type Pt} from './breach-core.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';

export const SUSPECT_CHALLENGE_RANGE=240;
/** Voice needs no walking corridor. Solid partitions and closed doors
 * remain vetoes; furniture is not a voice obstruction. */
export function spokenChallengeClear(s:Session,from:Pt,to:Pt):boolean{
 if(Math.hypot(from.x-to.x,from.y-to.y)>SUSPECT_CHALLENGE_RANGE)return false;
 const ray={a:from,b:to};
 return !sessionWorldGeometry(s).walls.some(w=>segmentsCross(ray,w))&&
  !s.doors.some(d=>!(d.open&&(d.openFraction??1)>.5)&&segmentsCross(ray,d));
}
export function spokenChallengeClarity(distance:number):number{
 return Math.max(.35,Math.min(1,1-Math.max(0,distance-50)/(SUSPECT_CHALLENGE_RANGE-50)*.65));
}
/** Spoken FOLLOW ME / STOP commands need not approach hand-contact range. */
export const SUSPECT_ESCORT_VOICE_RANGE=150;
export const SUSPECT_CHALLENGE_SECONDS=.48;
export const SUSPECT_CHALLENGE_COOLDOWN=6;
const MAX_CHALLENGE_CONTRIBUTORS=8;
type ChallengeHistory=Pick<TeamActor,'lastChallengeAt'|'challengeEpisode'>;
/** Use only completed commands. Queued or interrupted orders do not count.
 * Keep one bounded episode using the existing challenge cooldown, not a second timer. */
function challengeContributors(target:ChallengeHistory,now:number):readonly string[]{
 const episode=target.challengeEpisode;
 return episode&&Number.isFinite(episode.startedAt)&&now>=episode.startedAt&&
  now-episode.startedAt<SUSPECT_CHALLENGE_COOLDOWN&&target.lastChallengeAt!==undefined&&
  now>=target.lastChallengeAt&&now-target.lastChallengeAt<SUSPECT_CHALLENGE_COOLDOWN?
  episode.contributors:[];
}
export function recordCompletedChallenge(target:ChallengeHistory,now:number,speakerId:string):void{
 const prior=challengeContributors(target,now);
 if(prior.includes(speakerId)||prior.length>=MAX_CHALLENGE_CONTRIBUTORS)return;
 target.challengeEpisode={startedAt:prior.length?target.challengeEpisode!.startedAt:now,
  contributors:[...prior,speakerId]};
 target.lastChallengeAt=now;
}

/** Read-only encounter context; only confirmed perception or the actual
 * validated speaker contributes. Never writes awareness or aim. */
export function suspectMoraleContext(s:Session,target:TeamActor,
 clear:(from:TeamActor['p'],to:TeamActor['p'])=>boolean,
 peers:readonly TeamActor[]=s.operators, speaker?:TeamActor):MoraleContext{
 let visible=0,ready=0,closeEncounter=false,directedCommand=false;
 for(const other of s.operators){
   if(other.side!=='blue'||!activeCombatant(other))continue;
   const perceived=confirmedSight(target.awareness.visualProgress[other.id]??0);
   if(!perceived&&other!==speaker)continue;
   if(!clear(target.p,other.p))continue;
   visible++;
   closeEncounter ||= Math.hypot(other.p.x-target.p.x,other.p.y-target.p.y)<50;
   const aligned=Math.abs(angleDifference(other.weaponYaw,targetAngle(other.p,target.p)))<.65;
   const available=!(other.reload>0||other.traversal||other.treatmentActive||other.pace==='run'||other.carryingId);
   const commanding=other===speaker&&available&&aligned;
   if(aligned&&available&&(other.aim>.20||other.aimInstruction||commanding))ready++;
   if(commanding)directedCommand=true;
 }
 const nearbyAllies=countNearbyEnemyAllies(target,peers,peer=>clear(target.p,peer.p));
 const recentlySeenThreats=Math.max(visible,countRecentlySeenThreats(target.awareness.contacts,s.seconds));
 const surprised=visible>0&&(target.encounterReactionUntil===Infinity||
   (target.encounterReactionUntil??0)>s.seconds)&&
   (target.encounterReadiness==='unaware'||target.encounterReadiness==='relaxed'||target.encounterReadiness==='attentive');
 const disadvantage=Math.max(0,visible-nearbyAllies-1);
 const perceivedPressure=visible?Math.min(1,.25+Math.min(3,ready)*.18+
   Math.min(3,disadvantage)*.13+(closeEncounter?.25:0)+
   (target.lastBashRole==='receive'&&s.seconds-target.lastBashAt<1?.18:0)):0;
 return {nearbyAllies,recentlySeenThreats,perceivedPressure,surprised,directedCommand,
   commandClarity:speaker?spokenChallengeClarity(Math.hypot(speaker.p.x-target.p.x,speaker.p.y-target.p.y)):undefined,
   identity:target.npcIdentity,motivation:target.npcIdentity?.motivation,
   capturePersona:s.missionType==='capture'&&s.captureTarget===target.id?s.site?.encounter?.capturePersona:undefined,
   retreatBlocked:target.alert==='retreat'&&target.blockedTime>=2.5};
}
export function challengeSuspectDecision(target:Pick<TeamActor,
 'health'|'surrendered'|'morale'|'suppression'|'injuryStage'|
 'lastChallengeAt'>&Partial<Pick<TeamActor,'npcIdentity'|'encounterGroupId'|'personality'|'encounterReactionUntil'|'challengeEpisode'>>,now:number,context:MoraleContext={},speakerId?:string):'ineligible'|'cooldown'|'surrender'|'withdraw'|'hesitate'|'refuse'{
 if(target.health<=0||target.surrendered)return 'ineligible';
 const prior=speakerId?challengeContributors(target,now):[];
 if(target.lastChallengeAt!==undefined&&
    now-target.lastChallengeAt<SUSPECT_CHALLENGE_COOLDOWN&&
    (!speakerId||!prior.length||prior.includes(speakerId)||prior.length>=MAX_CHALLENGE_CONTRIBUTORS))return 'cooldown';
 // A verbal challenge is not guaranteed compliance, but a shaken or
 // already uncertain suspect should be willing to surrender without first
 // being shot or heavily suppressed. Decisions remain deterministic and
 // use only the existing morale/pressure state, never a per-tick reroll.
 const resolve=challengeResolve(target.morale,target.suppression,target.injuryStage,
   target.encounterGroupId?target.npcIdentity?.motivation:undefined,
   target.encounterGroupId?target.npcIdentity:undefined,
   {...context,collectiveCommandCount:Math.min(MAX_CHALLENGE_CONTRIBUTORS,prior.length+1)},target.personality??'guard');
 if(resolve!=='hold')return resolve;
 // Report an existing finite encounter reaction, never create or restart a
 // second timer that could hold an active hostile indefinitely.
 if(context.surprised&&Number.isFinite(target.encounterReactionUntil)&&
    (target.encounterReactionUntil??0)>now)return 'hesitate';
 return 'refuse';
}
export function commitSuspectSurrender(
 s:Session,target:TeamActor,
 notify:(s:Session,message:string)=>void,
 battleEvent:(s:Session,kind:BattleEvent['kind'],actor:TeamActor|null,
  p:{x:number;y:number},text:string,meta?:BattleEvent['meta'])=>void,
 source:'morale'|'challenge'='morale',challengerId?:string):boolean{
 if(target.health<=0||target.surrendered)return false;
 // Never fabricate a wound, down event, or casualty to represent compliance.
 const released=releaseSuspectHeldFirearm(s,target);
 target.surrendered=true;target.lastSurrenderAt=s.seconds;target.challengeEpisode=undefined;
 target.releasedWeaponId=released.id;
 target.velocity=0;target.nav=[];target.plan=[];
 target.reload=0;target.reloadMode=null;target.secondaryReload=null;
 target.aim=0;target.targetId=null;target.combatChoice=null;
 interruptUnavailableNpc(s,target,'surrendered');target.intent=null;clearNpcTasks(target);
 target.suspectEscapeMode=null;target.suspectEscapeGoal=null;
 target.suspectEscapeWeaponId=null;target.suspectEscapeStartedAt=-100;
 target.suspectEscapeCooldownUntil=s.seconds+3;
 target.suspectRearmedSecondary=false;
 target.fireRetreatTarget=null;target.fireRetreatUntil=0;
 const message=target.name+' SURRENDERED'+
   (source==='challenge'?' AFTER CHALLENGE':'');
 if(enemyActionWitnessed(s,target))notify(s,message);
 recordSpokenVisual(s,target);
 battleEvent(s,'surrender',target,target.p,message,
  {action:source==='challenge'?'suspect-compliance':'suspect-surrender',
   targetId:target.id,...(challengerId?{contributorId:challengerId}:{})});
 return true;
}
