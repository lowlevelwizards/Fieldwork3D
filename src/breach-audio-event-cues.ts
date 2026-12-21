import type {BattleEvent} from './breach-combat.ts';
import type {Pt} from './breach-core.ts';
import {readObjectiveNotice} from './breach-objective-notice.ts';

/** Pure semantic cue selection for already-emitted tactical events.
 * These sound intents never change visibility, AI hearing or mission results.
 * Multiple independent matches intentionally preserve the old layered kicks.
 */
export type LiveAudioCue={
  id:string;
  scale:number;
  fallback?:readonly [hz:number,seconds:number,noise?:boolean];
};
/** Optional committed outcome details disambiguate display text and retain
 * the physical source at emission time. Old events remain readable. */
const criticalCues={
 'glass-break':[{id:'impacts.glass_break',scale:.85}],
 'injury':[{id:'combat.injured',scale:.45}],
 'heavy-injury':[{id:'combat.heavy_wound',scale:.62}],
 'collapse':[{id:'combat.incapacitated',scale:.50},{id:'combat.body_fall',scale:.75}],
 'restraint':[{id:'equipment.restraint',scale:.65}],
 'restraint-release':[{id:'equipment.restraint_release',scale:.55}],
 'medical-start':[{id:'equipment.med_kit',scale:.45}],
 'medical-treatment':[{id:'equipment.bandage',scale:.60}],
 'casualty-drag':[{id:'combat.casualty_drag',scale:.60}],
 'casualty-carry':[{id:'movement.casualty_lift',scale:.60}],
 'casualty-release':[{id:'movement.casualty_set_down',scale:.65}],
 'civilian-startled':[{id:'people.civilian_gasp',scale:.42}],
 'civilian-panic':[{id:'people.civilian_scream',scale:.50}],
 'civilian-compliance':[{id:'people.civilian_compliance',scale:.40}],
 'person-command':[{id:'people.operator_command',scale:.50}],
 'person-reassure':[{id:'people.operator_reassure',scale:.42}],
 'enemy-refusal':[{id:'people.enemy_refusal',scale:.55}],
 'enemy-withdrawal':[{id:'people.enemy_flee',scale:.42}]
} satisfies Record<string,LiveAudioCue[]>;
export type CriticalAudioAction=keyof typeof criticalCues;
export type AudioAction='furniture-push'|'window-open'|'window-close'|CriticalAudioAction;
export function criticalBattleAudioAction(event:Pick<BattleEvent,'kind'|'text'|'meta'>):CriticalAudioAction|undefined{
 const action=event.meta?.audioAction;
 if(action&&Object.hasOwn(criticalCues,action))return action;
 if(event.kind==='impact'&&(event.text==='GLASS SHATTERED'||event.text==='GLASS DOOR SHATTERED'))return 'glass-break';
 switch(event.meta?.action){
  case 'suspect-restrained':case 'civilian-restrained':return 'restraint';
  case 'medical-treatment':return 'medical-treatment';
  case 'civilian-secured':return 'civilian-compliance';
  case 'capture-target-released':return 'casualty-release';
  case 'suspect-escort':case 'suspect-escort-stop':case 'civilian-escort':case 'civilian-escort-stop':return 'person-command';
 }
 if(event.kind==='interaction'){
  if(event.text==='CIVILIAN RESTRAINTS REMOVED')return 'restraint-release';
  if(event.text==='CIVILIAN REASSURED')return 'person-reassure';
  if(/^CIVILIAN (EVACUATE|APPROACH|DOWN)$/.test(event.text))return 'person-command';
 }
}
export function criticalAudioNeedsDisclosure(action:CriticalAudioAction):boolean{
 return action==='injury'||action==='heavy-injury'||action==='collapse'||
  action==='civilian-startled'||action==='civilian-panic'||action==='civilian-compliance'||
  action==='enemy-refusal'||action==='enemy-withdrawal';
}
export type AudioEventDetail={action?:AudioAction;p?:Pt};
export function liveCueRadius(id:string):number{
 if(id==='impacts.glass_break')return 260;
 if(id==='combat.injured'||id==='combat.heavy_wound'||id==='combat.incapacitated'||id==='combat.body_fall')return 88;
 if(id.startsWith('movement.')||id==='combat.casualty_drag'||id.startsWith('equipment.restraint')||id==='equipment.bandage'||id==='equipment.med_kit')return 90;
 return id==='combat.flash'||id==='combat.frag_effect'||id==='doors.breach_charge'?420:
  id.startsWith('doors.')?265:id.startsWith('equipment.')?145:190;
}
export function liveAudioCuesForEvent(event:string,action?:AudioAction):LiveAudioCue[]{
  if(action&&Object.hasOwn(criticalCues,action))return criticalCues[action as CriticalAudioAction];
  const cues:LiveAudioCue[]=[];
  const warning=hostileWarningCue(event);
  if(warning)cues.push({id:warning,scale:.65});
  // One physical action family per event. Tool strikes are not kicks.
  const tool=event.match(/(?:^| )(PRY|CUT|BREACH) · (FORCED OPEN|LATCH DAMAGED)$/);
  if(action==='furniture-push')cues.push({id:'impacts.furniture_push',scale:.75});
  else if(action==='window-close')cues.push({id:'doors.window_close',scale:.65});
  else if(action==='window-open'||event.endsWith('OPENED WINDOW')||
    event.endsWith('MOVED WINDOW'))
    cues.push({id:'doors.window_open',scale:.65});
  else if(tool){
    cues.push({id:tool[1]==='PRY'?'doors.pry':tool[1]==='CUT'?'doors.cut':'doors.battering_ram',scale:1});
    if(tool[2]==='FORCED OPEN')cues.push({id:'doors.forced_open',scale:.33});
  }else if(event.endsWith(' PICK · UNLOCKED'))cues.push({id:'doors.unlock',scale:.45});
  else if(event.endsWith(' WEDGE · SECURED'))cues.push({id:'doors.wedge',scale:.45});
  else if(/ UNWEDGE · (RECOVERED|REMOVED \/ NO CARRY SPACE)$/.test(event))
    cues.push({id:'doors.unwedge',scale:.45});
  else if(/(?:^| )(OPENED|CLOSING)$/.test(event)||/ OPENED [^ ]+$/.test(event))
    cues.push({id:event.endsWith('CLOSING')?'doors.close':'doors.open',
      scale:1,fallback:[160,.16]});
  else if(event.endsWith('KICK RESISTED')){
    cues.push({id:'doors.kick',scale:1,fallback:[90,.25,true]});
    cues.push({id:'doors.kick_resisted',scale:.30});
  }else if(event.endsWith('FORCED OPEN')){
    cues.push({id:'doors.kick',scale:1,fallback:[90,.25,true]});
    cues.push({id:'doors.forced_open',scale:.33});
  }else if(/ KICKED(?:$| WIDER$| · FULL SWING$)/.test(event))
    cues.push({id:'doors.kick',scale:1,fallback:[90,.25,true]});
  else if(event.endsWith('FLASH DETONATED'))
    cues.push({id:'combat.flash',scale:1,fallback:[1350,.65,true]});
  else if(event.endsWith('LOCATION MARKED'))cues.push({id:'equipment.location_marked',scale:.45});
  else if(event.includes(' INSPECTION · ')||event.startsWith('INSPECTION · '))cues.push({id:'equipment.inspection_recorded',scale:.45});
  else if(event.endsWith('UTILITY PREPARED'))cues.push({id:'equipment.utility_ready',scale:.5});
  else if(event.endsWith('UTILITY COMPLETE'))cues.push({id:'doors.breach_charge',scale:.8});
  else if(event==='SMOKE ACTIVE')cues.push({id:'combat.smoke_active',scale:.5});
  else if(event==='FRAG EFFECT COMPLETE'||event==='FRAG EFFECT')cues.push({id:'combat.frag_effect',scale:.65});
  else if(event.endsWith('RELOADED'))
    cues.push({id:'equipment.reload',scale:1,fallback:[280,.09]});
  else if(/(?:^| )(FLASH|SMOKE|FRAG) OUT$/.test(event))
    cues.push({id:'equipment.flash_throw',scale:1,fallback:[420,.07]});
  else if(event.includes(' CHALLENGED '))
    cues.push({id:'people.operator_contact',scale:.75,fallback:[320,.14]});
  else if(event.endsWith(' REFUSED CHALLENGE'))
    cues.push(...criticalCues['enemy-refusal']);
  else if(event.endsWith(' WITHDREW AFTER CHALLENGE'))
    cues.push(...criticalCues['enemy-withdrawal']);
  else if(event.includes(' PUSHED '))
    cues.push({id:'combat.melee',scale:.75,fallback:[105,.12,true]});
  else if(/ SURRENDERED(?: AFTER CHALLENGE)?$/.test(event))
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
  else if(readObjectiveNotice(text))next='objective';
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
