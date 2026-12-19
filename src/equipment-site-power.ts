/** L1.1: per-session electrical state. No interactive breaker UI here.
 * The current site and simulation own this data; renderers only read it.
 * All mutations are bounded and replace the small state object so replay
 * snapshots never alias later circuit/switch changes.
 */
import type {Site} from './breach-site.ts';
import {updateNpcAmbientLight} from './breach-npc-ambient-light.ts';
import type {Session} from './breach-game.ts';
import {siteLightingTopology,type LightingMode}
 from './equipment-site-lighting.ts';

export const MAIN_LIGHT_CIRCUITS=['mains:0','mains:1'] as const;
export const BACKUP_LIGHT_CIRCUIT='backup:emergency' as const;
export type SitePowerCircuit=import('./worldgen/electrical-scope.ts').ScopedPowerCircuit|typeof MAIN_LIGHT_CIRCUITS[number]|
 typeof BACKUP_LIGHT_CIRCUIT;
export type SitePowerState={
 /** Preset used to establish the initial physical supply; not a UI mode. */
 mode:LightingMode;
 /** Optional modern deployment model. Old saves and authored trials retain legacy ambient. */
 ambientModel?:'room-aware';
 /** Authored alarm mode; absent on historical sessions. */
 emergencyPattern?:'steady'|'intermittent';
 revision:number;
 /** Public lighting is independent of local property controls. */
 publicLighting?:boolean;
 circuits:Record<SitePowerCircuit,boolean>;
 /** Includes dark fixtures; missing entries from old saves default ON. */
 switches:Record<string,boolean>;
};
const mainOn=(mode:LightingMode)=>mode!=='blackout'&&mode!=='emergency';
export function createSitePowerState(site:Site,
 mode:LightingMode='day'):SitePowerState{
 const fixtures=siteLightingTopology(site);
 return {
  mode,revision:0,
  ...(site.electricalLayout?{publicLighting:true}:{}),
  circuits:{
   'mains:0':mainOn(mode),'mains:1':mainOn(mode),
   'backup:emergency':!mainOn(mode),
   ...Object.fromEntries([...new Set([...fixtures.map(f=>f.mainCircuit),...(site.electricalLayout?(site.doors??[]).flatMap(d=>d.powerCircuit?[d.powerCircuit]:[]):[])])].filter(k=>k.startsWith('zone:')).map(k=>[k,mainOn(mode)]))
  },
  switches:Object.fromEntries(fixtures.filter(f=>!f.emergencyOnly&&!f.switchId).map(f=>[f.id,true]))
 };
}
/** Deliberate mission preset selection resets *unexecuted* power state;
 * it does not mutate the site, fog, world geometry or an existing recording.
 */
export function setSessionLightingMode(s:Session,mode:LightingMode):void{
 if(s.lightingMode===mode&&s.sitePower?.mode===mode&&s.deploymentMinute===undefined)return;
 // Explicit Quick Play presets replace a restored favorite's authored clock.
 delete s.deploymentMinute;
 const roomAware=s.sitePower?.ambientModel==='room-aware';
 s.lightingMode=mode;
 if(!s.started)for(const actor of s.operators)updateNpcAmbientLight(s,actor);
 s.sitePower=s.site?createSitePowerState(s.site,mode):undefined;
 if(roomAware&&s.sitePower){
  s.sitePower.ambientModel='room-aware';
  if(mode==='blackout')s.sitePower.circuits['backup:emergency']=false;
 }
 s.illuminationRevision=(s.illuminationRevision??0)+1;
}
/** In a restored legacy film, missing power fields mean preset-only lighting.
 * Never synthesize future power knowledge from a replay presentation state.
 */
export function copySitePowerState(state:SitePowerState|undefined){
 return state?{
  mode:state.mode,revision:state.revision,
  ...(state.publicLighting!==undefined?{publicLighting:state.publicLighting}:{}),
  ...(state.ambientModel?{ambientModel:state.ambientModel}:{}),
  ...(state.emergencyPattern?{emergencyPattern:state.emergencyPattern}:{}),
  circuits:{...state.circuits},switches:{...state.switches}
 }:undefined;
}
/** L1.2's physical breaker actions will call this after reachability checks.
 * L1.1 supplies the same bounded authority for deterministic regression tests.
 */
export function setSiteCircuitPower(s:Session,
 id:SitePowerCircuit,on:boolean):boolean{
 if(!s.site||!s.sitePower||s.sitePower.mode!==s.lightingMode||
  !(id in s.sitePower.circuits)||typeof on!=='boolean'||s.sitePower.circuits[id]===on)
  return false;
 s.sitePower={...s.sitePower,revision:s.sitePower.revision+1,
  circuits:{...s.sitePower.circuits,[id]:on}};
 s.illuminationRevision=(s.illuminationRevision??0)+1;
 return true;
}
/** A wall switch cannot operate a room circuit without incoming power.
 * Grouped fixtures share the same wall-switch identity. Emergency-only
 * and public lamps do not provide power to that switch. */
export function siteFixtureSwitchPowered(site:Site,state:SitePowerState,id:string):boolean{
 return siteLightingTopology(site).some(f=>!f.emergencyOnly&&f.kind!=='street'&&
  (f.id===id||f.switchId===id)&&!!state.circuits[f.mainCircuit]);
}
export function setSiteFixtureSwitch(s:Session,id:string,on:boolean):boolean{
 if(!s.site||!s.sitePower||s.sitePower.mode!==s.lightingMode||
  !Object.hasOwn(s.sitePower.switches,id)||!siteFixtureSwitchPowered(s.site,s.sitePower,id)||typeof on!=='boolean'||
  s.sitePower.switches[id]===on)return false;
 s.sitePower={...s.sitePower,revision:s.sitePower.revision+1,
  switches:{...s.sitePower.switches,[id]:on}};
 s.illuminationRevision=(s.illuminationRevision??0)+1;
 return true;
}
