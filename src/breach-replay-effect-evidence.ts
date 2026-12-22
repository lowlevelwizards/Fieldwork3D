/** V19.4: optional, bounded observer-specific effect samples.
 * Ground-plane optical probes use the actual historical observer at capture,
 * never a future explored-ground map. Personal playback consumes only
 * exact sampled identities and positions. Unsupported effects stay hidden. */
import {observerPointVisible,type Session,type TeamActor,type ShotEvent,type ImpactMark,type DroppedMagazine,type FlashGrenade,type FlashBurst} from './breach-game.ts';
import {smokeRegionRadius,type SmokeRegion} from './breach-utility-smoke.ts';
import type {Pt} from './breach-core.ts';
import {isGroundImpactMark} from './breach-impact-surface.ts';
import {recordedReplayKnowledge} from './breach-replay-visibility.ts';
import {reuseFrozenReplayValue} from './breach-replay-sharing.ts';
// A signed bitwise mask can safely carry 30 non-negative bits. Keep the
// same compact wire representation while reserving room for all eight.
export const EFFECT_SAMPLE_POINT_LIMIT=30;
export const EFFECT_SAMPLE_OBSERVER_LIMIT=8;
const LEGACY_POINT_LIMIT=8,LEGACY_OBSERVER_LIMIT=4;
export const EFFECT_SAMPLE_MAX_AGE=.075;
// kind, id, world x, world z, immutable event/revision token.
export type EffectEvidenceRow=readonly [kind:'muzzle'|'impact'|'ground'|'smoke'|'utility'|'burst'|'magazine',id:number,x:number,y:number,token:string];
export type ReplayEffectEvidence={version:1|2;at:number;rows:readonly EffectEvidenceRow[];
 observers:readonly (readonly [id:string,mask:number])[]};
export function shotEffectRow(shot:ShotEvent,kind:'muzzle'|'impact'):EffectEvidenceRow{
 const p=kind==='muzzle'?shot.start:shot.end;
 return [kind,shot.id,p.x,p.y,JSON.stringify([shot.shooterId,shot.firedAt??null,kind==='muzzle'?shot.muzzleHeight??15:shot.impactHeight??12,shot.surface,shot.hit])];
}
export function groundEffectRow(mark:ImpactMark):EffectEvidenceRow{
 return ['ground',mark.id,mark.p.x,mark.p.y,
  JSON.stringify([mark.surface,mark.bloodKind,mark.bloodAmount,mark.damageCount,mark.shotId])];
}
export function smokeEffectRow(region:SmokeRegion):EffectEvidenceRow{
 return ['smoke',region.id,region.p.x,region.p.y,JSON.stringify([region.ownerSide??null,region.age])];
}
export function utilityEffectRow(g:FlashGrenade):EffectEvidenceRow{
 return ['utility',g.id,g.p.x,g.p.y,JSON.stringify([g.utilityItem,g.ownerId,g.ownerSide,g.age])];
}
export function burstEffectRow(b:FlashBurst):EffectEvidenceRow{
 return ['burst',b.id,b.p.x,b.p.y,JSON.stringify([b.utilityItem,b.age])];
}
export function magazineEffectRow(m:DroppedMagazine):EffectEvidenceRow{
 return ['magazine',m.id,m.p.x,m.p.y,JSON.stringify([m.side,m.weapon,m.magazineId,m.secondaryWeapon,m.age])];
}
type Candidate={row:EffectEvidenceRow;smoke?:SmokeRegion};
function* recent<T>(stream:readonly T[]|undefined,pick:(item:T)=>Candidate|undefined){
 if(!stream)return;
 for(let i=stream.length-1;i>=0;i--){
  const item=pick(stream[i]);
  if(item&&Number.isFinite(item.row[2])&&Number.isFinite(item.row[3]))yield item;
 }
}
/** Fairly allocate the bounded frame across effect families. Unused slots
 * go to the families that need them, rather than a hard cap per family.
 * Newest records are first within each family. */
function frameCandidates(s:Session):Candidate[]{
 const groups=[
  recent(s.shots,x=>Number.isFinite(x.age)&&x.age>=0&&x.age<=.4?{row:shotEffectRow(x,'impact')}:undefined),
  recent(s.smokeRegions,x=>smokeRegionRadius(x)>0?{row:smokeEffectRow(x),smoke:x}:undefined),
  recent(s.impactMarks,x=>isGroundImpactMark(x)?{row:groundEffectRow(x)}:undefined),
  recent(s.flashBursts,x=>Number.isFinite(x.age)&&x.age>=0&&x.age<.7?{row:burstEffectRow(x)}:undefined),
  recent(s.grenades,x=>({row:utilityEffectRow(x)})),
  recent(s.dropped,x=>({row:magazineEffectRow(x)}))
 ];
 const candidates:Candidate[]=[];
 for(let rank=0;rank<EFFECT_SAMPLE_POINT_LIMIT;rank++){
  let more=false;
  for(const group of groups){
   const next=group.next();if(next.done)continue;more=true;
   candidates.push(next.value);
   if(candidates.length===EFFECT_SAMPLE_POINT_LIMIT)return candidates;
  }
  if(!more)break;
 }
 return candidates;
}
const sameRow=(a:readonly unknown[],b:EffectEvidenceRow)=>a.length===5&&
 a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]&&a[3]===b[3]&&a[4]===b[4];
export function captureEffectEvidence(s:Session,prior?:ReplayEffectEvidence,
 visible:(s:Session,a:TeamActor,p:Pt)=>boolean=observerPointVisible):ReplayEffectEvidence|undefined{
 const candidates=frameCandidates(s);
 const rows=candidates.map(c=>c.row);
 const smokeRows=new Map<number,SmokeRegion>();
 for(let i=0;i<candidates.length;i++){
  const smoke=candidates[i].smoke;if(smoke)smokeRows.set(i,smoke);
 }
 if(!rows.length)return undefined;
 // All observers share the same exact point partition, but not visibility.
 const points:{p:Pt;bits:number}[]=[];
 for(let i=0;i<rows.length;i++){
  if(smokeRows.has(i))continue;
  const [,,x,y]=rows[i];if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  const existing=points.find(q=>q.p.x===x&&q.p.y===y);
  if(existing)existing.bits|=1<<i;
  else points.push({p:{x,y},bits:1<<i});
 }
 const observers:(readonly [string,number])[]=[];
 for(const actor of s.operators){
  if(actor.side!=='blue'||actor.health<=0)continue;
  if(observers.length>=EFFECT_SAMPLE_OBSERVER_LIMIT)break;
  let mask=0;
  for(const point of points)if(visible(s,actor,point.p))mask|=point.bits;
  for(const [index,region] of smokeRows){
   const radius=smokeRegionRadius(region);
   // Sample the visible near edge, not the obscured center or hidden occupants.
   const dx=actor.p.x-region.p.x,dy=actor.p.y-region.p.y,dist=Math.hypot(dx,dy);
   const edge=dist>radius?{x:region.p.x+dx/dist*(radius+.01),y:region.p.y+dy/dist*(radius+.01)}:actor.p;
   if(radius>0&&Number.isFinite(edge.x)&&Number.isFinite(edge.y)&&visible(s,actor,edge))mask|=1<<index;
  }
  observers.push([actor.id,mask]);
 }
 return {version:2,at:s.seconds,
  rows:reuseFrozenReplayValue(rows,prior?.rows as EffectEvidenceRow[]|undefined,()=>rows),
  observers:reuseFrozenReplayValue(observers,prior?.observers as (readonly [string,number])[]|undefined,()=>observers)};
}
export function effectSampleAllows(sample:ReplayEffectEvidence|undefined,
 time:number,observerId:string,row:EffectEvidenceRow):boolean{
 if((sample?.version!==1&&sample?.version!==2)||!Number.isFinite(time)||!Number.isFinite(sample.at)||
   time<sample.at-1e-6||time-sample.at>EFFECT_SAMPLE_MAX_AGE||
   !Array.isArray(sample.rows)||sample.rows.length>(sample.version===1?LEGACY_POINT_LIMIT:EFFECT_SAMPLE_POINT_LIMIT)||
   !Array.isArray(sample.observers)||sample.observers.length>(sample.version===1?LEGACY_OBSERVER_LIMIT:EFFECT_SAMPLE_OBSERVER_LIMIT))return false;
 if(sample.version===1&&!['muzzle','impact','ground','smoke'].includes(row[0]))return false;
 const observer=sample.observers.find(o=>Array.isArray(o)&&o[0]===observerId);
 if(!observer||!Number.isInteger(observer[1])||observer[1]<0||observer[1]>=(1<<sample.rows.length))return false;
 const index=sample.rows.findIndex(r=>Array.isArray(r)&&r.length===5&&sameRow(r,row));
 return index>=0&&(observer[1]&(1<<index))!==0;
}
export function recordedEffectAllows(s:Session,observerId:string,row:EffectEvidenceRow):boolean{
 return effectSampleAllows(recordedReplayKnowledge(s)?.effectEvidence,s.seconds,observerId,row);
}
