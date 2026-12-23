/** Initial facing/readiness reflects actual furnished space. */
import type {Site} from '../breach-site.ts';
import type {EncounterActorSpec,EncounterPremise,EncounterActivity,EncounterReadiness} from './encounter-types.ts';
import {encounterRng,encounterSeed} from './encounter-rng.ts';
import {roomContainsPoint,roomBoundarySegments} from './room-footprint.ts';
import {pointToSegment,segmentsCross} from '../breach-core.ts';
import {isInspectableFixture,localFixtureObservation} from '../breach-ai-contextual-observation.ts';
import {assignEncounterRoutines} from './encounter-routines.ts';
const dist=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
const facing=(from:{x:number;y:number},to:{x:number;y:number},fallback:number)=>
 dist(from,to)>8?Math.atan2(to.y-from.y,to.x-from.x):fallback;
/** H7: quiet standing-rest variety uses the existing stationary activity
 * and pose authority. Run after route assignment; never discards a route,
 * consumes its RNG, creates a seat or task, or changes duty. */
export function varyQuietActivities(actors:readonly EncounterActorSpec[],seed:number,restWeights?:readonly number[]):EncounterActorSpec[]{
 const rng=encounterRng(seed,83);
 return actors.map((a,i)=>{
  const roll=rng();
  if(a.role!=='occupant'||a.activity!=='idle'||a.readiness!=='relaxed'||a.routine?.length)return a;
  return roll<(restWeights?.[i]??.22)?{...a,activity:'resting'}:a;
 });
}
/** Only activities with actual armed runtime behavior are generated here.
 * Unsupported work/talk/seat tasks remain a future contextual system. */
export function assignEncounterActivities(site:Site,actors:EncounterActorSpec[],
 premise:EncounterPremise,seed:number):EncounterActorSpec[]{
 const rng=encounterRng(seed,6);
 const prepared=premise==='defensive'||premise==='guarded';
 const alert=premise==='incident'||premise==='disturbance';
 return actors.map(a=>{
  const p=a.position;
  const room=site.rooms.find(r=>r.kind==='room'&&roomContainsPoint(r,p));
  const furniture=site.cover.filter(c=>c.fixture&&room&&
    roomContainsPoint(room,c))
   .sort((b,c)=>dist(p,b)-dist(p,c));
  const near=furniture.find(x=>dist(p,x)<90);
  // A nearby object may orient a neutral idle pose, but is not evidence
  // that the armed actor can physically work, sit or operate the fixture.
  // An observation post faces a real nearby opening, never the nearest
  // unrelated facade/door across an unseen wing of the generated building.
  const local=(q:{x:number;y:number})=>!!room&&(room.polygon?
    roomContainsPoint(room,q)||roomBoundarySegments(room).some(edge=>pointToSegment(q,edge)<=7):
    q.x>=room.x-7&&q.y>=room.y-7&&q.x<=room.x+room.w+7&&q.y<=room.y+room.h+7);
  const closeDoor=site.doors.map(d=>({
    x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2
  })).filter(q=>local(q)&&dist(p,q)<155)
    .sort((u,v)=>dist(p,u)-dist(p,v))[0];
  const closeWindow=site.windows?.filter(w=>!w.interior&&
    local(w)&&dist(p,w)<155)
    .sort((u,v)=>dist(p,u)-dist(p,v))[0];
  const observation=(preferWindow:boolean)=>preferWindow?
    closeWindow??closeDoor:closeDoor??closeWindow;
  let activity:EncounterActivity='idle';
  let readiness:EncounterReadiness=prepared?'prepared':alert?'suspicious':'relaxed';
  let heading=a.heading;
  if(a.role==='patrol'){
   activity='patrolling';readiness=prepared?'prepared':'attentive';
  }else if(a.role==='sentry'||a.role==='lookout'){
   activity='watching';readiness=prepared?'prepared':'attentive';
   const post=observation(a.role==='lookout');
   if(post)heading=facing(p,post,heading);
  }else if(a.role==='investigator'||a.role==='reserve'||a.role==='leader'){
   // Investigators are wary of their OWN site; reserves and leaders anchor
   // security positions without acquiring unexplored operator coordinates.
   activity='watching';
   readiness=prepared?'prepared':
     a.role==='investigator'||alert?'suspicious':'attentive';
   const post=observation(false);
   if(post)heading=facing(p,post,heading);
  }else{
   // Only real observation of a nearby fixture is represented. No
   // fictitious working tools, seating, or conversations are generated.
   activity='idle';
   // A building prepared for danger does not make every occupant a
   // dedicated observation post. Only assigned guards/reserves retain
   // the highest pre-contact readiness; ordinary people are alert but
   // not already committed to an imagined opponent.
   if(prepared)readiness='alerted';
   if(premise==='hideout')readiness=rng()<.25?'relaxed':'attentive';
   if(near){
    heading=facing(p,near,heading);
    if(readiness==='relaxed'&&
      isInspectableFixture(near.fixture)&&
      rng()<.55)activity='inspecting';
   }
  }
  return {...a,activity,readiness,heading};
 });
}

/** Only quiet ordinary stationary people are eligible. Existing routes,
 * roles, prepared characters and incident-specific assignments take priority. */
function ordinaryAmbient(a:EncounterActorSpec):boolean{
 return a.role==='occupant'&&(a.readiness==='relaxed'||a.readiness==='unaware'||a.readiness==='attentive')&&
  (a.activity==='idle'||a.activity==='inspecting');
}
function quietOccupant(a:EncounterActorSpec):boolean{
 return ordinaryAmbient(a)&&!a.routine?.length;
}
function conversationReach(site:Site,a:EncounterActorSpec,b:EncounterActorSpec):boolean{
 const span=dist(a.position,b.position);
 if(span<28||span>90||a.groupId!==b.groupId)return false;
 const room=site.rooms.find(r=>r.kind==='room'&&roomContainsPoint(r,a.position)&&roomContainsPoint(r,b.position));
 if(!room||site.walls.some(w=>segmentsCross({a:a.position,b:b.position},w)))return false;
 // Noninteractive social space must actually be unobstructed. A bounded
 // set of samples suffices for this small, local generation-only check.
 for(let i=1;i<12;i++){
  const t=i/12,p={x:a.position.x+(b.position.x-a.position.x)*t,y:a.position.y+(b.position.y-a.position.y)*t};
  if(!roomContainsPoint(room,p)||site.cover.some(c=>Math.abs(p.x-c.x)<c.w/2+2&&Math.abs(p.y-c.y)<c.h/2+2))return false;
 }
 return true;
}

/** AI5: one generation-only ambient mix, derived from the actual room
 * program and existing premise. These are presentation/activity weights,
 * never roles, readiness, capability, or a runtime decision authority. */
type QuietMix={rest:number;social:number;inspect:number;walk:number};
const neutralMix:QuietMix={rest:.22,social:.65,inspect:.58,walk:.94};
const restRooms=new Set(['bedroom','guest','studio','waiting']);
const socialRooms=new Set(['living','dining','lobby','reception','breakroom']);
const fixtureRooms=new Set(['kitchen','study','office','cubicles','sales','checkout',
 'workshop','bay','storage','stockroom','parts','loading','control','equipment',
 'maintenance','laundry','supply','exam','treatment','pantry','service']);
function quietMix(site:Site,a:EncounterActorSpec,premise?:EncounterPremise):QuietMix{
 const room=site.rooms.find(r=>r.kind==='room'&&roomContainsPoint(r,a.position));
 if(!room)return neutralMix;
 const purpose=room.purpose??'';
 let mix:QuietMix=restRooms.has(purpose)?{rest:.5,social:.20,inspect:.30,walk:.60}:
  socialRooms.has(purpose)?{rest:.12,social:.85,inspect:.42,walk:.92}:
  fixtureRooms.has(purpose)?{rest:.09,social:.32,inspect:.76,walk:.96}:
  site.archetype==='motel'?{rest:.35,social:.35,inspect:.43,walk:.72}:neutralMix;
 // A quiet/after-hours site has fewer ordinary errands. A busy site
 // supports a more lively mix, but never creates more people.
 if(premise==='after-hours'||premise==='vacant'||site.identity?.activity==='quiet')
  mix={...mix,rest:Math.min(.68,mix.rest+.12),social:mix.social*.6,walk:Math.max(mix.inspect,mix.walk-.13)};
 else if(site.identity?.activity==='busy'&&premise==='routine')
  mix={...mix,rest:mix.rest*.65,social:Math.min(.90,mix.social+.10),walk:Math.min(.98,mix.walk+.05)};
 return mix;
}

/** AI2 post-pass: independent authored quiet activities, downstream of
 * existing role and routine generation. No original draw or route changes. */
export function assignModernQuietLife(site:Site,actors:readonly EncounterActorSpec[],seed:number,premise?:EncounterPremise):EncounterActorSpec[]{
 const mixes=actors.map(a=>quietMix(site,a,premise));
 const result=varyQuietActivities(actors,seed,mixes.map(m=>m.rest)),rng=encounterRng(seed,1091);
 for(let i=0;i<result.length;i++){
  const a=result[i];if(!ordinaryAmbient(a)||a.activity!=='idle'||rng()>mixes[i].social)continue;
  let partner=-1,nearest=Infinity;
  for(let j=i+1;j<result.length;j++){
   const b=result[j];
   if(!ordinaryAmbient(b)||b.activity!=='idle'||!conversationReach(site,a,b))continue;
   const distance=dist(a.position,b.position);
   if(distance<nearest){nearest=distance;partner=j;}
  }
  if(partner<0)continue;
  const b=result[partner];
  result[i]={...a,activity:'talking',conversationPeerId:b.id,heading:facing(a.position,b.position,a.heading)};
  result[partner]={...b,activity:'talking',conversationPeerId:a.id,heading:facing(b.position,a.position,b.heading)};
 }
 return result.map((a,i)=>{
  if(!quietOccupant(a))return a;
  const roll=rng(),fixture=localFixtureObservation(a.position,site.cover,site.rooms,true),attentive=a.readiness==='attentive';
  // Actual furnishings first. If no route is available the person can
  // still stand and inspect the real nearby object.
  const mix=mixes[i],inspect=attentive?mix.inspect*.72:mix.inspect;
  if(fixture&&roll<inspect){
   const inspecting={...a,activity:'inspecting' as const,heading:facing(a.position,fixture,a.heading)};
   return assignEncounterRoutines(site,[inspecting],encounterSeed(seed,1200+i),
    {livingNpc:true,ambientVariety:true,quietLife:true})[0];
  }
  // A short local walk uses the existing fully sampled routine validator;
  // a blocked or tiny room simply remains occupied and stationary.
  if(roll<(attentive?mix.walk*.90:mix.walk)){
   const walking=assignEncounterRoutines(site,[{...a,activity:'idle'}],encounterSeed(seed,1400+i),
    {livingNpc:true,ambientVariety:true,quietLife:true})[0];
   if(walking.routine?.length)return walking;
  }
  if(a.activity==='inspecting'&&fixture)return a;
  return !attentive&&roll<mix.walk?{...a,activity:'resting'}:{...a,activity:'idle'};
 });
}
