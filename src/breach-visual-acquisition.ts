/** Roadmap 2 / Stage 9: authoritative fixed-step visual acquisition and
 * personally observed sight evidence. Both sides use the exact same LOS
 * contract; contact belief is never inferred from presentation fog.
 */
import {angleDifference,length,targetAngle} from './breach-plan.ts';
import {visualGain,advanceSight,identificationRate,dispatchRecognition} from './breach-visual-perception.ts';
import {actorLightingLevels,observerLightVisibilityGain,roomAwarePerception,nightVisionLightingLevel} from './equipment-sight-lighting.ts';
import {issuedNightVision} from './equipment-loadouts.ts';
import {nvgOperational} from './equipment-night-vision.ts';
import {roomAwareLighting} from './equipment-room-daylight.ts';
import {visibleLightEmitting} from './equipment-weapon-light-operations.ts';
import {perceptualReadiness} from './breach-encounter-readiness.ts';
import {addObservation,visibleObservation} from './breach-awareness.ts';
import type {Session,TeamActor} from './breach-game.ts';

import {doorBlocksSightRay,type Pt} from './breach-core.ts';
import {coverCountsForExposure} from './breach-combat.ts';
import {segmentHitsBox} from './breach-ray.ts';
import {smokeObscures} from './breach-utility-smoke.ts';
import {windowCoveringsBlockSight} from './breach-window-covering-optics.ts';
import {coverBlocksOpticalSight} from './breach-optical-occlusion.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {PerceptionPairCache} from './breach-perception-cache.ts';
import {coverImpactFraction,effectiveEyeHeight,effectiveAimHeight} from './breach-cover-height.ts';
import {groundViewCandidate} from './breach-ground-view.ts';
import {sightRangeForSite} from './breach-visibility-range-policy.ts';
import {cachedActorGroundView} from './breach-live-visual-candidates.ts';
import {sightDiagnosticsEnabled,sightDiagnosticCounts} from './breach-sight-cost-counters.ts';
import {authoredAttentionHeading,npcAttentionHeading,settledAttention,watchContactProximity} from './breach-order-lifecycle.ts';
import {team} from './breach-session-selectors.ts';
import {detectedSight,confirmedSight} from './breach-visual-perception.ts';
const perceptionBySession=new WeakMap<Session,PerceptionPairCache>();

type SightTest=(observer:TeamActor,target:TeamActor,session:Session)=>boolean;
const d=length;
const angle=targetAngle;

export function advanceActorSightProgress(s:Session,dt:number,geometricallyVisible:SightTest){
 // Most sampled sight pairs are occluded or facing-away. Defer the
 // shared 8 Hz illumination field until the first *physically visible*
 // subject, rather than rebuilding lighting for a no-contact tick. The
 // same world state and one snapshot serve every subsequent pair.
 let lighting:ReturnType<typeof actorLightingLevels>|null=null;
 const modernOptics=roomAwareLighting(s);
 for(const observer of s.operators){
  if(observer.health<=0)continue;
  const attention=observer.flashUntil>s.seconds?null:observer.side==='red'?
   npcAttentionHeading(s,observer):authoredAttentionHeading(s,observer);
  const optic=modernOptics&&nvgOperational(observer)?issuedNightVision(observer.equipment)??false:false;
  for(const subject of s.operators){
   if(subject.side===observer.side||subject.health<=0)continue;
   const visible=geometricallyVisible(observer,subject,s);
   // One already-authoritative sight sample and one actor-pair range.
   // Never add a ray just to decide if this is detectable vs identified.
   const range=visible?d(observer.p,subject.p):0;
   const level=visible?(lighting??(lighting=actorLightingLevels(s))).get(subject.id)??1:1;
   const perception=visible&&modernOptics?roomAwarePerception(optic?nightVisionLightingLevel(s,subject.id,optic,level):level,optic,range):null;
   const bearing=visible?angle(observer.p,subject.p):0;
   const focus=visible?settledAttention(observer,attention,bearing):null;
   // A settled order improves the response to an actual visual sample,
   // not the sight cone, available light, or evidence threshold.
   const attentionGain=focus==='watch'?1.25+.35*watchContactProximity(observer,subject.p):
    focus==='look'?1.25:1;
   const readinessGain=observer.side==='red'?perceptualReadiness(
     observer.encounterReadiness??'attentive'):1;
   // Near silhouettes were paying both the darkness and distance penalty
   // twice (detection and recognition). Taper close adaptation out by 8 m.
   const operator=observer.side==='blue';
   const lightGain=perception?.gain??observerLightVisibilityGain(level,optic);
   const near=operator&&perception?Math.min(1,Math.max(0,(160-range)/100)):0;
   const signal=visible?visualGain(range,
    angleDifference(observer.heading,bearing),
    subject.velocity>10,subject.posture==='crouch')*
    Math.max(lightGain,.24*near)*
    (subject.weaponLightOn&&visibleLightEmitting(subject,s.seconds)?1.18:1)*
    (focus?Math.max(attentionGain,readinessGain):readinessGain):0;
   const old=observer.awareness.visualProgress[subject.id]??0;
   const rate=visible?identificationRate(range)*Math.max(perception?.recognition??1,.65*near):1;
   // An operator's own observations and visible flashes have the same
   // meaning in Operations, Quick Play and Dispatch.
   const usesEvidence=operator||s.manualCloseout;
   const belief=usesEvidence&&visible?observer.awareness.contacts?.[subject.id]:undefined;
   const knownRecently=visible&&belief?.lastSeenAt!=null&&
    belief.lastSeenAt<=s.seconds&&s.seconds-belief.lastSeenAt<=2&&belief.confidence>.5;
   // A shot in current direct view is a game visual cue. Never use a
   // hidden shooter's coordinates or a teammate's recognition.
   const witnessedShot=visible&&subject.lastShotAt>=0&&subject.lastShotAt<=s.seconds&&
    s.seconds-subject.lastShotAt<=.24;
   const tracking=operator&&knownRecently&&observer.targetId===subject.id&&
    s.seconds-belief.lastSeenAt!<=.5;
   observer.awareness.visualProgress[subject.id]=usesEvidence?
    dispatchRecognition(old,dt,signal,visible,rate,knownRecently,witnessedShot,tracking):
    advanceSight(old,dt,signal,visible,rate);
  }
 }
}

/** Each actor keeps its own direct observations; no team-shared enemy truth.
 * Observation cadence remains the historical ten times per second.
 */
export function observeActorContactEvidence(s:Session,inSight:SightTest):void{

  // Every actor receives independent sightings; this never shares enemy truth.
  if(s.seconds===0||Math.floor(s.seconds*10)!==Math.floor((s.seconds-1/60)*10))
    for(const observer of s.operators){
      if(observer.health<=0)continue;
      for(const subject of s.operators){
        if(subject.side===observer.side||!inSight(observer,subject,s))continue;
        addObservation(observer.awareness,visibleObservation(
          observer.id,subject.id,subject.p,s.seconds));
      }
    }
}

/** Shared read-only visibility authority. The game facade re-exports these
 * same functions for compatibility; outcome assessment no longer imports
 * the entire simulation controller to ask about disclosed contacts. */
export function unobstructed(a:Pt,b:Pt,s:Session,lowBlocks:boolean,doors=s.doors){
  const ray={a,b};
  const world=sessionWorldGeometry(s);
  if(world.staticWallBlocksRay(ray))return false;
  if(doorBlocksSightRay(doors,ray))return false;
  if(windowCoveringsBlockSight(s,a,b,lowBlocks?22:32))return false;
  // The broadphase only excludes distant static obstacles; the final
  // slab and optical tests remain authoritative at any framerate.
  return !world.someCoverAlongRay(a,b,o=>coverBlocksOpticalSight(o,lowBlocks)&&
    segmentHitsBox(a,b,o));
}
/** Physical geometry visibility, independently of acquisition time. */
export function geometricallyVisible(a:TeamActor,b:TeamActor,s:Session){
  // Most pairs are outside acquisition distance or facing. Reject them
  // BEFORE touching the cache or checking any doors. Only genuinely
  // possible LOS rays are expensive enough to merit memoization.
  if(a.health<=0||b.health<=0||d(a.p,b.p)>sightRangeForSite(s.site))return false;
  const delta=angleDifference(a.heading,angle(a.p,b.p));
  if(Math.abs(delta)>.94)return false;
  let cache=perceptionBySession.get(s);
  if(!cache){cache=new PerceptionPairCache();perceptionBySession.set(s,cache);}
  const world=sessionWorldGeometry(s);
  // Cache exact optics only, including smoke and both committed cover heights.
  // On a miss the existing spatial index skips distant walls and furniture;
  // the same leaf, aperture, slab, and height tests make the final decision.
  return cache.get(a,b,s.seconds,s.objectRevision,s.doors,()=>{
    const from=a.p,to=b.p,eye=effectiveEyeHeight(a),aim=effectiveAimHeight(b),ray={a:from,b:to};
    return !smokeObscures(s.smokeRegions,from,to)&&
      !windowCoveringsBlockSight(s,from,to,eye,aim)&&
      !world.staticWallBlocksRay(ray)&&!doorBlocksSightRay(s.doors,ray)&&
      !world.someCoverAlongRay(from,to,cover=>coverCountsForExposure(cover,true)&&
        segmentHitsBox(from,to,cover)&&coverImpactFraction(from,to,eye,aim,cover)!==null);
  },s.smokeRegions,world.revision);
}
/** Confirmed vision is acquired over simulated time; rendering never grants sight. */
export function inSight(a:TeamActor,b:TeamActor,s:Session){
 // This read never advances acquisition; skip physical LOS until the stored
 // progress can pass this check. The fixed tick still samples all candidates.
 return confirmedSight(a.awareness.visualProgress[b.id]??0)&&geometricallyVisible(a,b,s);
}
/** One individual's physically detected silhouette, still unidentified. */
export function personDetected(a:TeamActor,b:TeamActor,s:Session):boolean{
 return detectedSight(a.awareness.visualProgress[b.id]??0)&&geometricallyVisible(a,b,s);
}
export const isDetected=(s:Session,target:TeamActor)=>
  s.intel.mode==='full-view'||team(s).some(a=>personDetected(a,target,s));
export const isSeen=(s:Session,target:TeamActor)=>
  s.intel.mode==='full-view'||team(s).some(a=>inSight(a,target,s));
/** Live enemy-action notices require a current identified friendly witness; the
 * full-view presentation override and historical contact memory do not count. */
export const enemyActionWitnessed=(s:Session,target:TeamActor)=>
  team(s).some(observer=>inSight(observer,target,s));
function friendlyGroundSightCandidate(s:Session,observer:TeamActor,p:Pt):boolean{
  return observer.side==='blue'&&observer.health>0&&
    groundViewCandidate(cachedActorGroundView(observer,sightRangeForSite(s.site)),p.x,p.y);
}
export function observerPointVisible(
  s:Session,observer:TeamActor,p:Pt
):boolean{
  if(sightDiagnosticsEnabled)sightDiagnosticCounts.personalQueries++;
  if(!friendlyGroundSightCandidate(s,observer,p))return false;
  if(sightDiagnosticsEnabled)sightDiagnosticCounts.personalOcclusionProbes++;
  return !smokeObscures(s.smokeRegions,observer.p,p)&&unobstructed(observer.p,p,s,observer.posture==='crouch'||
    effectiveEyeHeight(observer)<25);
}
/** Body-only close awareness: the center of a prone casualty can lie
 * behind an operator while much of the model is still alongside them.
 * No ground, living actor, or combat perception is granted by this test.
 * Keep the actual world occlusion check, even inside the close radius. */
export const CASUALTY_CLOSE_AWARENESS_RADIUS=24;
export function observerBodyVisible(s:Session,observer:TeamActor,p:Pt):boolean{
  if(observer.side!=='blue'||observer.health<=0)return false;
  const dx=observer.p.x-p.x,dy=observer.p.y-p.y;
  if(dx*dx+dy*dy<=CASUALTY_CLOSE_AWARENESS_RADIUS**2)
    return !smokeObscures(s.smokeRegions,observer.p,p)&&unobstructed(observer.p,p,s,observer.posture==='crouch'||effectiveEyeHeight(observer)<25);
  return observerPointVisible(s,observer,p);
}
export function liveBodyVisible(s:Session,p:Pt):boolean{
  return s.intel.mode==='full-view'||s.operators.some(a=>observerBodyVisible(s,a,p));
}
export function liveVisibility(s:Session,p:Pt){
  if(sightDiagnosticsEnabled)sightDiagnosticCounts.liveQueries++;
  if(s.intel.mode==='full-view'){
    if(sightDiagnosticsEnabled)sightDiagnosticCounts.fullViewQueries++;
    return true;
  }
  // Count potential LOS work only for opt-in diagnostics. Every real
  // occlusion query remains authoritative; these are not sight caches.
  // The normal path pays only the disabled Boolean checks.
  for(const a of s.operators){
    if(!friendlyGroundSightCandidate(s,a,p))continue;
    if(sightDiagnosticsEnabled)sightDiagnosticCounts.liveOcclusionProbes++;
    if(!smokeObscures(s.smokeRegions,a.p,p)&&unobstructed(a.p,p,s,a.posture==='crouch'||
      effectiveEyeHeight(a)<25)){
      if(sightDiagnosticsEnabled)sightDiagnosticCounts.liveHits++;
      return true;
    }
  }
  return false;
}
