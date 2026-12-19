/** EIC6: physical device grouping and one visibility/readiness projection. */
import {siteFixtureSwitchPowered} from '../equipment-site-power.ts';
import {siteLightingTopology} from '../equipment-site-lighting.ts';
import type {Site} from '../breach-site.ts';
import {liveVisibility,type Session,type TeamActor} from '../breach-game.ts';
import {sitePowerControls,currentControlState,controlPosition,POWER_CONTROL_REACH,type SitePowerControl} from '../equipment-site-power-controls.ts';
import {powerContactStandpoint} from '../breach-environment-contact.ts';
import type {Pt} from '../breach-core.ts';
export type ElectricalDevice={id:string;p:Pt;height:number;kind:SitePowerControl['kind'];controls:SitePowerControl[]};
const deviceCache=new WeakMap<Site,ElectricalDevice[]>();
export function electricalDevices(site:Site):readonly ElectricalDevice[]{
 const saved=deviceCache.get(site);if(saved)return saved;
 const details=new Map((site.wallDetails??[]).map(d=>[d.id,d]));
 const devices=new Map<string,ElectricalDevice>();
 for(const c of sitePowerControls(site)){
  const id=c.sourceDetailId??(c.kind+':'+c.p.x+','+c.p.y);
  const device=devices.get(id);
  if(device)device.controls.push(c);
  else devices.set(id,{id,p:c.p,height:details.get(c.sourceDetailId??'')?.height??17,kind:c.kind,controls:[c]});
 }
 const result=[...devices.values()];deviceCache.set(site,result);return result;
}
export function electricalDeviceLabel(device:ElectricalDevice):string{
 return device.kind==='breaker'?'BREAKER PANEL':'LIGHT SWITCH';
}
export function electricalDeviceState(device:ElectricalDevice,s:Session):'on'|'off'|'mixed'|'unpowered'|'failed'{
 const power=s.sitePower;if(!power)return 'off';
 let on=0;for(const c of device.controls)if(currentControlState(c,power.circuits,power.switches))on++;
 if(s.site&&device.kind==='switch'){
  if(!siteFixtureSwitchPowered(s.site,power,device.controls[0].fixtureId!))return 'unpowered';
  const fixtures=siteLightingTopology(s.site).filter(f=>f.id===device.controls[0].fixtureId||f.switchId===device.controls[0].fixtureId);
  if(fixtures.length&&fixtures.every(f=>f.failed))return 'failed';
 }
 return on===0?'off':on===device.controls.length?'on':'mixed';
}
export function visibleElectricalDevices(s:Session,near?:(d:ElectricalDevice)=>boolean):readonly ElectricalDevice[]{
 if(!s.site||!s.sitePower||s.sitePower.mode!==s.lightingMode)return [];
 return electricalDevices(s.site).filter(d=>(!near||near(d))&&liveVisibility(s,d.p));
}
export function nearbyElectricalDevices(s:Session,a:TeamActor,at:Pt):readonly ElectricalDevice[]{
 if(!s.site||!s.sitePower||s.sitePower.mode!==s.lightingMode)return [];
 return electricalDevices(s.site).filter(d=>controlPosition(at,d.p)<=POWER_CONTROL_REACH&&liveVisibility(s,d.p)&&
  !!powerContactStandpoint(s,a,at,d.controls[0])).sort((x,y)=>controlPosition(at,x.p)-controlPosition(at,y.p)||x.id.localeCompare(y.id));
}
