/** Continuous, deterministic clearance of the actual rigid gun.
 * Approach distance starts fitting the weapon BEFORE the muzzle touches a
 * wall. Live rendering and shot-time ballistics consume this same result.
 * Never moves the operator, changes a path or teleports muzzle geometry. */
import {COVER,WALLS,type Door,type Obstacle,type Segment,
  type Pt} from './breach-core.ts';
import {assessFireLane,type FireBlock} from './breach-fire-safety.ts';
import {combatCostDiagnosticsEnabled,combatCostCounts}
 from './breach-combat-cost-counters.ts';
import {hasShoulderStock} from './breach-weapon-presentation.ts';
import {handlingPose,type Handling,type ShortRoute} from './breach-weapon-pose.ts';
import {muzzleAtShot,sampleWeaponSpan,type MuzzleInput,type MuzzleSample,type WeaponSpanSample}
  from './breach-muzzle.ts';
import {weaponHandlingModifiers} from './equipment-weapon-handling.ts';
export type ClearanceResult={
  obstruction:boolean;blocked:boolean;retraction:number;
  /** 0..1 wall-proximity-driven rifle fold: same as visible short-stock. */
  compression:number;
  /** True receiver/shoulder accommodation, shared with rendered grip fit. */
  shoulderPullback?:number;
  blocker:FireBlock;muzzle:MuzzleSample;
  /** First nearby obstacle that motivated an accommodation, even if fit clears. */
  encountered?:FireBlock;
  /** Carry and underarm source shared with the exact visual fit. */
  carryOverride?:Handling;shortFrom?:Handling;shortRoute?:ShortRoute;
  /** Deterministic blend from the requested carry to its clear alternative. */
  carryBlend?:number;carryFrom?:Handling;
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
  policy?:{readonly requested:Handling;readonly compactFirst:boolean}):ClearanceResult{
  if(combatCostDiagnosticsEnabled)combatCostCounts.clearanceCalls++;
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
  const base={...input,obstruction:false,clearanceRetraction:0,shortCompression:undefined,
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
  // For passive carry, sample the existing high and low silhouettes in
  // increasing amounts of departure from the current hold. A confirmed
  // target still uses only the old aimed options, not a high/low carry.
  const source=policy?.requested??handlingPose({aim:input.aim,moving:Math.min(1,input.velocity/72),
    obstruction:false,friendlyNear:!!input.friendlyNear,
    friendlyAhead:input.friendlyAhead,intent:input.handlingIntent,
    threatRange:input.threatRange,weapon:input.weapon});
  const alternateCarry=():ClearanceResult|undefined=>{
  if(input.threatRange==null&&source!=='short'&&!(input.handlingIntent===undefined&&input.aim>=.20)&&
     !['run','traverse','reload','treat'].includes(input.handlingIntent??'')){
    for(const blend of [.33,.67,1]){
      for(const carry of ['low','high'] as const){
        if(carry===source)continue;
        const muzzle=sampleWeaponSpan({...base,carryOverride:carry,carryFrom:source,carryBlend:blend,shoulderPullback:0});
        if(muzzle.twoHanded&&check(muzzle)==='clear')return {obstruction:false,
          blocked:false,compression:0,retraction:0,blocker:'clear',muzzle:tip(muzzle),
          carryOverride:carry,carryBlend:blend,carryFrom:source,encountered};
      }
    }
  }
  };
  if(!policy?.compactFirst){const alternate=alternateCarry();if(alternate)return alternate;}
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
  if(policy?.compactFirst){const alternate=alternateCarry();if(alternate)return alternate;}
  return {...fallback!,muzzle:tip(fallback!.muzzle)};
}
