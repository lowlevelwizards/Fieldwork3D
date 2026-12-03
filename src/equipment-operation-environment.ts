/** Step 5: independent contract environment, resolved before deployment.
 * Uses a separate seeded channel; never consumes encounter or combat RNG. */
import type {Site} from './breach-site.ts';
import type {Session} from './breach-game.ts';
import type {LightingMode} from './equipment-site-lighting.ts';
import {createSitePowerState,type SitePowerState} from './equipment-site-power.ts';
import {encounterRng} from './worldgen/encounter-rng.ts';

export type OperationEnvironment={mode:LightingMode;power:'supplied'|'partial'|'outage'|'backup'};
export function campaignEnvironment(seed:number,
 context?:'military'|'survival'|'civilian'):OperationEnvironment{
 const time=encounterRng(seed,1051)(),supply=encounterRng(seed,1052)();
 const night=context==='survival'?.48:context==='military'?.43:.31;
 const mode:LightingMode=time<night?'night':time<night+.21?'evening':'day';
 const failure=context==='survival'?.32:context==='military'?.23:.17;
 if(supply>=failure)return {mode,power:'supplied'};
 if(supply>=failure*.55)return {mode,power:'partial'};
 const backup=supply>=failure*.24;
 return {mode:mode==='night'?(backup?'emergency':'blackout'):mode,
  power:backup?'backup':'outage'};
}
export function environmentPower(site:Site,environment:OperationEnvironment):SitePowerState{
 const state=createSitePowerState(site,environment.mode);
 state.ambientModel='room-aware';
 const {power}=environment;
 state.circuits={
  'mains:0':power==='supplied'||power==='partial'&&site.seed%2===0,
  'mains:1':power==='supplied'||power==='partial'&&site.seed%2!==0,
  'backup:emergency':power==='backup'
 };
 return state;
}
export function freshQuickPower(site:Site,mode:LightingMode):SitePowerState{
 return environmentPower(site,{mode,power:mode==='blackout'?'outage':mode==='emergency'?'backup':'supplied'});
}
export function operationEnvironmentLabel(environment:OperationEnvironment):string{
 const time=environment.mode==='day'?'Daylight':environment.mode==='evening'?'Evening':'Night';
 return time+' · '+({supplied:'Power available',partial:'Partial power',outage:'Power outage',backup:'Emergency backup'} as const)[environment.power];
}
export function initialEnvironmentLabel(mode:LightingMode,power?:SitePowerState):string{
 const time=mode==='day'?'Daylight':mode==='evening'?'Evening':'Night';
 if(!power)return time;
 const mains=Number(power.circuits['mains:0'])+Number(power.circuits['mains:1']);
 return time+' · '+(mains===2?'Power available':mains===1?'Partial power':
  power.circuits['backup:emergency']?'Emergency backup':'Power outage');
}
/** A briefed estimate, not a promise of which rooms or switches are lit. */
export function environmentReport(mode:LightingMode,power?:SitePowerState):string{
 return initialEnvironmentLabel(mode,power)+'. Local lighting and switch conditions may vary.';
}
export function prepareMissionEnvironment(s:Session,environment:OperationEnvironment):void{
 if(!s.site)return;
 s.lightingMode=environment.mode;
 s.sitePower=environmentPower(s.site,environment);
 s.illuminationRevision=(s.illuminationRevision??0)+1;
}
