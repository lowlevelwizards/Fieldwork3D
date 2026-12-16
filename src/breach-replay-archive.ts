import {validAcousticHistory} from './breach-acoustic-visual.ts';
import {readShieldState} from './breach-shield-state.ts';
import {COVERING_FAMILIES,COVERING_POSITIONS} from './breach-window-coverings.ts';
/** Replay R3: a complete, versioned, locally restorable playback film.
 * Not a playable mission checkpoint and not a small after-action JSON report.
 * IndexedDB's structured clone preserves internal Map/Set and frame sharing.
 */
import {MissionRecorder,type ReplayFrame} from './breach-replay.ts';
import type {ReplayManifest} from './breach-replay-manifest.ts';
import type {BattleEvent} from './breach-combat.ts';
import type {ExecutionEvent} from './breach-execution-events.ts';
import type {RecordedShot} from './breach-replay-ballistics.ts';
import {validHitAnatomy} from './breach-hit-anatomy.ts';
import type {ReplayPlanRevision} from './breach-replay-plans.ts';
import type {ReplayMotionArchiveV1} from './breach-replay-motion.ts';
import type {ReplayBookmark} from './breach-replay-chapters.ts';
import type {PersonalGroundBatch} from './breach-replay-personal-ground.ts';
import type {ReplayDoorObservation} from './breach-replay-door-knowledge.ts';
import type {ReplayWindowObservation} from './breach-replay-window-knowledge.ts';

export type ReplayArchiveV1={
  format:'fieldwork-breach-replay';
  schemaVersion:1;
  id:string;createdAt:number;
  manifest:ReplayManifest;
  frames:ReplayFrame[];
  battleEvents:BattleEvent[];
  executionEvents:ExecutionEvent[];
  shots:RecordedShot[];
  planRevisions:ReplayPlanRevision[];
  motion:ReplayMotionArchiveV1;
  bookmarks?:ReplayBookmark[];
  /** Sparse, authoritative per-operator terrain reveals. Optional for V1. */
  personalGround?:PersonalGroundBatch[];
  /** Per-observer door state transitions, absent in older replays. */
  personalDoors?:ReplayDoorObservation[];
  /** Optional personally observed window changes; missing = unverified. */
  personalWindows?:ReplayWindowObservation[];
  completeness:{complete:boolean;truncatedAt:number|null;reason:string|null};
};
const allowed=(id:string)=>id.length>0&&id.length<=128&&/^[\w-]+$/.test(id);

/** Optional per-observer evidence is validated without changing V1 archives. */
function validObserverEvidence(frame:ReplayFrame):boolean{
  const fields=[
    frame.knowledge?.operatorVisibleActorIds,
    frame.knowledge?.operatorDetectedActorIds,
    frame.knowledge?.operatorVisibleCivilianIds,
    frame.knowledge?.operatorVisibleBodyIds,
    frame.knowledge?.operatorDiscoveredBodyIds
  ];
  for(const observed of fields){
    if(observed===undefined)continue; // legitimate old recording
    if(!observed||typeof observed!=='object'||Array.isArray(observed))
      return false;
    const keys=Object.keys(observed);
    if(keys.length>12)return false;
    for(const id of keys){
      const targets=observed[id];
      if(!allowed(id)||!Array.isArray(targets)||targets.length>128||
        targets.some(target=>typeof target!=='string'||!allowed(target)))
        return false;
    }
  }
  return true;
}

/** Squad observation snapshots are optional on legacy films, but when
 * present they must be bounded and safe to restore as a Map. */
function validSquadObservationMemory(frame:ReplayFrame):boolean{
 const point=(p:unknown):boolean=>{
  if(!p||typeof p!=='object')return false;
  const at=p as {x?:number;y?:number};
  return Number.isFinite(at.x)&&Number.isFinite(at.y);
 };
 const contacts=frame.observedContacts;
 if(contacts!==undefined){
  if(!Array.isArray(contacts)||contacts.length>256)return false;
  const ids=new Set<string>();
  for(const row of contacts){
   if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||
     !allowed(row[0])||ids.has(row[0]))return false;
   const m=row[1];
   if(!m||!point(m.p)||!Number.isFinite(m.at)||m.at<0||m.at>frame.t+.15||
     m.status!=='seen')return false;
   ids.add(row[0]);
  }
 }
 const blood=frame.observedBlood;
 if(blood!==undefined){
  if(!Array.isArray(blood)||blood.length>32)return false;
  const ids=new Set<number>();
  for(const mark of blood){
   if(!mark||!Number.isSafeInteger(mark.id)||ids.has(mark.id)||
     !point(mark.p)||mark.surface!=='blood'||mark.actorMarkId||
     !Number.isFinite(mark.age)||mark.age<0||
     mark.bloodAmount!==undefined&&(!Number.isFinite(mark.bloodAmount)||mark.bloodAmount<0)||
     mark.bloodKind!==undefined&&!['drop','splat','pool'].includes(mark.bloodKind))return false;
   ids.add(mark.id);
  }
 }
 const firearms=frame.observedFirearms;
 if(firearms!==undefined){
  if(!Array.isArray(firearms)||firearms.length>1024)return false;
  const ids=new Set<number>();
  for(const item of firearms){
   if(!item||!Number.isSafeInteger(item.id)||item.id<0||ids.has(item.id)||
      typeof item.ownerId!=='string'||!allowed(item.ownerId)||
      !point(item.p)||!Number.isFinite(item.heading)||!Number.isFinite(item.at)||
      item.at<0||item.at>frame.t+.15||
      (item.status!=='loose'&&item.status!=='secured')||
      !['carbine','smg','rifle','shotgun'].includes(item.weapon))return false;
   ids.add(item.id);
  }
 }
 return true;
}

/** Strict caps prevent oversized/malformed optional ground journals. */
function validPersonalGround(batches:unknown,maxTime:number):boolean{
  if(batches===undefined)return true;
  if(!Array.isArray(batches)||batches.length>50000)return false;
  let last=-Infinity,total=0;
  for(const raw of batches){
    if(!raw||typeof raw!=='object')return false;
    const b=raw as Partial<PersonalGroundBatch>;
    if(!Number.isFinite(b.at)||b.at!<last||b.at!<0||
      b.at!>maxTime+.15||typeof b.observerId!=='string'||
      !allowed(b.observerId)||!Array.isArray(b.keys)||
      b.keys.length>30000)return false;
    last=b.at!;
    total+=b.keys.length;
    if(total>1000000||b.keys.some(k=>typeof k!=='string'||
      !/^(?:(?:fine|micro):)?-?\d+,-?\d+$/.test(k)))return false;
  }
  return true;
}
function validPersonalDoors(input:unknown,maxTime:number):boolean{
  if(input===undefined)return true;
  if(!Array.isArray(input)||input.length>100000)return false;
  let last=-Infinity;
  for(const raw of input){
    if(!raw||typeof raw!=='object')return false;
    const e=raw as Partial<ReplayDoorObservation>;
    if(!Number.isFinite(e.at)||e.at!<last||e.at!<0||
      e.at!>maxTime+.15||typeof e.observerId!=='string'||
      typeof e.doorId!=='string'||!allowed(e.observerId)||
      !allowed(e.doorId)||!Number.isFinite(e.openFraction)||
      e.openFraction!<-.01||e.openFraction!>1.6||
      typeof e.glassShattered!=='boolean'||
      typeof e.wedged!=='boolean'||typeof e.locked!=='boolean')
      return false;
    last=e.at!;
  }
  return true;
}
function validPersonalWindows(input:unknown,maxTime:number):boolean{
  if(input===undefined)return true;
  if(!Array.isArray(input)||input.length>100000)return false;
  let last=-Infinity;
  for(const raw of input){
    if(!raw||typeof raw!=='object')return false;
    const e=raw as Partial<ReplayWindowObservation>;
    if(!Number.isFinite(e.at)||e.at!<last||e.at!<0||
      e.at!>maxTime+.15||typeof e.observerId!=='string'||
      typeof e.windowId!=='string'||!allowed(e.observerId)||
      !allowed(e.windowId)||typeof e.open!=='boolean'||
      typeof e.shattered!=='boolean')return false;
    const c=e.covering;
    if(c!==undefined&&(!c||!COVERING_FAMILIES.includes(c.family)||!COVERING_POSITIONS.includes(c.opening)||
      (c.side!==-1&&c.side!==1)||!['linen','sand','sage','slate'].includes(c.palette)||
      (c.integrity!==undefined&&(!Number.isFinite(c.integrity)||c.integrity<0||c.integrity>1))||
      (c.tilted!==undefined&&typeof c.tilted!=='boolean')||(c.locked!==undefined&&typeof c.locked!=='boolean')))return false;
    last=e.at!;
  }
  return true;
}
/** Optional V4 anatomical claims must have matching regions, bounded proxy
 * coordinates and valid provenance; legacy V1 films remain unchanged. */
export function replayArchiveAnatomyIsValid(shots:unknown):boolean{
 if(!Array.isArray(shots)||shots.length>300000)return false;
 for(const raw of shots){
   if(!raw||typeof raw!=='object')return false;
   const shot=raw as Partial<RecordedShot>;
   if(shot.shieldStopped!==undefined&&(shot.shieldStopped!==true||!shot.hit||shot.surface!=='metal'||!Number.isFinite(shot.healthBefore)||shot.healthBefore!==shot.healthAfter||shot.hitAnatomy!==undefined||shot.hitRegion!==undefined))return false;
   const e=shot.ignitionEvidence;
   // Optional new evidence must remain internally coherent. Legacy films
   // have no evidence and retain their original compatibility behavior.
   if(e!==undefined&&(!e||typeof e!=='object'||Array.isArray(e)||
     !['carbine','smg','rifle','shotgun'].includes(e.primaryPlatform)||
     typeof e.physicalId!=='string'||!e.physicalId.length||e.physicalId.length>256||
     typeof e.suppressed!=='boolean'||typeof e.moving!=='boolean'||
     !['stand','crouch'].includes(e.posture)||
     ![e.velocity,e.turning,e.stability,e.suppression,e.injuryStage,e.recoil,e.range].every(Number.isFinite)||
     !Number.isInteger(e.loadedBefore)||!Number.isInteger(e.loadedAfter)||
     e.loadedAfter<0||e.loadedBefore!==e.loadedAfter+1||
     (e.receiver!==undefined&&typeof e.receiver!=='string')||
     (e.family!==undefined&&typeof e.family!=='string')))return false;
   if(shot.hitAnatomy===undefined)continue;
   if(!shot.hit||!validHitAnatomy(shot.hitAnatomy,shot.hitRegion))
     return false;
 }
 return true;
}
export function replayArchiveIsValid(input:unknown):input is ReplayArchiveV1{
  if(!input||typeof input!=='object')return false;
  const a=input as Partial<ReplayArchiveV1>;
  if(a.format!=='fieldwork-breach-replay'||a.schemaVersion!==1||
     typeof a.id!=='string'||!allowed(a.id)||
     !Number.isFinite(a.createdAt)||
     !a.manifest?.site||a.manifest.schemaVersion!==2||
     !Array.isArray(a.frames)||a.frames.length<2||a.frames.length>12000||
     !Array.isArray(a.battleEvents)||
     !Array.isArray(a.executionEvents)||
     !Array.isArray(a.shots)||!Array.isArray(a.planRevisions)||
     !a.motion||a.motion.schemaVersion!==1||
     !Array.isArray(a.motion.actors)||!Array.isArray(a.motion.doors)||
     !a.completeness||typeof a.completeness.complete!=='boolean')
    return false;
  let previous=-Infinity;
  for(const f of a.frames){
    if(!f||!Number.isFinite(f.t)||f.t<previous||!Array.isArray(f.actors)||
      !Array.isArray(f.doors)||!validAcousticHistory(f.acousticCues,f.t)||!validObserverEvidence(f)||!validSquadObservationMemory(f)||f.actors.some(actor=>actor?.shieldState!==undefined&&!readShieldState(actor.shieldState)))return false;
    previous=f.t;
  }
  return replayArchiveAnatomyIsValid(a.shots)&&
    validPersonalGround(a.personalGround,a.frames.at(-1)!.t)&&
    validPersonalDoors(a.personalDoors,a.frames.at(-1)!.t)&&
    validPersonalWindows(a.personalWindows,a.frames.at(-1)!.t);
}
export function captureReplayArchive(
  rec:MissionRecorder,id:string,createdAt:number
):ReplayArchiveV1{
  if(!allowed(id)||!Number.isFinite(createdAt)||
    !rec.manifest?.site||rec.frames.length<2)
    throw Error('Missing complete replay identity or recording');
  const out:ReplayArchiveV1={
    format:'fieldwork-breach-replay',schemaVersion:1,
    id,createdAt,
    manifest:rec.manifest,
    frames:rec.frames,
    battleEvents:rec.events,
    executionEvents:rec.executionEvents,
    shots:rec.ballistics.shots,
    planRevisions:rec.plans.revisions,
    motion:rec.motion.toArchive(),
    personalGround:rec.personalGround,
    personalDoors:rec.doorKnowledge.observations,
    personalWindows:rec.windowKnowledge.observations,
    completeness:{...rec.completeness}
  };
  // One clone retains structural sharing in frequent world samples.
  return structuredClone(out);
}
export function restoreReplayArchive(input:unknown):MissionRecorder{
  if(!replayArchiveIsValid(input))throw Error('Unsupported or corrupt replay');
  const data=structuredClone(input);
  const rec=new MissionRecorder();
  rec.manifest=data.manifest;
  rec.frames.push(...data.frames);
  rec.events.push(...data.battleEvents);
  rec.executionEvents.push(...data.executionEvents);
  for(const shot of data.shots){
    if(shot.ignitionEvidence)Object.freeze(shot.ignitionEvidence);
    rec.ballistics.shots.push(shot);
  }
  rec.plans.revisions.push(...data.planRevisions);
  rec.motion.loadArchive(data.motion);
  if(data.personalGround)rec.personalGround.push(...data.personalGround);
  if(data.personalDoors)
    rec.doorKnowledge.observations.push(...data.personalDoors);
  if(data.personalWindows)
    rec.windowKnowledge.observations.push(...data.personalWindows);
  Object.assign(rec.completeness,data.completeness);
  return rec;
}
