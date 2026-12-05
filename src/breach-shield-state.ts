import {readShieldIssue,type ShieldIssue} from './equipment-shields.ts';
import type {Pt} from './breach-core.ts';
/** Game-owned state only. No renderer, timers, damage, or movement authority. */
export type ShieldState=Readonly<{
 issue:ShieldIssue; mode:'ready'|'lowered'|'grounded'|'disabled';
 ground:Pt|null;
 transition:null|Readonly<{to:'ready'|'lowered'|'grounded';elapsed:number;duration:number}>;
}>;
export function initialShieldState(issue:ShieldIssue|undefined):ShieldState|undefined{
 const valid=readShieldIssue(issue);
 return valid?{issue:valid,mode:valid.condition>0?'ready':'disabled',ground:null,transition:null}:undefined;
}
export type ShieldCommand='raise'|'lower'|'set-down'|'retrieve';
export type ShieldCommandFacts={available:boolean;handsCompatible:boolean;groundReachable:boolean;placementClear:boolean};
export function requestShieldState(state:ShieldState,command:ShieldCommand,facts:ShieldCommandFacts):ShieldState{
 if(!facts.available||state.transition||state.mode==='disabled')return state;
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
 return {...state,mode:t.to,ground:t.to==='grounded'?{...position}:null,transition:null};
}
export function shieldIsHeld(state:ShieldState|undefined):boolean{
 return !!state&&state.mode!=='grounded';
}
export function shieldIsReady(state:ShieldState|undefined):boolean{
 return !!state&&state.mode==='ready'&&!state.transition&&state.issue.condition>0;
}
