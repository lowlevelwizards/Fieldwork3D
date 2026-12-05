/** Build 23.00: physical compatibility contract for specialized entry tools.
 * This pure gate does not mutate door state, inventory or visibility.
 */
import type {Door,Pt} from './breach-core.ts';
import {doorSecuredFrom} from './breach-door-security.ts';
import {INSPECTION_SECONDS} from './breach-information.ts';
export type EntryTool='pick'|'pry'|'cut'|'wedge'|'unwedge'|'breach'|'prepare-charge'|'activate-charge'|'inspect'|'mark-location';
/** One shared GO-time wedge contact duration; render sampling only reads it. */
export const WEDGE_PLACEMENT_SECONDS=1.1;
/** Arbitrary game interaction duration, not a physical device model. */
export const CHARGE_UI_SECONDS=1;
export type EntryToolVerdict={allowed:boolean;reason:string;seconds:number;
 noise:number;damage:number};
const allow=(seconds:number,noise:number,damage=0):EntryToolVerdict=>
 ({allowed:true,reason:'',seconds,noise,damage});
const deny=(reason:string):EntryToolVerdict=>
 ({allowed:false,reason,seconds:0,noise:0,damage:0});
export function entryToolVerdict(door:Door,tool:EntryTool,actorPosition?:Pt):EntryToolVerdict{
 const style=door.style??'wood';
 const kind=door.kind??'hinged';
 const gated=style==='mesh-gate'||style==='screen';
 const reinforced=style==='steel'||style==='reinforced'||style==='fire';
 const open=!!door.open;
 if(tool==='inspect')return kind==='hinged'?allow(INSPECTION_SECONDS,0):deny('INSPECTION NOT AVAILABLE');
 if(tool==='mark-location')return deny('SELECT A LOCATION');
 if(tool==='prepare-charge'||tool==='activate-charge'){
  if(kind!=='hinged'||door.open||door.latchBroken||door.wedged)return deny('UTILITY NOT COMPATIBLE');
  if(tool==='prepare-charge')return door.chargePrepared?deny('UTILITY ALREADY PREPARED'):allow(CHARGE_UI_SECONDS,0);
  return door.chargePrepared?allow(CHARGE_UI_SECONDS,0):deny('NO PREPARED UTILITY');
 }
 if(tool==='unwedge')return door.wedged?allow(.7,30):deny('NOT WEDGED');
  if(tool==='pick'){
    if(kind!=='hinged')return deny('NO MECHANICAL HANDLE LOCK');
    if(open)return deny('ALREADY OPEN');
    if(door.wedged||door.jammed)return deny('DOOR PHYSICALLY OBSTRUCTED');
    return door.locked&&(!actorPosition||doorSecuredFrom(door,actorPosition))?
      allow(reinforced?8.5:5.5,18):deny('NOT LOCKED FROM THIS SIDE');
  }
 if(tool==='wedge'){
  if(kind!=='hinged')return deny('DOOR DOES NOT SWING');
  if(door.latchBroken)return deny('DAMAGED DOOR');
  if(open||(door.openFraction??0)>.08)return deny('CLOSE FIRST');
  if(door.wedged)return deny('ALREADY WEDGED');
  return allow(WEDGE_PLACEMENT_SECONDS,25);
 }
 if(door.latchBroken)return deny('LATCH ALREADY FAILED');
 if(open)return deny('ALREADY OPEN');
 if(door.wedged)return deny('WEDGE BLOCKS ENTRY');
 if(tool==='cut'){
  if(!gated)return deny('NO CUTTABLE FASTENER');
  if(kind==='shutter')return deny('SHUTTER CONTROL REQUIRED');
  return allow(3.8,105,.9);
 }
 if(tool==='pry'){
  if(kind==='shutter'||kind==='sliding')return deny('UNSUPPORTED MECHANISM');
  if(reinforced)return allow(6.2,165,.7);
  return allow(gated?5.5:3.4,115,1.15);
 }
 if(tool==='breach'){
  if(kind==='shutter'||kind==='sliding')return deny('UNSUPPORTED MECHANISM');
  return allow(reinforced?4.1:2.2,340,reinforced?1.4:2.5);
 }
 return deny('UNKNOWN METHOD');
}
