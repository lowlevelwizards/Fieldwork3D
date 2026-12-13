/** E5-B4: individual, evidence-driven civilian reactions.
 * Reads only an actor's physically audible events and geometrically
 * confirmed visual contacts. Never consults enemy AI intent/omniscient
 * player positions to choose a refuge. Does not change the pause state. */
import type {Pt,Door,Segment} from './breach-core.ts';
import type {WindowState} from './breach-windows.ts';
import {setCivilianState,civilianCondition,type CivilianActor,type CivilianState} from './breach-civilian-types.ts';
import type {AcousticEvent} from './breach-sound-evidence.ts';
import {interpretSound,soundResponse} from './breach-sound-evidence.ts';
import {advanceSight,visualGain,confirmedSight}
 from './breach-visual-perception.ts';
import {chooseCivilianRefuge,civilianEscapeCrossesDanger} from './breach-civilian-refuge.ts';

type ArmedPerson={id:string;p:Pt;heading:number;health:number;
 velocity:number;posture:'stand'|'crouch';side:'blue'|'red';
 lastShotAt?:number;aim?:number;weaponYaw?:number;
 secondarySwitch?:{active:string;desired:string;fraction:number};groundedPrimaryId?:number|null;};
export type CivilianSensoryWorld={
 noise:readonly AcousticEvent[];
 people:readonly ArmedPerson[];
 doors:readonly Door[];walls:readonly Segment[];windows:readonly WindowState[];
 canSee:(from:Pt,to:Pt)=>boolean;
 canReach:(from:Pt,to:Pt)=>boolean;
 routeTo?:(from:Pt,to:Pt)=>Pt[];
 isCrowded?:(p:Pt)=>boolean;
 individualRhythm?:boolean;
};
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const offAxis=(from:number,to:number)=>
 Math.atan2(Math.sin(to-from),Math.cos(to-from));
/** Persona differences tune thresholds and time, never hidden information. */
export function civilianBehaviorProfile(persona:CivilianActor['persona']){
 return persona==='startled'?
  {alert:.10,panic:.43,reaction:.35,recovery:12,decay:.016}:
  persona==='steady'?
  {alert:.14,panic:.56,reaction:.80,recovery:8,decay:.027}:
  {alert:.12,panic:.49,reaction:.60,recovery:10,decay:.020};
}
/** Stable individual differences layered on the existing civilian persona. */
export function individualCivilianBehaviorProfile(persona:CivilianActor['persona'],seed:number){
 const base=civilianBehaviorProfile(persona);
 let h=(seed^0x4adf3a51)>>>0;
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);h=(h^(h>>>16))>>>0;
 const t=h/4294967296,pace=.82+t*.36;
 return {...base,alert:base.alert*pace,panic:base.panic*pace,
  reaction:base.reaction*pace,recovery:base.recovery*pace,decay:base.decay/pace};
}
/** Explicitly lowered/unpresented hands are required; legacy sensory fixtures
 * without a weapon-hand state do not acquire a new reassurance capability. */
export function reassuringPresence(person:ArmedPerson):boolean{
 const hand=person.secondarySwitch;
 return person.side==='blue'&&person.health>0&&person.velocity<8&&(person.aim??0)<.2&&
  !!hand&&hand.fraction===0&&((hand.active==='holstered'&&hand.desired==='holstered')||
   (person.groundedPrimaryId!=null&&hand.active==='primary'&&hand.desired==='primary'));
}
/** Armed presence merits caution; audible or visually confirmed danger,
 * a muzzle aimed at the person, or a very close armed approach merits fear.
 * No AI intention or unseen faction target list is consulted. */
export function witnessedCivilianThreat(person:ArmedPerson,
 at:Pt,now:number):'none'|'caution'|'alarm'{
 const range=dist(person.p,at);
 const shot=person.lastShotAt!==undefined&&person.lastShotAt>=0&&
   now>=person.lastShotAt&&now-person.lastShotAt<=1.2;
 const aimed=(person.aim??0)>.62&&range<155&&
   Math.abs(offAxis(person.weaponYaw??person.heading,
     Math.atan2(at.y-person.p.y,at.x-person.p.x)))<.75;
 if(shot||aimed||(person.side==='blue'&&range<55&&!reassuringPresence(person)))return 'alarm';
 return person.side==='blue'?'caution':'none';
}
function setState(c:CivilianActor,state:CivilianState,now:number){
 setCivilianState(c,state,now);
}
function addEvidence(c:CivilianActor,id:string,at:number,
  kind:'orient'|'investigate'|'alarm'|'visual',
  point:Pt,estimateReliable:boolean){
 if(c.lastEvidenceId===id)return;
 c.lastEvidenceId=id;c.lastEvidenceAt=at;
 // A brief visual flinch belongs to an actually HEARD alarming event or a
 // newly CONFIRMED alarming sighting, not omniscient shooting knowledge.
 // Never re-trigger it each observer tick while staring at the same gun.
 if(kind==='alarm'||kind==='visual')c.lastFlinchAt=at;
 const strength=kind==='visual'?.78:
  kind==='alarm'?.72:kind==='investigate'?.31:.15;
 c.fear=Math.min(1,Math.max(c.fear,strength)+
   (kind==='orient'?.025:kind==='investigate'?.055:.09));
 // The estimate is observer-derived for audio, observed for confirmed sight.
 // This field is never exposed to the player's current-fog display.
 if(kind!=='orient'||estimateReliable)c.threatEstimate={...point};
}
/** The exact response admission rule, shared by the 60Hz phase owner.
 * Skipping construction of a sensory port between 120ms observation ticks
 * does not skip movement, evidence, or a due observer update. The negated
 * less-than intentionally preserves legacy behavior for unusual timestamps. */
export function civilianSenseDue(c:CivilianActor,now:number):boolean{
 return civilianCondition(c)!=='incapacitated'&&!(now-c.lastSenseAt<.12);
}
export function stepCivilianResponse(c:CivilianActor,now:number,dt:number,
  world:CivilianSensoryWorld):void{
 // Use a low-frequency observer tick; actor movement still runs at 60 Hz.
 if(!civilianSenseDue(c,now))return;
 const elapsed=Math.max(.12,dt,now-c.lastSenseAt);
 c.lastSenseAt=now;
 const profile=world.individualRhythm?individualCivilianBehaviorProfile(c.persona,c.appearanceSeed):civilianBehaviorProfile(c.persona);
 if(c.lastEvidenceAt>=0&&now-c.lastEvidenceAt>2)
  c.fear=Math.max(0,c.fear-elapsed*profile.decay);
 for(const noise of world.noise){
  const id=noise.id??Math.round(noise.time*1000);
  if(id<=c.lastNoiseId)continue;
  c.lastNoiseId=id;
  const heard=interpretSound(noise,c.id,c.p,
    world.doors,world.walls,world.windows);
  if(!heard)continue;
  const response=soundResponse(heard.kind,heard.intensity);
  if(response==='ignore')continue;
  addEvidence(c,'audio/'+id,heard.at,response==='alarm'?'alarm':
    response==='investigate'?'investigate':'orient',
    heard.estimate,false);
 }
 // Sight is physically confirmed; an armed person's nonviolent presence
 // and an actual threat produce distinct evidence classes.
 let sighted:{key:string;point:Pt;threat:'caution'|'alarm';range:number}|null=null;
 let calmPresence=false;
 for(const person of world.people){
  if(person.health<=0)continue;
  const threat=witnessedCivilianThreat(person,c.p,now);
  if(threat==='none'){
    c.visualProgress[person.id]=0;continue;
  }
  const range=dist(c.p,person.p);
  // Physical LOS and progressive recognition, not an 8.75 m blind horizon.
  // No target truth is used unless world.canSee confirms the sight line.
  const yaw=Math.atan2(person.p.y-c.p.y,person.p.x-c.p.x);
  const delta=offAxis(c.heading,yaw);
  // Nearby MOVING operators can register at the edge of peripheral
  // vision (never behind the head, behind a wall or at long range).
  // Recognition is deliberately slower than a direct look. Until the
  // existing visual-evidence threshold is met, no threat position is
  // stored and no head tracking/mission intel is gained.
  const direct=Math.abs(delta)<.96;
  const peripheral=!direct&&range<=64&&Math.abs(delta)<1.95&&
    person.velocity>8;
  const geometric=(direct||peripheral)&&world.canSee(c.p,person.p);
  const gain=geometric?visualGain(range,
    peripheral?Math.sign(delta)*.92:delta,person.velocity>10,
    person.posture==='crouch')*(peripheral?.38:1):0;
  c.visualProgress[person.id]=advanceSight(
    c.visualProgress[person.id]??0,elapsed,gain,geometric);
  // Retained acquisition memory is not a fresh sighting through a new wall.
  if(geometric&&confirmedSight(c.visualProgress[person.id])){
    if(threat==='caution'&&range<=64&&reassuringPresence(person))calmPresence=true;
    // Evaluate ALL physically confirmed sight lines before selecting the
    // civilian's attention target. A familiar armed operator at the front
    // of the array must not mask a simultaneous witnessed shooting/aiming
    // threat farther down it. Ties prefer proximity, then stable input order.
    if(!sighted||(threat==='alarm'&&sighted.threat!=='alarm')||
       (threat===sighted.threat&&range<sighted.range))
      sighted={key:person.id+'/'+threat,point:person.p,threat,range};
  }
 }
 if(sighted){
  const {key,point,threat}=sighted;
  if(c.lastVisualId!==key&&!(threat==='caution'&&calmPresence))
   addEvidence(c,'visual/'+key+'/'+Math.floor(now*60),
     now,threat==='alarm'?'visual':'investigate',point,true);
  else if(threat==='alarm'){
   c.fear=Math.max(c.fear,.72);
   c.lastEvidenceAt=now;
   c.threatEstimate={...point};
  }
 }
 c.lastVisualId=sighted?.key??null;
 // No new route, restraint or escort is authored by passive reassurance.
 // Use the existing observer cadence and confirmed sight; recent danger wins.
 if(calmPresence&&sighted?.threat!=='alarm'&&now-(c.lastFlinchAt??-100)>3&&
    now-c.lastHitAt>3&&!c.carriedById){
   c.fear=Math.max(0,c.fear-Math.min(elapsed,.25)*.18*(world.individualRhythm?profile.decay/civilianBehaviorProfile(c.persona).decay:1));
   if(civilianCondition(c)==='healthy'&&c.fear<.2&&now-c.stateSince>=1.25&&
      ['attentive','frozen','hiding','startled'].includes(c.state)&&!c.restrained){
    const holding=c.orderedDown;
    if(setCivilianState(c,'compliant',now)&&holding)c.orderedDown=true;
   }
 }
 // Injury is not blindness. Wounded people continue to perceive and
 // react with fear, but do not silently acquire a new locomotion task.
 if(c.state==='compliant'||c.state==='escorted'||c.restrained||c.orderedDown)return;
 if(civilianCondition(c)==='injured'){
  if(c.state!=='wounded')setState(c,'wounded',now);
  return;
 }
 if(c.state==='routine'&&c.fear>=profile.alert)
   setState(c,'attentive',now);
 if((c.state==='routine'||c.state==='attentive')&&
    c.fear>=profile.panic)setState(c,'startled',now);
 if(c.state==='startled'&&now-c.stateSince>=profile.reaction){
   // Seeded one-in-three startled people try a verified refuge;
   // the others freeze. A choice is made once per state transition.
   const frozen=c.persona==='startled'&&
     (c.appearanceSeed>>>3)%3!==0;
   const safe=frozen?null:chooseCivilianRefuge(c,world);
   c.lastRefugeRecheckAt=now;
   if(safe){
    c.goal={...safe.goal};c.nav=safe.path.map(p=>({...p}));
    c.dwellUntil=now;setState(c,'fleeing',now);
   }else{
    c.goal=null;c.nav=[];setState(c,'frozen',now);
   }
 }
 // New, ACTUALLY perceived danger can invalidate an older flee/hide/freeze
 // decision. A bounded cooldown prevents per-tick A* route requests.
 // No new evidence: preserve the original seeded decision and dwell.
 const freshThreat=c.lastEvidenceAt>=0&&
   c.lastEvidenceAt>c.stateSince+.10&&
   now-c.lastEvidenceAt<2.5&&
   c.fear>=profile.panic;
 const canReconsider=now-c.lastRefugeRecheckAt>=1.4;
 if(freshThreat&&canReconsider&&
    (c.state==='frozen'||c.state==='hiding'||c.state==='fleeing')){
   const unsafeGoal=c.state!=='fleeing'||!c.goal||!c.threatEstimate||
     dist(c.goal,c.threatEstimate)<=dist(c.p,c.threatEstimate)+15||
     civilianEscapeCrossesDanger(c);
   if(unsafeGoal){
    c.lastRefugeRecheckAt=now;
    const safe=chooseCivilianRefuge(c,world);
    if(safe){
      c.goal={...safe.goal};c.nav=safe.path.map(p=>({...p}));
      c.dwellUntil=now;setState(c,'fleeing',now);
    }else if(c.state==='fleeing'){
      // An obsolete escape route no longer outranks physically known danger.
      c.goal=null;c.nav=[];setState(c,'frozen',now);
    }
    // Hiding and freezing remain legitimate when no safe route is available.
   }
 }
 // Hysteresis and minimum dwell prevent chattering after a stale event.
 if(c.fear<.10&&c.lastEvidenceAt>=0&&
    now-c.lastEvidenceAt>profile.recovery&&
    now-c.stateSince>=1.25&&
    ['attentive','frozen','hiding'].includes(c.state)){
    c.goal=null;c.dwellUntil=now+(world.individualRhythm?profile.recovery/civilianBehaviorProfile(c.persona).recovery:1);
    setState(c,'routine',now);
 }
}
