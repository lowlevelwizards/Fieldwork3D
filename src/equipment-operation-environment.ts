import {pressureLightWeights,type CareerPressure} from './dispatch-career-pressure.ts';
import type {CareerCaseBand} from './dispatch-career-case-band.ts';
/** Step 5: independent contract environment, resolved before deployment.
 * Uses a separate seeded channel; never consumes encounter or combat RNG. */
import type {Site} from './breach-site.ts';
import type {Session} from './breach-game.ts';
import {siteLightingTopology,type LightingMode} from './equipment-site-lighting.ts';
import {createSitePowerState,type SitePowerState} from './equipment-site-power.ts';
import {deploymentTimeLabel,validDeploymentMinute} from './environment-conditions.ts';
import {encounterRng} from './worldgen/encounter-rng.ts';

export type OperationEnvironment={deploymentMinute?:number;mode:LightingMode;power:'supplied'|'partial'|'outage'|'backup';blackoutIntent?:'defender';emergencyPattern?:'steady'|'intermittent'};
export type EnvironmentWeights=Readonly<{night:number;evening:number;failure:number;deliberate:number}>;
export function campaignEnvironment(seed:number,
 context?:'military'|'survival'|'civilian',careerBand?:CareerCaseBand,policy?:2,pressure?:CareerPressure,settings?:EnvironmentWeights):OperationEnvironment{
 const time=encounterRng(seed,1051)(),supply=encounterRng(seed,1052)();
 const night=settings?.night??(context==='survival'?.48:context==='military'?.43:.31);
 const weights=pressure?pressureLightWeights(pressure):undefined;
 const mode:LightingMode=weights?(time<weights[0]?'night':time<weights[0]+weights[1]?'evening':'day'):careerBand===0?(policy===2?(time<.08?'night':time<.38?'evening':'day'):(time<.15?'evening':'day')):time<night?'night':time<night+(settings?.evening??.21)?'evening':'day';
 if(careerBand===0&&!pressure)return {mode,power:'supplied'};
 const failure=settings?.failure??(pressure&&careerBand===0?.06:context==='survival'?.32:context==='military'?.23:.17);
 const deliberate=encounterRng(seed,1055)()<(settings?.deliberate??(context==='military'?.18:context==='survival'?.08:.07));
 if(supply>=failure)return {mode,power:'supplied',...(deliberate?{blackoutIntent:'defender' as const}:{})};
 if(supply>=failure*.55)return {mode,power:'partial'};
 const backup=supply>=failure*.24;
 return {mode:mode==='night'?(backup?'emergency':'blackout'):mode,
  power:backup?'backup':'outage',...(backup?{emergencyPattern:encounterRng(seed,1056)()<.35?'intermittent' as const:'steady' as const}:{})};
}
/** Preserve existing day/twilight/night weighting and every electrical draw.
 * Independent, seeded lanes choose the precise playable window and minute. */
export function withDeploymentTime(environment:OperationEnvironment,seed:number):OperationEnvironment{
 const pick=encounterRng(seed,1061)(), at=encounterRng(seed,1062)();
 const [start,end]=environment.mode==='day'?(pick<.48?[470,610]:[660,875]):
  environment.mode==='evening'?(pick<.30?[316,408]:pick<.70?[1015,1080]:[1134,1190]):
  [1270,1660];
 return {...environment,deploymentMinute:(start+Math.floor(at*(end-start)))%1440};
}
export function environmentPower(site:Site,environment:OperationEnvironment):SitePowerState{
 const state=createSitePowerState(site,environment.mode);
 state.ambientModel='room-aware';
 if(environment.emergencyPattern)state.emergencyPattern=environment.emergencyPattern;
 const {power}=environment;
 state.circuits={
  ...Object.fromEntries(Object.keys(state.circuits).filter(k=>k.startsWith('zone:')).map((k,i)=>[k,power==='supplied'||power==='partial'&&(site.seed+i)%2===0])),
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
 const time=validDeploymentMinute(environment.deploymentMinute)?deploymentTimeLabel(environment.deploymentMinute):
  environment.mode==='day'?'Daylight':environment.mode==='evening'?'Evening':'Night';
 return time+' · '+({supplied:'Power available',partial:'Partial power',outage:'Power outage',backup:'Emergency backup'} as const)[environment.power];
}
export function initialEnvironmentLabel(mode:LightingMode,power?:SitePowerState,minute?:number):string{
 const time=validDeploymentMinute(minute)?deploymentTimeLabel(minute):mode==='day'?'Daylight':mode==='evening'?'Evening':'Night';
 if(!power)return time;
 const mains=Number(power.circuits['mains:0'])+Number(power.circuits['mains:1']);
 return time+' · '+(mains===2?'Power available':mains===1?'Partial power':
  power.circuits['backup:emergency']?'Emergency backup':'Power outage');
}
/** A briefed estimate, not a promise of which rooms or switches are lit. */
export function environmentReport(mode:LightingMode,power?:SitePowerState,minute?:number):string{
 return initialEnvironmentLabel(mode,power,minute)+'. Local lighting and switch conditions may vary.';
}
/** Seeded fixture use, independent of supply and encounter RNG. Switches are
 * initial physical state, not permanent failures; the player can toggle them.
 * Leave outage/backup switch positions alone so restoring mains is meaningful. */
export function campaignFixtureSwitches(site:Site,environment:OperationEnvironment):Record<string,boolean>{
 const profile=encounterRng(site.seed,1053)();
 const random=encounterRng(site.seed,1054);
 const fixtures=siteLightingTopology(site).filter(f=>!f.emergencyOnly&&!f.switchId);
 const vacant=site.condition==='vacant'||site.condition==='neglected';
 const night=environment.mode!=='day';
 const allOn=!vacant&&profile<.16;
 const allOff=profile>(vacant?.70:night?.87:.96);
 const rooms=new Map(site.rooms.map(r=>[r.id,r]));
 return Object.fromEntries(fixtures.map(f=>{
  if(environment.power==='outage'||environment.power==='backup'||f.kind==='street')return [f.id,true];
  if(environment.blackoutIntent==='defender')return [f.id,false];
  if(allOn)return [f.id,true];
  if(allOff)return [f.id,false];
  const room=rooms.get(f.roomId);
  const purpose=(room?.purpose??'').toLowerCase();
  const circulation=f.backupEligible||!!site.electricalLayout&&(room?.kind==='hall'||/hall|corridor|entry|exit|vestibule/.test(purpose));
  const occasional=/bath|toilet|restroom|closet|storage|utility|janitor/.test(purpose);
  const probability=vacant?(circulation?.45:.18):occasional?(night?.24:.43):
   circulation?(night?.80:.93):night?.48:.86;
  return [f.id,random()<probability];
 }));
}
export function prepareMissionEnvironment(s:Session,environment:OperationEnvironment):void{
 if(!s.site)return;
 s.lightingMode=environment.mode;
 s.deploymentMinute=validDeploymentMinute(environment.deploymentMinute)?environment.deploymentMinute:undefined;
 s.sitePower=environmentPower(s.site,environment);
 s.sitePower.switches=campaignFixtureSwitches(s.site,environment);
 s.illuminationRevision=(s.illuminationRevision??0)+1;
}
