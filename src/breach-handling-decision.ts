import {REST_PULLBACK,restShoulderOffset,coverRestSurfaceKey} from './breach-cover-rest-fit.ts';
/** Shared Fieldwork game-actor handling. A sample is scoped to its actual
 * inputs: interpolated display, or fixed-tick shot geometry. Neither can
 * authorize a shot, step an actor, invent a contact or own a clock. */
import type {Door,Obstacle,Pt,Segment} from './breach-core.ts';
import type {MuzzleInput} from './breach-muzzle.ts';
import type {Handling,ShortRoute} from './breach-weapon-pose.ts';
import {chooseCarry,type CarryChoice} from './breach-carry-policy.ts';
import {weaponClearance,type ClearanceResult} from './breach-weapon-clearance.ts';
import type {ReadyOverhead} from './breach-clearance-overhead.ts';
import type {PhysicalContact} from './breach-physical-contact-anchor.ts';

export type HandlingAction='free'|'incapacitated'|'busy-hands'|'pre-open';
export type HandlingDecisionContext={
 readonly view:'display'|'shot';
 readonly attentionYaw?:number|null;
 readonly previousShortRoute?:ShortRoute;
 readonly previousReady?:'high'|'low';
 readonly overhead?:readonly ReadyOverhead[];
 readonly action?:HandlingAction;
 /** Motor-owned committed proposal; absence does not imply a search failed. */
 readonly correction?:{readonly point:Pt;readonly reason:string}|null;
 readonly coverContact?:PhysicalContact|null;
};
export type HandlingDecision={
 readonly desired:CarryChoice;
 readonly desiredYaw:number;
 readonly handling:Handling;
 readonly action:HandlingAction;
 readonly placement:ClearanceResult;
 readonly highReady:number;
 readonly lowReady:number;
 /** Local geometry only. Full lane, people and all firing rules still apply. */
 readonly validFiringAngle:boolean;
 readonly correction:NonNullable<HandlingDecisionContext['correction']>|null;
 readonly coverRest:PhysicalContact['anchor']|null;
 readonly reason:string;
};

export function resolveHandlingDecision(input:MuzzleInput,doors:readonly Door[],
 cover:readonly Obstacle[],walls:readonly Segment[],friends:readonly Pt[],
 context:HandlingDecisionContext):HandlingDecision{
 const action=context.action??'free';
 const disabled=action==='incapacitated'||action==='busy-hands';
 const desired=disabled?{handling:'low',reason:'hands-busy',urgent:true} as const:
  action==='pre-open'?{handling:'high',reason:'door-entry',urgent:true} as const:
  chooseCarry({aim:input.aim,moving:Math.min(1,input.velocity/72),
   obstruction:false,friendlyNear:!!input.friendlyNear,friendlyAhead:input.friendlyAhead,
   intent:input.handlingIntent,threatRange:input.threatRange,weapon:input.weapon});
 const sample=disabled||action==='pre-open'?
  {...input,carryOverride:desired.handling,aim:0,threatRange:null}:input;
 const requested=disabled||action==='pre-open'?desired.handling:input.carryOverride??desired.handling;
 const contact=context.coverContact;
 const rest=context.view==='display'&&action==='free'&&!input.secondaryWeapon&&
   contact?.intent==='weapon-rest'&&contact.releasedAt===null&&contact.anchor.restLift!==undefined&&
   (requested==='ready'||requested==='ads'||requested==='point')&&
   cover.some((o,i)=>!o.destroyed&&!o.toppled&&coverRestSurfaceKey(o,i)===contact.anchor.id)?
    {lift:contact.anchor.restLift,pullback:REST_PULLBACK,side:restShoulderOffset(input.shoulderOffset??0,1)}:undefined;
 const placement=weaponClearance(sample,doors,cover,walls,friends,{
  requested,coverRest:rest,displayFree:context.view==='display'&&action==='free',overhead:context.overhead,
  previousShortRoute:context.view==='display'?context.previousShortRoute:undefined,
  previousReady:context.view==='display'?context.previousReady:undefined
 });
 const handling=disabled?'low':placement.carryOverride??requested;
 const blend=placement.carryBlend??1;
 const coverRest=placement.coverRest&&contact?contact.anchor:null;
 const reason=disabled?action:placement.verticalBlock??(placement.blocker!=='clear'?placement.blocker:
  placement.encountered&&placement.encountered!=='clear'?placement.encountered:desired.reason);
 return {desired,desiredYaw:context.attentionYaw??input.weaponYaw,handling,action,placement,
  highReady:handling==='high'?blend:placement.carryFrom==='high'?1-blend:0,
  lowReady:handling==='low'?blend:placement.carryFrom==='low'?1-blend:0,
  validFiringAngle:action==='free'&&!placement.blocked&&handling!=='high'&&handling!=='low',
  correction:context.correction??null,coverRest,reason};
}
