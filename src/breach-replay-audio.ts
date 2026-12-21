/** Replay R2: immutable semantic sound track built from recorded outcomes.
 * Indexed interval queries never re-simulate world state or play sounds
 * during a seek. A playback controller chooses when to audition events.
 */
import {criticalBattleAudioAction,hostileWarningCue,liveAudioCuesForEvent,type AudioAction,type LiveAudioCue} from './breach-audio-event-cues.ts';
import type {BattleEvent} from './breach-combat.ts';
import type {RecordedShot} from './breach-replay-ballistics.ts';
import type {Pt} from './breach-core.ts';
import type {WeaponId} from './breach-combat.ts';
import type {GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';

export type ReplaySoundKind='gunshot'|'door'|'flash'|'reload'|
  'interaction'|'surrender'|'warning'|'impact'|'wound'|'down';
export type ReplaySoundEvent={
  id:string;t:number;kind:ReplaySoundKind;
  actorId:string|null;p:Pt|null;
  weapon:WeaponId|null;secondaryWeapon?:GlockAppearanceId;
  suppressed:boolean;
  hit:boolean;down:boolean;description?:string;action?:AudioAction;
};
export class ReplaySoundTimeline{
  readonly events:readonly ReplaySoundEvent[];
  constructor(shots:readonly RecordedShot[],
    battle:readonly BattleEvent[]){
    const entries:ReplaySoundEvent[]=[];
    for(const shot of shots)
      entries.push({
        id:'shot:'+shot.id,t:shot.recordedAt,kind:'gunshot',
        actorId:shot.shooterId,p:{...shot.start},
        weapon:shot.secondaryWeaponAtFire?'smg':
          shot.weaponAtFire??'carbine',
        secondaryWeapon:shot.secondaryWeaponAtFire,
        suppressed:shot.suppressedAtFire??false,
        hit:shot.hit,down:shot.down
      });
    for(const e of battle){
      const critical=criticalBattleAudioAction(e);
      if(critical&&e.meta?.audioDisclosed===false)continue;
      const warning=e.kind==='intel'&&hostileWarningCue(e.text);
      if(e.kind!=='door'&&e.kind!=='flash'&&e.kind!=='reload'&&
        e.kind!=='interaction'&&e.kind!=='surrender'&&!(e.kind==='impact'&&e.text==='FRAG EFFECT')&&!critical&&!warning)continue;
      const kind=warning?'warning':e.kind as ReplaySoundKind;
      entries.push({
        id:'battle:'+e.id,t:e.t,kind,
        actorId:e.actor??null,p:e.p?{...e.p}:null,
        weapon:null,suppressed:false,hit:false,down:false,description:e.text,
        ...(critical?{action:critical}:(e.meta?.action==='window-open'||e.meta?.action==='window-close'||e.meta?.action==='furniture-push')?{action:e.meta.action}:{})
      });
    }
    entries.sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id));
    this.events=entries;
  }
  /** Exclusive start and inclusive end: each event fires exactly once
   * while continuously advancing through time. Seeking calls no query.
   */
  between(start:number,end:number,max=12):ReplaySoundEvent[]{
    if(end<=start)return [];
    const a=this.events;
    let lo=0,hi=a.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(a[mid].t<=start)lo=mid+1;else hi=mid;
    }
    const result:ReplaySoundEvent[]=[];
    for(let i=lo;i<a.length&&a[i].t<=end&&result.length<max;i++)
      result.push(a[i]);
    return result;
  }
}

/** Replays retain the actual recorded door interaction, not just "door".
 * This never invents an event: it only selects the correct existing cue. */
export function replayDoorSoundId(description=''):string|undefined{
 return liveAudioCuesForEvent(description)[0]?.id;
}

/** Live and replay share semantic cue identity when the record supplies it.
 * Legacy reload/flash/surrender events keep their historical sound. */
export function replayEventCues(event:ReplaySoundEvent):LiveAudioCue[]{
 const cues=liveAudioCuesForEvent(event.description??'',event.action);
 if(cues.length)return cues;
 if(event.kind==='reload')return [{id:'equipment.reload',scale:1}];
 if(event.kind==='surrender')return [{id:'people.surrender',scale:1}];
 if(event.kind==='flash'&&(!event.description||event.description==='FLASH'))
  return [{id:'combat.flash',scale:1}];
 if(event.kind==='door'&&(!event.description||event.description.endsWith(' PEEK')))
  return [{id:'doors.open',scale:event.description?.endsWith(' PEEK')?.45:1}];
 return [];
}
