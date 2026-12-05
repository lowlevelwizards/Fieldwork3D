import {readShieldIssue,type ShieldIssue} from './equipment-shields.ts';
import type {Pt} from './breach-core.ts';
/** Game-owned state only. No renderer, timers, damage, or movement authority. */
export type ShieldState=Readonly<{
 issue:ShieldIssue; mode:'ready'|'lowered'|'grounded'|'disabled';
 ground:Pt|null;
 /** Optional committed impact time, used solely by presentation. */
 lastImpactAt?:number;
 transition:null|Readonly<{to:'ready'|'lowered'|'grounded';elapsed:number;duration:number;orderId?:number}>;
}>;
export function initialShieldState(issue:ShieldIssue|undefined):ShieldState|undefined{
 const valid=readShieldIssue(issue);
 return valid?{issue:valid,mode:valid.condition>0?'ready':'disabled',ground:null,transition:null}:undefined;
}
export type ShieldCommand='raise'|'lower'|'set-down'|'retrieve';
export type ShieldCommandFacts={available:boolean;handsCompatible:boolean;groundReachable:boolean;placementClear:boolean};
export function requestShieldState(state:ShieldState,command:ShieldCommand,facts:ShieldCommandFacts):ShieldState{
 if(!facts.available||state.transition)return state;
 if(state.mode==='disabled'&&command!=='set-down')return state;
 if(command==='raise'&&state.issue.condition<=0)return state;
 if(command==='retrieve'){
  if(state.mode!=='grounded'||!facts.groundReachable||!facts.handsCompatible)return state;
 }else if(state.mode==='grounded')return state;
 if(command==='raise'&&(!facts.handsCompatible||state.mode==='ready'))return state;
 if(command==='lower'&&state.mode!=='ready')return state;
 if(command==='set-down'&&!facts.placementClear)return state;
 const to=command==='raise'?'ready':command==='set-down'?'grounded':'lowered';
 return {...state,transition:{to,elapsed:0,duration:command==='set-down'||command==='retrieve'?.65:.35}};
}
export function cancelShieldTransition(state:ShieldState):ShieldState{
 return state.transition?{...state,transition:null}:state;
}
/** Commit only on a real fixed tick with caller-validated placement/contact. */
export function advanceShieldState(state:ShieldState,dt:number,facts:ShieldCommandFacts,position:Pt):ShieldState{
 const t=state.transition;if(!t)return state;
 if(!Number.isFinite(dt)||dt<=0)return state;
 if(!facts.available||t.to==='ready'&&!facts.handsCompatible||
    state.mode==='grounded'&&(!facts.groundReachable||!facts.handsCompatible)||
    t.to==='grounded'&&(!facts.placementClear||!Number.isFinite(position.x)||!Number.isFinite(position.y)))
  return cancelShieldTransition(state);
 const elapsed=t.elapsed+dt;
 if(elapsed+1e-9<t.duration)return {...state,transition:{...t,elapsed}};
 return {...state,mode:t.to==='grounded'?'grounded':state.issue.condition<=0?'disabled':t.to,
  ground:t.to==='grounded'?{...position}:null,transition:null};
}
export function shieldIsHeld(state:ShieldState|undefined):boolean{
 return !!state&&state.mode!=='grounded';
}
export function shieldIsReady(state:ShieldState|undefined):boolean{
 return !!state&&state.mode==='ready'&&!state.transition&&state.issue.condition>0;
}

/** A downed carrier releases the same object, not another equipment issue.
 * The motor supplies a validated drop location; the state has no nav access. */
export function releaseShield(state:ShieldState,point:Pt):ShieldState{
 if(state.mode==='grounded'||!Number.isFinite(point.x)||!Number.isFinite(point.y))return state;
 return {...state,mode:'grounded',ground:{...point},transition:null};
}
/** Apply already-resolved abstract game wear exactly once. This function
 * cannot determine if a shot struck a shield or authorize damage itself. */
export function applyShieldWear(state:ShieldState,wear:number):ShieldState{
 if(!shieldIsReady(state)||!Number.isFinite(wear)||wear<=0)return state;
 const condition=Math.max(0,state.issue.condition-Math.ceil(wear));
 return {...state,issue:{...state.issue,condition},mode:condition===0?'disabled':state.mode,
  transition:null};
}
export type ShieldHandTask='move'|'voice'|'sidearm'|'primary'|'reload'|'two-hand'|'transport';
/** Shared, non-ballistic compatibility contract. Actual action dispatch and
 * pose ownership must consume this before any shield is selectable in play. */
export function shieldAllowsTask(state:ShieldState|undefined,task:ShieldHandTask):boolean{
 if(state?.transition)return false;
 if(!shieldIsHeld(state))return true;
 return (task==='move'||task==='voice'||task==='sidearm');
}

export function readShieldCommand(value:unknown):ShieldCommand|null{
 return value==='raise'||value==='lower'||value==='set-down'||value==='retrieve'?value:null;
}

/** Planning-only projection; never modifies live issue/condition or grants
 * protection. Keeps the command menu coherent across authored actions. */
export function projectedShieldState(state:ShieldState|undefined,orders:readonly {
 interaction?:string;objectId?:string;p:Pt
}[]):ShieldState|undefined{
 if(!state)return undefined;
 let result=cancelShieldTransition(state);
 for(const order of orders){
  if(order.interaction!=='shield-control')continue;
  const command=readShieldCommand(order.objectId?.startsWith('shield:')?order.objectId.slice(7):null);
  if(!command)continue;
  const groundReachable=!!result.ground&&Math.hypot(order.p.x-result.ground.x,order.p.y-result.ground.y)<=28;
  const facts={available:true,handsCompatible:true,groundReachable,placementClear:true};
  const next=requestShieldState(result,command,facts);
  if(next.transition)result=advanceShieldState(next,next.transition.duration,facts,order.p);
 }
 return result;
}

/** Archive boundary: reject malformed states rather than inventing an issue. */
export function readShieldState(raw:unknown):ShieldState|undefined{
 if(!raw||typeof raw!=='object')return undefined;
 const s=raw as ShieldState,issue=readShieldIssue(s.issue);
 if(!issue||issue.condition!==s.issue.condition||!['ready','lowered','grounded','disabled'].includes(s.mode))return undefined;
 if(s.mode==='grounded'?(!s.ground||!Number.isFinite(s.ground.x)||!Number.isFinite(s.ground.y)):s.ground!==null)return undefined;
 if(s.mode==='ready'&&issue.condition===0||s.mode==='disabled'&&issue.condition!==0)return undefined;
 const t=s.transition;
 if(t!==null&&(!t||!['ready','lowered','grounded'].includes(t.to)||!Number.isFinite(t.elapsed)||!Number.isFinite(t.duration)||t.elapsed<0||t.duration<=0||t.elapsed>=t.duration||t.orderId!==undefined&&!Number.isSafeInteger(t.orderId)))return undefined;
 if(s.lastImpactAt!==undefined&&(!Number.isFinite(s.lastImpactAt)||s.lastImpactAt<0))return undefined;
 return {issue,mode:s.mode,ground:s.ground?{...s.ground}:null,transition:t?{...t}:null,...(s.lastImpactAt!==undefined?{lastImpactAt:s.lastImpactAt}:{})};
}

/** Reversible cosmetic recoil, sampled from the fixed clock (including replay). */
export function shieldImpactAccent(state:ShieldState|undefined,seconds:number):number{
 const age=seconds-(state?.lastImpactAt??-100);
 return age>=0&&age<.24?Math.sin(Math.PI*age/.24)*(1-age/.24):0;
}
