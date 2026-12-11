/** Build 26.01: deterministic, room-aware lighting fixtures and power.
 * Uses the existing physical room program, not arbitrary world-space dots.
 * This is an authoring contract for both tactical illumination and rendering.
 */
import type {Site} from './breach-site.ts';
import {electricalScope,scopedLightingCircuit} from './worldgen/electrical-scope.ts';
import {roomContainsPoint,roomFloorPoint} from './worldgen/room-footprint.ts';
import type {IlluminationSource} from './equipment-light-field.ts';
import type {SitePowerState,SitePowerCircuit} from './equipment-site-power.ts';
export type LightingMode='day'|'evening'|'night'|'blackout'|'emergency';
export type SiteLight={id:string;roomId:string;p:{x:number;y:number};
 kind:'ceiling'|'fluorescent'|'worklight'|'emergency'|'street';
 power:'mains'|'backup';intensity:number;range:number;
 /** Room reflection and cosmetic temperature; absent in legacy programs. */
 indirect?:number;kelvin?:number};
export type SiteLightingProgram={
 mode:LightingMode;ambient:number;fixtures:SiteLight[];
 sources:IlluminationSource[];
};
const LIGHT_CAP=32;
const mod=(v:number,n:number)=>((v%n)+n)%n;
/** Stable potential lights, including currently dark/failed fixtures.
 * The existing planSiteLighting(site,mode) remains byte-for-byte legacy.
 * L1.1 keeps fixture identity independent of active source selection.
 */
export type SiteLightTopology={
 id:string;roomId:string;p:{x:number;y:number};
 kind:SiteLight['kind'];mainCircuit:SitePowerCircuit;
 /** Physical lamp head height for the pooled renderer. */
 height?:number;
 backupEligible:boolean;failed:boolean;intensity:number;range:number;
 switchId?:string;emergencyOnly?:boolean;propertyExterior?:boolean;backupOf?:SitePowerCircuit;
};
const topologyCache=new WeakMap<Site,SiteLightTopology[]>();
export function siteLightingTopology(site:Site):SiteLightTopology[]{
 if(site.electricalLayout){const previous=topologyCache.get(site);if(previous)return previous;}
 const reserved=site.electricalLayout?(site.streetInfrastructure?Math.min(3,site.cover.filter(c=>c.fixture==='street-lamp'&&!c.destroyed&&!c.toppled).length):0)+(site.wallDetails??[]).filter(d=>d.kind==='exterior-lamp').length:0;
 const count=Math.max(0,Math.min(LIGHT_CAP-reserved,site.rooms.length));
 const neglected=site.condition==='vacant'||site.condition==='neglected';
 const result:SiteLightTopology[]=[];
 for(let index=0;index<count;index++){
  const room=site.rooms[index];
  if(room.w<16||room.h<16)continue;
  const purpose=(room.purpose??'').toLowerCase();
  const work=/kitchen|work|garage|storage|shop|utility|maintenance|service/.test(purpose);
  const backup=/hall|corridor|stair|exit|entry|vestibule/.test(purpose)||
   room.kind==='hall';
  const kind=backup&&!site.electricalLayout?'emergency':work?'worklight':
   /office|retail|clinic|warehouse/.test(site.archetype??'')?'fluorescent':'ceiling';
  result.push({
   id:'light:'+room.id,roomId:room.id,
   p:roomFloorPoint(room),
   kind,mainCircuit:site.electricalLayout?(electricalScope(room)!=='main'?scopedLightingCircuit(room): /utility|service|storage|stockroom|kitchen|loading|workshop|equipment|maintenance|parts|laundry|packing|supply/.test(purpose)?'mains:1':'mains:0'):index%2===0?'mains:0':'mains:1',
   backupEligible:backup&&!site.electricalLayout,failed:neglected&&mod(site.seed+index*23,7)<3,
   intensity:work?.66:.56,
   range:Math.max(55,Math.min(160,Math.max(room.w,room.h)*.62))
  });
 }
 if(site.electricalLayout){
  const primary=result.slice();
  const roomIndex=new Map(site.rooms.map(r=>[r.id,r]));
  // Reserve normal primary coverage and exterior sources first; additional
  // sources consume only the remaining existing pool.
  for(const f of primary){
   if(result.length>=LIGHT_CAP-reserved)break;
   const r=roomIndex.get(f.roomId)!;
   const commercial=!['house','townhouse','apartment'].includes(site.archetype??'');
   if(commercial&&(r.kind==='hall'||/hall|entry|exit|vestibule/.test(r.purpose??''))){
    const emergencyPoint={x:f.p.x+(r.w>=r.h?r.w*.28:0),y:f.p.y+(r.h>r.w?r.h*.28:0)};
    result.push({...f,p:roomContainsPoint(r,emergencyPoint)?emergencyPoint:f.p,id:'emergency:'+r.id,kind:'emergency',mainCircuit:'backup:emergency',
     emergencyOnly:true,backupOf:f.mainCircuit,backupEligible:false,failed:false,intensity:.35,range:Math.min(100,f.range)});
   }
  }
  for(const f of primary){
   if(result.length>=LIGHT_CAP-reserved)break;
   const r=roomIndex.get(f.roomId)!;
   if(Math.max(r.w,r.h)<220)continue;
   const p={x:f.p.x+(r.w>=r.h?r.w*.23:0),y:f.p.y+(r.h>r.w?r.h*.23:0)};
   if(roomContainsPoint(r,p)){
    const opposite={x:2*f.p.x-p.x,y:2*f.p.y-p.y};
    if(roomContainsPoint(r,opposite))f.p=opposite;
    result.push({...f,id:f.id+':secondary',p,switchId:f.id,intensity:f.intensity*.6});
   }
  }
  for(const d of site.wallDetails??[])if(d.kind==='exterior-lamp'&&result.length<LIGHT_CAP){
   result.push({id:'light:'+d.id,roomId:'property-exterior',p:{x:d.x+Math.sin(d.angle)*5,y:d.y+Math.cos(d.angle)*5},
    height:d.height,kind:'worklight',mainCircuit:'mains:1',propertyExterior:true,backupEligible:false,failed:false,intensity:.5,range:90});
  }
 }
 if(site.streetInfrastructure){
  const lamps=site.cover.filter(c=>c.fixture==='street-lamp'&&!c.destroyed&&!c.toppled).slice(0,3);
  for(const [index,c] of lamps.entries()){
   if(result.length>=LIGHT_CAP)break;
   const turn=c.orientation??0,dir=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}][turn];
   const depth=turn%2?c.w:c.h;
   result.push({id:'street-light:'+(c.id??c.x+':'+c.y),roomId:'public-street',
    p:{x:c.x+dir.x*depth*1.23,y:c.y+dir.y*depth*1.23},height:97*.954,
    kind:'street',mainCircuit:'mains:1',backupEligible:false,
    failed:neglected&&mod(site.seed+index*23,7)<3,intensity:.62,range:145});
  }
 }
 if(site.electricalLayout)topologyCache.set(site,result);
 return result;
}
/** Modern visual/environmental profile. Stable across switches, no extra RNG.
 * Condition affects working fixture output; room purpose and building era
 * determine color. Legacy topology/preset output remains unchanged. */
export function poweredFixtureProfile(site:Site,f:SiteLightTopology){
 const room=site.rooms.find(r=>r.id===f.roomId);
 const purpose=(room?.purpose??'').toLowerCase();
 const commercial=/office|retail|clinic|warehouse|garage|utility/.test(site.archetype??'');
 const task=/kitchen|bath|restroom|toilet|work|shop|clinic|utility/.test(purpose);
 const sparse=/closet|storage|janitor/.test(purpose);
 const older=site.identity?.era==='older';
 const level=Number.isFinite(site.conditionLevel)?Math.max(0,Math.min(100,site.conditionLevel!)):
  site.condition==='neglected'||site.condition==='vacant'?75:site.condition==='busy'?35:15;
 const upkeep=site.identity?.upkeep;
 const wear=Math.max(.55,1-level*.003-(upkeep==='neglected'?.10:0));
 const variation=.94+mod(site.seed+f.roomId.split('').reduce((n,ch)=>n+ch.charCodeAt(0)*17,0),13)*.01;
 if(f.kind==='street'||f.propertyExterior)return {intensity:f.intensity*wear,range:f.range,indirect:0,kelvin:3200};
 const target=task||commercial?.88:sparse?.67:.79;
 const span=room?Math.hypot(room.w,room.h):f.range;
 return {intensity:Math.min(1,target*wear*variation*(f.switchId ? .6 : 1)),
  range:Math.max(f.range,Math.min(240,span*.78)),
  indirect:(task||commercial?.32:sparse?.20:.27)*wear*variation*(f.switchId ? .4 : 1),
  kelvin:commercial?(older?4000:4700):task?3600:older?2750:3100};
}
/** Slow, deterministic emergency pulse. No wall-clock or per-frame flicker. */
export function emergencyLightPhase(state:SitePowerState|undefined,seconds:number):number{
 return state?.emergencyPattern==='intermittent'&&state.circuits['backup:emergency']?Math.floor(Math.max(0,seconds)/1.5)%2:0;
}
function poweredSiteLighting(site:Site,mode:LightingMode,
 state:SitePowerState,seconds:number):SiteLightingProgram{
 const ambient=mode==='day'?.85:mode==='evening'?.44:
  state.ambientModel==='room-aware'||mode==='night'?.10:mode==='blackout'?.035:.055;
 const fixtures:SiteLight[]=[];
 for(const f of siteLightingTopology(site)){
  if((!f.emergencyOnly&&state.switches[f.switchId??f.id]===false)||((f.kind==='street'||f.propertyExterior)&&mode==='day'))continue;
  if(f.emergencyOnly&&(state.circuits[f.backupOf??'mains:0']||!state.circuits['backup:emergency']))continue;
  const mains=!f.emergencyOnly&&(site.electricalLayout&&f.kind==='street'?(state.publicLighting??true):state.circuits[f.mainCircuit])&&!f.failed;
  const backup=!mains&&(f.emergencyOnly||f.backupEligible)&&state.circuits['backup:emergency']&&
   (!state.ambientModel||!f.failed);
  if(!mains&&!backup)continue;
  const modern=state.ambientModel==='room-aware'?poweredFixtureProfile(site,f):null;
  const emergencyIntensity=emergencyLightPhase(state,seconds)===1?.045:.35;
  fixtures.push({
   id:f.id,roomId:f.roomId,p:f.p,
   kind:backup?'emergency':f.kind,
   power:backup?'backup':'mains',
   intensity:backup?emergencyIntensity:modern?.intensity??f.intensity,range:modern?.range??f.range,
   ...(modern?{indirect:backup?emergencyIntensity*.16:modern.indirect,kelvin:backup?3000:modern.kelvin}:{})
  });
 }
 return {mode,ambient,fixtures,
  sources:fixtures.map(f=>({id:f.id,p:f.p,range:f.range,
   intensity:f.intensity,enabled:true}))};
}
/** No power override means strictly historical preset-only behavior. */
export function planSiteLighting(site:Site,mode:LightingMode='day',
 power?:SitePowerState,seconds=0):SiteLightingProgram{
 if(power&&power.mode===mode)return poweredSiteLighting(site,mode,power,seconds);
 const ambient=mode==='day'?.85:mode==='evening'?.44:
  mode==='night'?.10:mode==='blackout'?.035:.055;
 const fixtureCount=Math.min(LIGHT_CAP,site.rooms.length);
 const fixtures:SiteLight[]=[];
 const condition=site.condition??'occupied';
 const neglected=condition==='vacant'||condition==='neglected';
 for(let index=0;index<fixtureCount;index++){
  const room=site.rooms[index];
  if(room.w<16||room.h<16)continue;
  const purpose=(room.purpose??'').toLowerCase();
  const work=/kitchen|work|garage|storage|shop|utility|maintenance|service/.test(purpose);
  const backup=/hall|corridor|stair|exit|entry|vestibule/.test(purpose)||
   room.kind==='hall';
  const kind=backup?'emergency':work?'worklight':
   /office|retail|clinic|warehouse/.test(site.archetype??'')?'fluorescent':'ceiling';
  const failure=neglected&&mod(site.seed+index*23,7)<3;
  const mainsOn=mode!=='blackout'&&mode!=='emergency'&&!failure;
  const backupOn=(mode==='emergency'||mode==='blackout')&&backup;
  if(!mainsOn&&!backupOn)continue;
  const {x,y}=roomFloorPoint(room);
  const power=backupOn?'backup' as const:'mains' as const;
  fixtures.push({
   id:'light:'+room.id,roomId:room.id,p:{x,y},power,
   kind:backupOn?'emergency':kind,
   intensity:backupOn?.35:work?.66:.56,
   range:Math.max(55,Math.min(160,Math.max(room.w,room.h)*.62))
  });
 }
 // Legacy snapshots without ST metadata retain their exact old light list.
 if(site.streetInfrastructure&&mode!=='day'&&mode!=='blackout'&&mode!=='emergency'){
  for(const f of siteLightingTopology(site))if(f.kind==='street'&&!f.failed)
   fixtures.push({id:f.id,roomId:f.roomId,p:f.p,kind:f.kind,power:'mains',intensity:f.intensity,range:f.range});
 }
 const sources:IlluminationSource[]=fixtures.map(f=>({
  id:f.id,p:f.p,range:f.range,intensity:f.intensity,enabled:true}));
 return {mode,ambient,fixtures,sources};
}
