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
  const optic=modernOptics&&nvgOperational(observer)?issuedNightVision(observer.equipment)??false:false;
  for(const subject of s.operators){
   if(subject.side===observer.side||subject.health<=0)continue;
   const visible=geometricallyVisible(observer,subject,s);
   // One already-authoritative sight sample and one actor-pair range.
   // Never add a ray just to decide if this is detectable vs identified.
   const range=visible?d(observer.p,subject.p):0;
   const level=visible?(lighting??(lighting=actorLightingLevels(s))).get(subject.id)??1:1;
   const perception=visible&&modernOptics?roomAwarePerception(optic?nightVisionLightingLevel(s,subject.id,optic,level):level,optic,range):null;
   const signal=visible?visualGain(range,
    angleDifference(observer.heading,angle(observer.p,subject.p)),
    subject.velocity>10,subject.posture==='crouch')*
    (perception?.gain??observerLightVisibilityGain(level,optic))*
    (subject.weaponLightOn&&visibleLightEmitting(subject)?1.18:1)*
    (observer.side==='red'?perceptualReadiness(
      observer.encounterReadiness??'attentive'):1):0;
   const old=observer.awareness.visualProgress[subject.id]??0;
   const rate=visible?identificationRate(range)*(perception?.recognition??1):1;
   const belief=s.manualCloseout&&visible?observer.awareness.contacts?.[subject.id]:undefined;
   const knownRecently=visible&&belief?.lastSeenAt!=null&&
    belief.lastSeenAt<=s.seconds&&s.seconds-belief.lastSeenAt<=2&&belief.confidence>.5;
   // A shot in current direct view is a game visual cue. Never use a
   // hidden shooter's coordinates or a teammate's recognition.
   const witnessedShot=visible&&subject.lastShotAt>=0&&subject.lastShotAt<=s.seconds&&
    s.seconds-subject.lastShotAt<=.24;
   observer.awareness.visualProgress[subject.id]=s.manualCloseout?
    dispatchRecognition(old,dt,signal,visible,rate,knownRecently,witnessedShot):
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
