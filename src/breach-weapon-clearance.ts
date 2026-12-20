/** Continuous, deterministic clearance of the actual rigid gun.
 * Approach distance starts fitting the weapon BEFORE the muzzle touches a
 * wall. Live rendering and shot-time ballistics consume this same result.
 * Never moves the operator, changes a path or teleports muzzle geometry. */
import {COVER,WALLS,type Door,type Obstacle,type Segment,
  type Pt} from './breach-core.ts';
import {teammateAheadForHandling} from './breach-handling-context.ts';
import {assessFireLane,assessFriendlyLane,type FireBlock} from './breach-fire-safety.ts';
import {combatCostDiagnosticsEnabled,combatCostCounts}
 from './breach-combat-cost-counters.ts';
import {hasShoulderStock} from './breach-weapon-presentation.ts';
import {DISPLAY_LATERAL_CLEARANCE,handlingPose,type Handling,type ShortRoute} from './breach-weapon-pose.ts';
import {muzzleAtShot,sampleWeaponSpan,type MuzzleInput,type MuzzleSample,type WeaponSpanSample}
  from './breach-muzzle.ts';
import {hitsReadyOverhead,readyDoorLintel,type ReadyOverhead} from './breach-clearance-overhead.ts';
import {weaponHandlingModifiers} from './equipment-weapon-handling.ts';
import type {DisplayClearanceGeometry} from './breach-display-clearance-geometry.ts';
type CoverRestClearance={lift:number;pullback:number;side:number};
export type ClearanceResult={
  obstruction:boolean;blocked:boolean;retraction:number;
  /** 0..1 wall-proximity-driven rifle fold: same as visible short-stock. */
  compression:number;
  /** True receiver/shoulder accommodation, shared with rendered grip fit. */
  shoulderPullback?:number;shoulderOffset?:number;
  blocker:FireBlock;muzzle:MuzzleSample;
  /** First nearby obstacle that motivated an accommodation, even if fit clears. */
  encountered?:FireBlock;
  /** Carry and underarm source shared with the exact visual fit. */
  carryOverride?:Handling;shortFrom?:Handling;shortRoute?:ShortRoute;
  /** Deterministic blend from the requested carry to its clear alternative. */
  carryBlend?:number;carryFrom?:Handling;progressiveReady?:boolean;
  visualCompact?:boolean;pistolCompact?:number;
  verticalBlock?:'floor'|'overhead';
  /** This display sample can preserve both grips on an acquired top. */
  coverRest?:true;
};
/** Lead distance gives the elbows room to fold before contact; the rear
 * margin finishes compression when the free muzzle would penetrate. */
// Physical hard-block timing must not be relaxed just for visual doorway
// grace: too-short anticipation can allow an impossible tight corridor.
export const SHORT_STOCK_APPROACH_LEAD=14;
export const SHORT_STOCK_REAR_MARGIN=7;
const MAX_LEGACY_RETRACTION=3.4;
// Keep the rear landmark and arm-fit metadata local to the solver.
function tip({x,y,z,yaw,pitch,ejection}:WeaponSpanSample):MuzzleSample{
  return ejection?{x,y,z,yaw,pitch,ejection}:{x,y,z,yaw,pitch};
}
const NONE:readonly never[]=[];
const LEGACY_DISPLAY_INTENTS:readonly string[]=['squeeze','run','traverse','reload','treat'];
const LEFT_FIRST=[-1.6,1.6,-3.2,3.2] as const;
const RIGHT_FIRST=[1.6,-1.6,3.2,-3.2] as const;
const STOCK_ROUTES=['under','over'] as const;
const UNDER_ROUTE=['under'] as const;
const READY_TILTS=['high','low'] as const;
const LOW_FIRST=['low','high'] as const;
const BLOCKED_TILTS=[1,.83,.62,.4] as const;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
/** Search the first blocker along the ACTUAL direction of the ready barrel,
 * including closed door leaves and height-aware furniture. This is bounded:
 * one long probe, five distance refinements only when something is near.
 * No per-frame state or unrecorded smoothing (replay seek stays pure).
 */
export function weaponClearance(input:MuzzleInput,
  doors:readonly Door[],cover:readonly Obstacle[]=COVER,
  walls:readonly Segment[]=WALLS,
  friends:readonly Pt[]=[],
  policy?:{readonly requested:Handling;readonly displayFree?:boolean;readonly displayCornerFit?:boolean;readonly previousShortRoute?:ShortRoute;readonly previousReady?:'high'|'low';readonly overhead?:readonly ReadyOverhead[];readonly displayGeometry?:DisplayClearanceGeometry;readonly coverRest?:CoverRestClearance}):ClearanceResult{
  if(combatCostDiagnosticsEnabled)combatCostCounts.clearanceCalls++;
  if(policy?.displayFree&&!LEGACY_DISPLAY_INTENTS.includes(input.handlingIntent??'')){
    const display=displayClearance(input,policy.requested,doors,cover,walls,friends,policy.overhead??NONE,policy.previousShortRoute,policy.previousReady,policy.coverRest,policy.displayGeometry,policy.displayCornerFit);
    if(display)return display;
  }
  // Handgun has no folding rifle stock. Its muzzle and sleeve clearance
  // must be checked against the SAME world obstacles and teammate volumes
  // before the ordinary shared shot/impact resolver can fire.
  if(input.secondaryWeapon){
    const muzzle=muzzleAtShot(input);
    const from:Pt={x:input.x,y:input.z};
    const to:Pt={x:muzzle.x,y:muzzle.z};
    const blocker=assessFireLane(from,muzzle.y,to,muzzle.y,
      cover,walls,doors,friends,'weapon').blocker;
    return {obstruction:blocker!=='clear',blocked:blocker!=='clear',
      compression:0,retraction:0,blocker,muzzle};
  }
  const from:Pt={x:input.x,y:input.z};
  const passiveWatch=input.handlingIntent==='look'&&input.threatRange==null;
  const check=(sample:WeaponSpanSample,tip:Pt={x:sample.x,y:sample.z},height=sample.y):FireBlock=>{
    if(combatCostDiagnosticsEnabled)combatCostCounts.clearanceProbes++;
    // A line from the actor center to the muzzle cuts across the jamb on
    // oblique door approaches even when the stock and barrel are clear.
    const rear=sample.rear;
    const architecture=assessFireLane(rear?{x:rear.x,y:rear.z}:from,
      rear?.y??height,tip,height,cover,walls,doors,NONE,'weapon').blocker;
    if(architecture!=='clear')return architecture;
    // In passive WATCH, nearby low furniture beside the stock cannot
    // intersect an imaginary second weapon anchored in the actor's hips.
    // Keep the existing envelope for actual shots and for all teammates.
    return assessFireLane(from,height,tip,height,passiveWatch?NONE:cover,
      NONE,NONE,friends,'weapon').blocker;
  };
  const squeezing=input.handlingIntent==='squeeze';
  const base={...input,visualCompact:false,pistolCompact:undefined,obstruction:false,clearanceRetraction:0,shortCompression:undefined,
    carryOverride:policy?.requested??input.carryOverride,
    shortRoute:squeezing?'under' as const:undefined};
  const ready=sampleWeaponSpan(base);
  // Do not route a live shot around an ally standing between the
  // operator and the original muzzle. Physical shot checks still run
  // independently for every candidate and the dispersed trajectory.
  if(input.threatRange!=null&&friends.length&&assessFireLane(from,ready.y,
     {x:ready.x,y:ready.z},ready.y,NONE,NONE,NONE,friends,'weapon').blocker==='friendly')
    return {obstruction:false,blocked:true,compression:0,retraction:0,
      blocker:'friendly',muzzle:tip(ready)};
  const rear=ready.rear??{x:input.x,y:ready.y,z:input.z};
  const bore=Math.hypot(ready.x-rear.x,ready.z-rear.z);
  if(bore<.001)return {obstruction:false,blocked:false,
    compression:0,retraction:0,blocker:'clear',muzzle:tip(ready)};
  const dx=(ready.x-rear.x)/bore,dy=(ready.z-rear.z)/bore;
  const rise=(ready.y-rear.y)/bore;
  const approachLead=input.weaponConfiguration?.build?
    weaponHandlingModifiers(input.weaponConfiguration).clearanceLead:
    SHORT_STOCK_APPROACH_LEAD;
  const horizon=bore+approachLead;
  const at=(d:number):Pt=>({x:rear.x+dx*d,y:rear.z+dy*d});
  const farther=(d:number)=>check(ready,at(d),rear.y+rise*d);
  if(farther(horizon)==='clear')
    return {obstruction:false,blocked:false,compression:0,
      retraction:0,blocker:'clear',muzzle:tip(ready),shortRoute:base.shortRoute};
  // Bracket the first obstructing point along the rigid barrel axis.
  // A constant 5 refinements keeps expensive material tests bounded.
  let low=0,high=horizon;
  for(let i=0;i<5;i++){
    const middle=(low+high)*.5;
    if(farther(middle)==='clear')low=middle;
    else high=middle;
  }
  const distanceToObstacle=high;
  const encountered=farther(high);
  const start=horizon;
  const total=approachLead+SHORT_STOCK_REAR_MARGIN;
  const proximity=clamp((start-distanceToObstacle)/total);
  // A very far contact inside the approximation tolerance is not a pose
  // change. Once contact approaches, progress changes continuously rather
  // than jumping from one discrete 1.15-unit slide to another.
  if(proximity<=.001&&!squeezing)
    return {obstruction:false,blocked:false,compression:0,
      retraction:0,blocker:'clear',muzzle:tip(ready)};
  // Preserve an actually aimed weapon first. Nearby geometry asks the
  // shooter to bring the whole gun back a couple of units before lowering
  // the muzzle or folding fully underarm. This is the SAME rigid transform
  // used by the rendered stock, both hands and the shot-time barrel.
  const engaged=input.threatRange!=null&&input.aim>=.20;
  const retracted=(mode:Handling|undefined,pullback:number)=>{
    const muzzle=sampleWeaponSpan({...base,carryOverride:mode??policy?.requested,shoulderPullback:pullback});
    return {muzzle,blocker:check(muzzle)};
  };
  const pullbackSteps=[0,.8,1.6,2.4,3.2];
  const shoulderOptions:readonly (Handling|undefined)[]=engaged?
    [undefined,'point','ready']:[undefined];
  if(!squeezing)for(const carry of shoulderOptions){
    for(const back of pullbackSteps){
      const attempt=retracted(carry,back);
      if(attempt.blocker!=='clear')continue;
      // The leading horizon motivates a *small* anticipatory adjustment
      // rather than a full short-stock even before physical collision.
      const desired=Math.min(3.2,Math.max(back,proximity*2.2));
      const settled=retracted(carry,desired);
      const chosen=settled.blocker==='clear'?
        {muzzle:settled.muzzle,back:desired}:
        {muzzle:attempt.muzzle,back};
      return {obstruction:false,blocked:false,compression:0,
        retraction:0,blocker:'clear',muzzle:tip(chosen.muzzle),
        shoulderPullback:chosen.back,carryOverride:carry,encountered};
    }
  }
  // Preserve the requested source until both usable stock routes fail.
  const source=policy?.requested??handlingPose({aim:input.aim,moving:Math.min(1,input.velocity/72),
    obstruction:false,friendlyNear:!!input.friendlyNear,
    friendlyAhead:input.friendlyAhead,intent:input.handlingIntent,
    threatRange:input.threatRange,weapon:input.weapon});
  // Probe the lower route first, then lift the butt above the shoulder
  // when furniture, a jamb or arm reach rules it out. A folded/absent
  // stock never needs an over-shoulder seat.
  const startFold=squeezing?1:Math.max(.38,engaged?proximity*.52:(proximity-.30)/.70);
  const shortFrom:Handling=engaged?'point':source==='short'?'low':source;
  const folded=(shortRoute:ShortRoute,compression:number):ClearanceResult&{muzzle:WeaponSpanSample}=>{
    const muzzle=sampleWeaponSpan({...input,obstruction:true,
      carryOverride:'short',shortFrom,shortRoute,shoulderPullback:0,
      shortCompression:compression,clearanceRetraction:0});
    const blocker=check(muzzle);
    return {obstruction:true,blocked:blocker!=='clear',compression,
      retraction:compression*MAX_LEGACY_RETRACTION,blocker,muzzle,encountered,
      carryOverride:'short',shortFrom,shortRoute};
  };
  const routes:readonly ShortRoute[]=hasShoulderStock(input.weaponConfiguration)?
    ['under','over']:['under'];
  let fallback:ClearanceResult|undefined;
  const usable=(result:{blocked:boolean;muzzle:WeaponSpanSample})=>!result.blocked&&result.muzzle.twoHanded;
  for(const route of routes){
    const initial=folded(route,startFold);
    if(usable(initial))return {...initial,muzzle:tip(initial.muzzle)};
    let best=startFold===1?initial:folded(route,1);
    fallback??=best;
    if(!usable(best))continue;
    let min=startFold,max=1;
    for(let i=0;i<5;i++){
      const mid=(min+max)/2,attempt=folded(route,mid);
      if(usable(attempt)){max=mid;best=attempt;}else min=mid;
    }
    return {...best,muzzle:tip(best.muzzle)};
  }
  if(input.threatRange==null&&source!=='short'&&!(input.handlingIntent===undefined&&input.aim>=.20)&&
     !['run','traverse','reload','treat'].includes(input.handlingIntent??'')){
    for(const blend of [.33,.67,1]){
      for(const carry of encountered==='door'||input.handlingIntent==='stack'||input.handlingIntent==='door'?READY_TILTS:LOW_FIRST){
        if(carry===source)continue;
        const muzzle=sampleWeaponSpan({...base,carryOverride:carry,carryFrom:source,carryBlend:blend,shoulderPullback:0});
        if(muzzle.twoHanded&&check(muzzle)==='clear')return {obstruction:false,
          blocked:false,compression:0,retraction:0,blocker:'clear',muzzle:tip(muzzle),
          carryOverride:carry,carryBlend:blend,carryFrom:source,encountered};
      }
    }
  }
  // We reached the fallback only when no candidate could hold both
  // required contacts. A clear barrel alone is not a valid shooting pose.
  return {...fallback!,blocked:true,blocker:fallback!.blocked?fallback!.blocker:encountered,
    muzzle:tip(fallback!.muzzle)};
}

// Presentation candidates reuse the same weapon landmarks and fit as the rig.
// No candidate alters actor position, aim intent, or fixed-tick shot clearance.
function displayClearance(input:MuzzleInput,requested:Handling,doors:readonly Door[],
 cover:readonly Obstacle[],walls:readonly Segment[],friends:readonly Pt[],
 overhead:readonly ReadyOverhead[],previousShortRoute?:ShortRoute,previousReady?:'high'|'low',rest?:CoverRestClearance,geometry?:DisplayClearanceGeometry,cornerFit=false):ClearanceResult|undefined{
 const preserveActive=input.threatRange!=null||input.aim>=.20;
 if(preserveActive&&!friends.length&&!rest)return undefined;
 const stackSource=requested==='high'&&input.handlingIntent==='stack'&&input.friendlyAhead;
 const source=requested==='short'||stackSource?'ready':requested;
 const side=input.shoulderOffset??0;
 const base={...input,obstruction:false,clearanceRetraction:0,shoulderPullback:0,
   shortCompression:undefined,shortRoute:undefined,carryBlend:undefined,carryFrom:undefined,progressiveReady:false};
 const fit=(patch:Partial<MuzzleInput>)=>sampleWeaponSpan({...base,...patch},true,true,cornerFit);
 const foot={x:input.x,y:input.z};
 const rearOf=(s:WeaponSpanSample)=>s.rear??{x:foot.x,y:s.y,z:foot.y};
 type DisplayBlock=FireBlock|'floor'|'overhead';
 const verticalOf=(b:DisplayBlock)=>b==='floor'||b==='overhead'?b:undefined;
 const materialOf=(b:DisplayBlock):FireBlock=>b==='floor'||b==='overhead'?'cover':b;
 const architecture=(from:Pt,fromY:number,to:Pt,toY:number,includeCover=true)=>
   geometry?geometry.blocker(from,fromY,to,toY,includeCover):
    assessFireLane(from,fromY,to,toY,includeCover?cover:NONE,walls,doors,NONE,'weapon').blocker;
 const world=(s:WeaponSpanSample):DisplayBlock=>{
   const rear=rearOf(s),from={x:rear.x,y:rear.z};
   // The pistol's physical span begins at the held grip; also guard
   // the reach from the actor to that grip, as in the dedicated pistol check.
   if(input.secondaryWeapon){
     const reach=architecture(foot,rear.y,from,rear.y);
     if(reach!=='clear')return reach;
   }
   for(let i=-1;i<(s.grips?.length??0);i++){
     const end=i===-1?s:s.grips![i];
     if(combatCostDiagnosticsEnabled)combatCostCounts.clearanceProbes++;
     const to={x:end.x,y:end.z};
     if(Math.min(rear.y,end.y)<.85)return 'floor';
     if(overhead.some(solid=>hitsReadyOverhead(from,rear.y,to,end.y,solid))||
       Math.max(rear.y,end.y)>49&&(geometry?geometry.hitsLintel(from,rear.y,to,end.y):doors.some(door=>{
        const lintel=readyDoorLintel(door);
        return lintel!==null&&hitsReadyOverhead(from,rear.y,to,end.y,lintel);
       })))return 'overhead';
     const block=architecture(from,rear.y,to,end.y);
     if(block!=='clear')return block;
   }
   return 'clear';
 };
 const person=(s:WeaponSpanSample):boolean=>{
   if(!friends.length)return false;
   const rear=rearOf(s);
   const from={x:rear.x,y:rear.z},to={x:s.x,y:s.z};
   // A short presentation-only buffer beyond the tip triggers courtesy
   // before contact, independent of which material hit was reported first.
   const lead=7;
   const ahead={x:s.x+Math.cos(s.yaw)*Math.cos(s.pitch)*lead,
                y:s.z+Math.sin(s.yaw)*Math.cos(s.pitch)*lead};
   return assessFriendlyLane(from,rear.y,to,s.y,friends).blocker==='friendly'||
     assessFriendlyLane(to,s.y,ahead,s.y+Math.sin(s.pitch)*lead,friends).blocker==='friendly'||
     !!s.grips?.some(grip=>assessFriendlyLane(from,rear.y,{x:grip.x,y:grip.z},grip.y,friends).blocker==='friendly');
 };
 const valid=(s:WeaponSpanSample)=>s.twoHanded!==false;
 const result=(s:WeaponSpanSample,extra:Partial<ClearanceResult>={}):ClearanceResult=>({
   obstruction:false,blocked:false,retraction:0,compression:0,blocker:'clear',muzzle:tip(s),...extra
 });
 const ready=fit({carryOverride:source});
 const basePlacement=source===requested?{}:{carryOverride:source};
 const lateral=()=> (side>0?LEFT_FIRST:RIGHT_FIRST)
   .map(offset=>Math.max(-3.2,Math.min(3.2,side+offset)))
   .filter((offset,index,all)=>offset!==side&&all.indexOf(offset)===index);
 // Spend two extra probes only after the old offsets fail. Keep the
 // preferred side order and do not widen the world or people collision tests.
 const outerLateral=()=>cornerFit?(side>0?[-DISPLAY_LATERAL_CLEARANCE,DISPLAY_LATERAL_CLEARANCE]:
   [DISPLAY_LATERAL_CLEARANCE,-DISPLAY_LATERAL_CLEARANCE]):NONE;
 const courtesySource=input.friendlyAhead&&source==='low'?fit({carryOverride:'ready'}):ready;
 const clear=(s:WeaponSpanSample)=>valid(s)&&world(s)==='clear'&&!person(s);
 const armsReach=(sample:WeaponSpanSample)=>{
   if(!sample.grips||!walls.length&&!doors.length)return true;
   // A tilt cannot solve a wall by putting both contacts past the wall
   // while the actor's arms remain on this side.
   const cos=Math.cos(input.heading),sin=Math.sin(input.heading);
   return sample.grips.every((hand,i)=>{
     const side=i===0?7:-7;
     const shoulder={x:foot.x+cos-side*sin,y:foot.y+sin+side*cos};
     return architecture(shoulder,hand.y,{x:hand.x,y:hand.z},hand.y,false)==='clear';
   });
 };
 if(rest){
   const supported=fit({carryOverride:requested,coverRestGrip:true,
    shoulderOffset:rest.side,shoulderPullback:rest.pullback,coverRestLift:rest.lift});
   if(clear(supported)&&armsReach(supported))return result(supported,{coverRest:true});
   if(preserveActive&&!friends.length)return undefined;
 }
 // Find the first useful sample, then refine within its bracket. A
 // coarse outside-to-inside scan also catches clear intermediate fits
 // when the deepest tuck would lose the support hand.
 type Candidate={sample:WeaponSpanSample;amount:number};
 const firstClear=(at:(amount:number)=>WeaponSpanSample,min:number,max:number,steps:number,accept=clear):Candidate|undefined=>{
   let lo=min;
   for(let i=1;i<=steps;i++){
     let hi=min+(max-min)*i/steps;
     let sample=at(hi);
     if(!accept(sample)){lo=hi;continue;}
     for(let step=0;step<6;step++){
       const mid=(lo+hi)*.5,probe=at(mid);
       if(accept(probe)){hi=mid;sample=probe;}else lo=mid;
     }
     return {sample,amount:hi};
   }
 };
 // Compare only candidates that clear the modeled area, hold both
 // real contacts, and solve both elbows without crossing the corridor.
 // Keep a small explicit switching threshold in normalized compression/
 // arm-discomfort units. History is only a hint, never a validity override.
 const routes:readonly ShortRoute[]=input.secondaryWeapon?NONE:
   hasShoulderStock(input.weaponConfiguration)?STOCK_ROUTES:UNDER_ROUTE;
 const fold=(route:ShortRoute,amount:number,back:number)=>fit({
   carryOverride:'short',shortFrom:source,shortRoute:route,visualCompact:true,
   shortCompression:amount,shoulderPullback:back
 });
 const compactClear=(s:WeaponSpanSample)=>world(s)==='clear'&&!person(s)&&armsReach(s)&&s.compactCost?.()!==undefined;
 const findCompact=(back:number)=>{
   let best:{choice:Candidate;route:ShortRoute;cost:number}|undefined;
   let current:typeof best;
   const choose=(a:NonNullable<typeof best>,b:NonNullable<typeof best>,margin:number)=>a.cost+margin<b.cost;
   for(const route of routes){
     const choice=firstClear(amount=>fold(route,amount,back),0,1,12,compactClear);
     if(!choice)continue;
     const cost=choice.amount+(choice.sample.compactCost?.()??0)*.11;
     const candidate={choice,route,cost};
     if(route===previousShortRoute)current=candidate;
     if(!best||choose(candidate,best,.14))best=candidate;
   }
   return current&&best&&!choose(best,current,.17)?current:best;
 };
 const compactResult=(c:NonNullable<ReturnType<typeof findCompact>>,back:number,extra:Partial<ClearanceResult>)=>
   result(c.choice.sample,{obstruction:true,carryOverride:'short',shortFrom:source,
     shortRoute:c.route,compression:c.choice.amount,shoulderPullback:back,visualCompact:true,...extra});
 const tilt=(carry:'high'|'low',amount:number)=>fit({carryOverride:carry,
   carryFrom:source,carryBlend:amount,progressiveReady:true});
 const findTilt=(carry:'high'|'low')=>firstClear(amount=>tilt(carry,amount),0,1,8,s=>clear(s)&&armsReach(s));
 const tiltResult=(carry:'high'|'low',choice:Candidate,extra:Partial<ClearanceResult>)=>
   result(choice.sample,{carryOverride:carry,carryBlend:choice.amount,carryFrom:source,
     progressiveReady:true,...extra});
 const crossesPerson=person(courtesySource);
 // A close character directly ahead already warrants a readable raised
 // silhouette in passive poses, even just beyond the short tip buffer.
 // Do not infer this from unrelated nearby actors or override active aim.
 const following=cornerFit&&!preserveActive&&input.friendlyAhead&&
   teammateAheadForHandling(foot,input.weaponYaw,friends);
 const blocked={blocked:true,blocker:'friendly' as const,encountered:'friendly' as const};
 if(following){
   const amount=.62; // ordinary raised endpoint, not the steep extra range
   const raised=tilt('high',amount);
   if(clear(raised)&&armsReach(raised))return tiltResult('high',{sample:raised,amount},blocked);
 }
 if(crossesPerson){
   const high=findTilt('high');
   if(high)return tiltResult('high',high,blocked);
   if(!input.secondaryWeapon)for(const offset of lateral()){
     const shifted=fit({carryOverride:source,shoulderOffset:offset});
     if(clear(shifted))return result(shifted,{...blocked,shoulderOffset:offset});
   }
   if(!input.secondaryWeapon)for(const offset of outerLateral()){
     const shifted=fit({carryOverride:source,shoulderOffset:offset});
     if(clear(shifted)&&armsReach(shifted))return result(shifted,{...blocked,shoulderOffset:offset});
   }
   const low=findTilt('low');
   if(low)return tiltResult('low',low,blocked);
   // If no safe silhouette exists, publish the least-conflicting blocked
   // pose, not a larger raise into a header or nearby person.
   for(const carry of READY_TILTS)for(const amount of BLOCKED_TILTS){
     const sample=tilt(carry,amount);
     if(valid(sample)&&world(sample)==='clear'&&armsReach(sample))return tiltResult(carry,{sample,amount},blocked);
   }
   const compact=findCompact(0);
   if(compact)return compactResult(compact,0,blocked);
   return result(ready,{...basePlacement,...blocked});
 }
 if(preserveActive)return undefined;
 const obstruction=world(ready);
 if(obstruction==='clear')return result(ready,basePlacement);
 const encountered=materialOf(obstruction),verticalBlock=verticalOf(obstruction);
 const why={encountered,verticalBlock};
 if(!input.secondaryWeapon)for(const offset of lateral()){
   const shifted=fit({carryOverride:source,shoulderOffset:offset});
   if(clear(shifted))return result(shifted,{...basePlacement,shoulderOffset:offset,...why});
 }
 const pull=(amount:number)=>fit({carryOverride:source,shoulderPullback:amount});
 const pulled=input.secondaryWeapon?undefined:firstClear(pull,0,3.2,4);
 if(pulled)return result(pulled.sample,{...basePlacement,shoulderPullback:pulled.amount,...why});
 // At a corner, shifting aside can clear the jamb but still leave the tip
 // against the return. Try the two small adjustments together before a
 // tuck. Keep this in the display fit; it never grants shot clearance.
 if(cornerFit&&!input.secondaryWeapon&&source==='ready'&&(obstruction==='wall'||obstruction==='door')){
   const offsets=lateral();
   for(const back of [1.6,3.2])for(const offset of offsets){
     const shifted=fit({carryOverride:source,shoulderOffset:offset,shoulderPullback:back});
     if(clear(shifted)&&armsReach(shifted))return result(shifted,{
       ...basePlacement,shoulderOffset:offset,shoulderPullback:back,...why
     });
   }
 }
 if(cornerFit&&!input.secondaryWeapon&&(obstruction==='wall'||obstruction==='door'||obstruction==='cover')){
   for(const back of [0,1.6,3.2])for(const offset of outerLateral()){
     const shifted=fit({carryOverride:source,shoulderOffset:offset,shoulderPullback:back});
     if(clear(shifted)&&armsReach(shifted))return result(shifted,{
       ...basePlacement,shoulderOffset:offset,shoulderPullback:back,...why
     });
   }
 }
 if(input.secondaryWeapon){
   const compact=firstClear(amount=>fit({carryOverride:source,pistolCompact:amount}),0,1,6);
   if(compact)return result(compact.sample,{...basePlacement,pistolCompact:compact.amount,...why});
 }else{
   const compact=findCompact(3.2);
   if(compact)return compactResult(compact,3.2,why);
 }
 const higher=findTilt('high'),lower=findTilt('low');
 // A door or stack prefers a usable raise. An overhead veto wins.
 if(higher&&lower){
   const up=Math.abs(higher.sample.pitch-ready.pitch),down=Math.abs(lower.sample.pitch-ready.pitch);
   const preferHigh=obstruction==='door'||input.handlingIntent==='stack'||input.handlingIntent==='door';
   const pickLow=obstruction==='overhead'||!preferHigh&&(previousReady&&Math.abs(down-up)<=.11?
     previousReady==='low':down<=up+.06);
   return pickLow?tiltResult('low',lower,why):tiltResult('high',higher,why);
 }
 if(higher)return tiltResult('high',higher,why);
 if(lower)return tiltResult('low',lower,why);
 // All routes blocked: keep a fitted, stable hold with the shortest
 // unsupported overlap along the weapon span. Never expose it as clear.
 type BlockedCandidate={sample:WeaponSpanSample;carry:Handling;back?:number;amount?:number;route?:ShortRoute};
 const blockedFit:BlockedCandidate[]=[{sample:ready,carry:source},...(input.secondaryWeapon?[]:[{sample:pull(3.2),carry:source,back:3.2}]),
   ...routes.flatMap(route=>[.5,1].map(amount=>({sample:fold(route,amount,3.2),carry:'short' as const,route,amount,back:3.2}))),
   ...READY_TILTS.filter(carry=>carry!==source).map(carry=>({sample:fit({carryOverride:carry}),carry}))];
 let best=blockedFit[0];
 let least=Infinity;
 for(const candidate of blockedFit){
   if((candidate.route?candidate.sample.compactCost?.()===undefined:!valid(candidate.sample))||person(candidate.sample)||verticalOf(world(candidate.sample))||!armsReach(candidate.sample))continue;
   const {sample}=candidate,rear=rearOf(sample);
   let low=0,high=1;
   const from={x:rear.x,y:rear.z};
   for(let i=0;i<5;i++){
     const m=(low+high)*.5;
     const to={x:rear.x+(sample.x-rear.x)*m,y:rear.z+(sample.z-rear.z)*m};
     if(architecture(from,rear.y,to,rear.y+(sample.y-rear.y)*m)==='clear')low=m;
     else high=m;
   }
   const overlap=(1-low)*Math.hypot(sample.x-rear.x,sample.y-rear.y,sample.z-rear.z);
   if(overlap<least-.05){least=overlap;best=candidate;}
 }
 const bestBlock=world(best.sample);
 return result(best.sample,{obstruction:best.carry==='short',blocked:true,blocker:materialOf(bestBlock==='clear'?encountered:bestBlock),
   carryOverride:best.carry,shoulderPullback:best.back,shortRoute:best.route,
   visualCompact:best.route?true:undefined,shortFrom:best.route?source:undefined,compression:best.amount??0,...why});
}
