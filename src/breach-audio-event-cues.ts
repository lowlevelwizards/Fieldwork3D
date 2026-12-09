/** Pure semantic cue selection for already-emitted tactical events.
 * These sound intents never change visibility, AI hearing or mission results.
 * Multiple independent matches intentionally preserve the old layered kicks.
 */
export type LiveAudioCue={
  id:string;
  scale:number;
  fallback?:readonly [hz:number,seconds:number,noise?:boolean];
};
export function liveAudioCuesForEvent(event:string):LiveAudioCue[]{
  const cues:LiveAudioCue[]=[];
  const warning=hostileWarningCue(event);
  if(warning)cues.push({id:warning,scale:.65});
  if(event.includes('OPENED')||event.includes('CLOSING'))
    cues.push({id:event.includes('CLOSING')?'doors.close':'doors.open',
      scale:1,fallback:[160,.16]});
  if(event.includes('KICK RESISTED')){
    cues.push({id:'doors.kick',scale:1,fallback:[90,.25,true]});
    cues.push({id:'doors.kick_resisted',scale:.30});
  }
  if(event.includes('FORCED OPEN')){
    cues.push({id:'doors.kick',scale:1,fallback:[90,.25,true]});
    cues.push({id:'doors.forced_open',scale:.33});
  }
  if(event.includes('KICKED'))
    cues.push({id:'doors.kick',scale:1,fallback:[90,.25,true]});
  if(event.includes('FLASH DETONATED'))
    cues.push({id:'combat.flash',scale:1,fallback:[1350,.65,true]});
  if(event.endsWith('LOCATION MARKED'))cues.push({id:'equipment.location_marked',scale:.45,fallback:[380,.08]});
  if(event.includes(' INSPECTION · '))cues.push({id:'equipment.inspection_recorded',scale:.45,fallback:[520,.1]});
  if(event.endsWith('UTILITY PREPARED'))cues.push({id:'equipment.utility_ready',scale:.5,fallback:[380,.08]});
  if(event.endsWith('UTILITY COMPLETE'))cues.push({id:'equipment.utility_complete',scale:.65,fallback:[160,.16]});
  if(event==='SMOKE ACTIVE')cues.push({id:'utility.smoke_active',scale:.5,fallback:[500,.32,true]});
  if(event==='FRAG EFFECT COMPLETE')cues.push({id:'utility.frag_effect',scale:.65,fallback:[110,.2,true]});
  if(event.includes('RELOADED'))
    cues.push({id:'equipment.reload',scale:1,fallback:[280,.09]});
  if(event.includes('FLASH OUT')||/(?:SMOKE|FRAG) OUT$/.test(event))
    cues.push({id:'equipment.flash_throw',scale:1,fallback:[420,.07]});
  if(event.includes(' CHALLENGED '))
    cues.push({id:'people.operator_contact',scale:.75,fallback:[320,.14]});
  if(event.includes(' REFUSED CHALLENGE'))
    cues.push({id:'people.enemy_callout',scale:.55,fallback:[190,.12]});
  if(event.includes(' PUSHED '))
    cues.push({id:'combat.melee',scale:.75,fallback:[105,.12,true]});
  if(event.includes('SURRENDERED'))
    cues.push({id:'people.surrender',scale:1,fallback:[210,.22]});
  return cues;
}

/** Non-spatial UI acknowledgments for already-notified operation outcomes.
 * Pick one highest-priority milestone per consumed frame; these are not
 * world sounds, never AI hearing and never inferred from hidden actors. */
export type MissionMilestone='evidence'|'objective'|'closed'|'withdrawn';
export function missionMilestoneForEvents(events:readonly {text:string}[]):MissionMilestone|undefined{
 let best:MissionMilestone|undefined;
 const rank:Record<MissionMilestone,number>={evidence:1,objective:2,closed:3,withdrawn:3};
 for(const {text} of events){
  let next:MissionMilestone|undefined;
  if(text==='MISSION COMPLETE'||text==='SQUAD EXTRACTION COMPLETE'||
    text==='SCENE HANDED OVER — OPERATION COMPLETE'||
    text==='INTELLIGENCE SECURED — EXTRACTION COMPLETE')next='closed';
  else if(text==='SQUAD WITHDRAWN — OPERATION CLOSED')next='withdrawn';
  else if(/^(OBJECTIVE SECURED|PERSON FOUND|POSITION HELD|DOCUMENTS RECOVERED|TARGET SECURED) — (EXTRACT|CONTINUE OR HAND OVER SCENE)$/.test(text))next='objective';
  else if(text.startsWith('INTEL RECOVERED · '))next='evidence';
  if(next&&(!best||rank[next]>=rank[best]))best=next;
 }
 return best;
}

/** Ordered, identity-based live delivery. Message equality is not identity. */
export function unheardLiveAudioEvents<T extends {id:number;text:string}>(
 events:readonly T[],lastId:number):T[]{
 return events.filter(event=>event.id>lastId);
}

/** Only actual warning events get a world-local voice cue. No speculative
 * alert sound, no global marker or new hearing event. */
export function hostileWarningCue(text:string):string|undefined{
 if(text.includes('WARNED NEARBY DEFENDERS'))return 'people.enemy_callout';
 if(text.includes('REPORTED A SUSPICIOUS NOISE'))return 'people.enemy_suspicious';
}
