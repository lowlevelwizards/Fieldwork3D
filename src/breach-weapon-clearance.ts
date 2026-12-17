/** Continuous, deterministic clearance of the actual rigid gun.
 * Approach distance starts fitting the weapon BEFORE the muzzle touches a
 * wall. Live rendering and shot-time ballistics consume this same result.
 * Never moves the operator, changes a path or teleports muzzle geometry. */
import {COVER,WALLS,type Door,type Obstacle,type Segment,
  type Pt} from './breach-core.ts';
import {assessFireLane,type FireBlock} from './breach-fire-safety.ts';
import {combatCostDiagnosticsEnabled,combatCostCounts}
 from './breach-combat-cost-counters.ts';
import {handlingPose,type Handling} from './breach-weapon-pose.ts';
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
  /** Carry and underarm source shared with the exact visual fit. */
  carryOverride?:Handling;shortFrom?:Handling;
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
  friends:readonly Pt[]=[]):ClearanceResult{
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
  const check=(sample:WeaponSpanSample,tip:Pt={x:sample.x,y:sample.z},height=sample.y):FireBlock=>{
    if(combatCostDiagnosticsEnabled)combatCostCounts.clearanceProbes++;
    // A line from the actor center to the muzzle cuts across the jamb on
    // oblique door approaches even when the stock and barrel are clear.
    const rear=sample.rear;
    const architecture=assessFireLane(rear?{x:rear.x,y:rear.z}:from,
      rear?.y??height,tip,height,NONE,walls,doors,NONE,'weapon').blocker;
    if(architecture!=='clear')return architecture;
    // Preserve the conservative teammate and furniture approach envelope.
    return assessFireLane(from,height,tip,height,cover,NONE,NONE,friends,'weapon').blocker;
  };
  const base={...input,obstruction:false,clearanceRetraction:0,shortCompression:undefined};
  const ready=sampleWeaponSpan(base);
  const rear=ready.rear??{x:input.x,y:ready.y,z:input.z};
  const bore=Math.hypot(ready.x-rear.x,ready.z-rear.z);
  if(bore<.001)return {obstruction:false,blocked:false,
    compression:0,retraction:0,blocker:'clear',muzzle:ready};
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
      retraction:0,blocker:'clear',muzzle:ready};
  // Bracket the first obstructing point along the rigid barrel axis.
  // A constant 5 refinements keeps expensive material tests bounded.
  let low=0,high=horizon;
  for(let i=0;i<5;i++){
    const middle=(low+high)*.5;
    if(farther(middle)==='clear')low=middle;
    else high=middle;
  }
  const distanceToObstacle=high;
  const start=horizon;
  const total=approachLead+SHORT_STOCK_REAR_MARGIN;
  const proximity=clamp((start-distanceToObstacle)/total);
  // A very far contact inside the approximation tolerance is not a pose
  // change. Once contact approaches, progress changes continuously rather
  // than jumping from one discrete 1.15-unit slide to another.
  if(proximity<=.001)
    return {obstruction:false,blocked:false,compression:0,
      retraction:0,blocker:'clear',muzzle:ready};
  // Preserve an actually aimed weapon first. Nearby geometry asks the
  // shooter to bring the whole gun back a couple of units before lowering
  // the muzzle or folding fully underarm. This is the SAME rigid transform
  // used by the rendered stock, both hands and the shot-time barrel.
  const engaged=input.threatRange!=null&&input.aim>=.20;
  const retracted=(mode:Handling|undefined,pullback:number)=>{
    const muzzle=sampleWeaponSpan({...base,carryOverride:mode,shoulderPullback:pullback});
    return {muzzle,blocker:check(muzzle)};
  };
  const pullbackSteps=[0,.8,1.6,2.4,3.2];
  const shoulderOptions:readonly (Handling|undefined)[]=engaged?
    [undefined,'point','ready']:[undefined];
  for(const carry of shoulderOptions){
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
        retraction:0,blocker:'clear',muzzle:chosen.muzzle,
        shoulderPullback:chosen.back,carryOverride:carry};
    }
  }
  // For passive carry, sample the existing high and low silhouettes in
  // increasing amounts of departure from the current hold. A confirmed
  // target still uses only the old aimed options, not a high/low carry.
  const source=handlingPose({aim:input.aim,moving:Math.min(1,input.velocity/72),
    obstruction:false,friendlyNear:!!input.friendlyNear,
    friendlyAhead:input.friendlyAhead,intent:input.handlingIntent,
    threatRange:input.threatRange,weapon:input.weapon});
  if(input.threatRange==null&&source!=='short'&&
     !['run','traverse','reload','treat'].includes(input.handlingIntent??'')){
    for(const blend of [.33,.67,1]){
      for(const carry of ['low','high'] as const){
        if(carry===source)continue;
        const muzzle=sampleWeaponSpan({...base,carryOverride:carry,carryFrom:source,carryBlend:blend,shoulderPullback:0});
        if(muzzle.twoHanded&&check(muzzle)==='clear')return {obstruction:false,
          blocked:false,compression:0,retraction:0,blocker:'clear',muzzle,
          carryOverride:carry,carryBlend:blend,carryFrom:source};
      }
    }
  }
  const startFold=engaged?clamp(proximity*.52):
    proximity<.30?0:(proximity-.30)/.70;
  const shortFrom:Handling=engaged?'point':'low';
  const folded=(compression:number,pullback=0)=>{
    const muzzle=sampleWeaponSpan({...input,obstruction:true,
      carryOverride:'short',shortFrom,shoulderPullback:pullback,
      shortCompression:compression,clearanceRetraction:0});
    return {muzzle,blocker:check(muzzle)};
  };
  // Prefer the smallest true fold, then a small additional shoulder tuck.
  // Never claim a free muzzle because the gun is folded: the entire real
  // muzzle/body sweep must remain on the near side of solid geometry.
  for(const back of pullbackSteps){
    const comfortable=folded(startFold,back);
    if(comfortable.blocker==='clear')
      return {obstruction:true,blocked:false,compression:startFold,
        shoulderPullback:back,
        retraction:startFold*MAX_LEGACY_RETRACTION,
        blocker:'clear',muzzle:comfortable.muzzle,
        carryOverride:'short',shortFrom};
  }
  const full=folded(1);
  if(full.blocker!=='clear'){
    // Even a fully shortened weapon cannot occupy this physical position:
    // only the collision-swept corrective footstep can restore this shot.
    return {obstruction:true,blocked:true,compression:1,
      retraction:MAX_LEGACY_RETRACTION,
      blocker:full.blocker,muzzle:full.muzzle,
      carryOverride:'short',shortFrom};
  }
  let min=startFold,max=1,best=full.muzzle;
  for(let i=0;i<5;i++){
    const middle=(min+max)*.5,attempt=folded(middle);
    if(attempt.blocker==='clear'){max=middle;best=attempt.muzzle;}
    else min=middle;
  }
  return {obstruction:true,blocked:false,compression:max,
    retraction:max*MAX_LEGACY_RETRACTION,
    blocker:'clear',muzzle:best,
    carryOverride:'short',shortFrom};
}
