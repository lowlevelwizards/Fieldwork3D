/** L1.2: one deterministic physical control description for UI, 2D/3D
 * and fixed-step order execution. Existing architectural wall attachments
 * are the primary anchors; authored K1 sites receive explicit practice
 * stations. No collision geometry or random per-frame placement.
 */
import type {Site} from './breach-site.ts';
import type {PlanNode} from './breach-plan.ts';
import type {SitePowerState} from './equipment-site-power.ts';
import type {Pt} from './breach-core.ts';
import {electricalScope,scopedLightingCircuit,scopeDisplay} from './worldgen/electrical-scope.ts';
import {roomContainsPoint,roomFloorPoint} from './worldgen/room-footprint.ts';
import {siteLightingTopology} from './equipment-site-lighting.ts';
import {MAIN_LIGHT_CIRCUITS,BACKUP_LIGHT_CIRCUIT,
 type SitePowerCircuit} from './equipment-site-power.ts';
export type SitePowerControl={
 id:string;kind:'breaker'|'switch';p:Pt;roomId:string;
 circuit?:SitePowerCircuit;fixtureId?:string;
 /** A source wall prop ID, or synthetic training station. */
 sourceDetailId?:string;
};
export const POWER_CONTROL_REACH=43;
export const POWER_ACTION_SECONDS=.65;
const electrical=(kind:string)=>kind==='breaker-panel'||kind==='electrical-box';
const wallSwitch=(kind:string)=>kind==='light-switch';
const center=roomFloorPoint;
const memo=new WeakMap<Site,readonly SitePowerControl[]>();
export function sitePowerControls(site:Site):readonly SitePowerControl[]{
 const saved=memo.get(site);
 if(saved)return saved;
 const lights=siteLightingTopology(site);
 const fixtureByRoom=new Map(lights.filter(f=>!f.emergencyOnly&&!f.switchId&&!f.propertyExterior&&f.kind!=='street').map(f=>[f.roomId,f.id]));
 const controls:SitePowerControl[]=[];
 const used=new Set<string>();
 const details=site.wallDetails??[];
 // Each existing wall-mounted switch is bound to the local room's
 // actual light; spare wall attachments remain decorative.
 for(const detail of details){
  if(!wallSwitch(detail.kind))continue;
  const fixtureId=fixtureByRoom.get(detail.roomId);
  if(!fixtureId||(!site.electricalLayout&&used.has(fixtureId)))continue;
  used.add(fixtureId);
  controls.push({id:site.electricalLayout?'switch:'+detail.id:'switch:'+fixtureId,kind:'switch',
   roomId:detail.roomId,p:{x:detail.x,y:detail.y},
   fixtureId,sourceDetailId:detail.id});
 }
 // Training sites and archived sites with no decorated walls need an
 // explicit, physically visible practice switch instead of a ghost action.
 if(!site.electricalLayout&&!details.length)for(const light of lights){
  const room=site.rooms.find(r=>r.id===light.roomId);
  if(!room)continue;
  const corner={x:room.x+Math.min(16,room.w*.14),y:room.y+Math.min(16,room.h*.14)};
  controls.push({id:'switch:'+light.id,kind:'switch',
   roomId:room.id,p:roomContainsPoint(room,corner)?corner:center(room),fixtureId:light.id});
 }
 // A real breaker panel is shared by multiple labeled circuits. The
 // click context chooses the specific circuit before authoring a command.
 const panels=site.electricalLayout?details.filter(d=>electrical(d.kind)&&!d.exterior):[details.find(d=>electrical(d.kind))];
 const room=site.rooms.find(r=>r.kind==='hall')??site.rooms[0];
 for(const panel of panels)if(panel||(!site.electricalLayout&&room)){
  const p=panel?{x:panel.x,y:panel.y}:center(room!);
  const roomId=panel?.roomId??room!.id;
  const owner=site.rooms.find(r=>r.id===roomId);
  const scope=site.electricalLayout&&owner?electricalScope(owner):'main';
  const scopes=site.electricalLayout?(panel?.powerScopes??[scope]):['main'];
  const circuits=[...new Set(scopes.flatMap((key):SitePowerCircuit[]=>key==='main'?[...MAIN_LIGHT_CIRCUITS,
    ...(lights.some(f=>f.backupEligible||f.emergencyOnly)?[BACKUP_LIGHT_CIRCUIT]:[])]:[`zone:${key}`]))];
  for(const circuit of circuits.filter(c=>!c.startsWith('zone:')||(lights.some(f=>f.mainCircuit===c)||site.doors.some(d=>d.powerCircuit===c))))
   controls.push({id:'breaker:'+circuit,kind:'breaker',
    roomId,p:{...p},circuit,sourceDetailId:panel?.id});
 }
 // The bounded mobile palette offers circuit panels first (including
 // emergency backup), then the local switch. Stable per-site ordering.
 controls.sort((a,b)=>
  Number(a.kind==='switch')-Number(b.kind==='switch'));
 // Always one immutable candidate list per site. It can be reused across
 // context queries, drawing and the order motor without repeated allocations.
 memo.set(site,controls);
 return controls;
}
export const controlPosition=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function powerControlAt(site:Site,id:string):SitePowerControl|undefined{
 return sitePowerControls(site).find(control=>control.id===id);
}
export function currentControlState(
 control:SitePowerControl,circuits:Readonly<Record<SitePowerCircuit,boolean>>,
 switches:Readonly<Record<string,boolean>>):boolean{
 return control.kind==='breaker'?
  !!circuits[control.circuit!]:switches[control.fixtureId!]!==false;
}

/** Explicit physical command labels shared by planning and execution feedback. */
export function powerControlLabel(site:Site,control:SitePowerControl):string{
 if(control.kind==='switch')return 'ROOM LIGHT';
 if(control.circuit==='mains:0')return site.electricalLayout?'GENERAL LIGHTS':'MAINS A';
 if(control.circuit==='mains:1')return site.electricalLayout?'SERVICE LIGHTS':'MAINS B';
 if(control.circuit?.startsWith('zone:'))return scopeDisplay(site,control.circuit.slice(5)).toUpperCase()+' LIGHTS';
 return 'EMERGENCY';
}
/** Project only the selected operator's authored history; never predict another
 * actor's execution or mutate current power. Shared local switches match by
 * fixture identity, not their physical wall plate ID. */
export function plannedPowerControlState(site:Site,power:SitePowerState,control:SitePowerControl,plan:readonly PlanNode[],afterNodeId?:number):boolean{
 let on=currentControlState(control,power.circuits,power.switches);
 for(const order of plan){
  if(order.kind==='interact'&&(order.interaction==='power-on'||order.interaction==='power-off')&&order.objectId){
   const prior=powerControlAt(site,order.objectId);
   if(prior&&prior.kind===control.kind&&(control.kind==='breaker'?prior.circuit===control.circuit:prior.fixtureId===control.fixtureId))on=order.interaction==='power-on';
  }
  if(afterNodeId!==undefined&&order.id===afterNodeId)break;
 }
 return on;
}
