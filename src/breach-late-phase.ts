/** P2: one authored, bounded environment beat during a fictional mission.
 * Existing mission completion, electrical controls and replay own their
 * respective state; this only schedules a single scenario event. */
import type {Session} from './breach-game.ts';
import {encounterRng} from './worldgen/encounter-rng.ts';
import {siteLightingTopology} from './equipment-site-lighting.ts';
import {setSiteCircuitPower,type SitePowerCircuit} from './equipment-site-power.ts';

export type LatePhaseBeat=
 | {kind:'lighting';at:number;revision:number;circuit:SitePowerCircuit;on:boolean;resolved:boolean}
 | {kind:'priority';at:number;resolved:boolean};
function latePlan(s:Pick<Session,'site'|'manualCloseout'|'missingRecoveryTargetId'|'squadExtractionRequired'>){
 if(!s.site||s.site.training||s.manualCloseout||s.missingRecoveryTargetId)return;
 const plan=s.site.encounter?.latePhase;
 // Legacy Quick Play ends when its objective carrier arrives; do not promise
 // a full-squad timed objective in a mode without full-squad closeout.
 return plan==='priority-window-v1'&&!s.squadExtractionRequired?undefined:plan;
}
function prioritySeconds(s:Pick<Session,'site'>):number{
 const size=s.site?.scale;
 return size==='large'||size==='expanded'?75:size==='small'?45:60;
}
export function latePhaseBrief(s:Pick<Session,'site'|'manualCloseout'|'missingRecoveryTargetId'|'squadExtractionRequired'>):string|undefined{
 const plan=latePlan(s);
 if(plan==='unstable-lighting-v1')return 'Unstable local supply: lighting may change during extraction.';
 if(plan==='priority-window-v1')return 'Optional priority departure: complete extraction within '+prioritySeconds(s)+'s of securing the objective. Keep everyone safe; the exit remains available.';
}
export function priorityDepartureText(s:Pick<Session,'latePhaseBeat'|'seconds'>):string{
 const beat=s.latePhaseBeat;
 return beat?.kind==='priority'&&!beat.resolved&&s.seconds<=beat.at?
  ' · PRIORITY '+Math.max(0,Math.ceil(beat.at-s.seconds))+'s':'';
}
export function priorityDepartureMet(s:Pick<Session,'latePhaseBeat'|'seconds'|'phase'|'mission'>):boolean{
 const beat=s.latePhaseBeat;
 return beat?.kind==='priority'&&!beat.resolved&&s.phase==='won'&&s.mission==='done'&&s.seconds<=beat.at;
}
/** Only ordinary property fixtures are eligible. Public lighting, backup,
 * access-control power and manual player choices are not overridden. */
export function armLatePhase(s:Session):void{
 if(s.latePhaseBeat||s.phase!=='running'||!s.site)return;
 const plan=latePlan(s);
 if(plan==='priority-window-v1'){
  s.latePhaseBeat={kind:'priority',at:s.seconds+prioritySeconds(s),resolved:false};
  return;
 }
 if(plan!=='unstable-lighting-v1'||!s.sitePower||s.sitePower.revision!==0)return;
 const power=s.sitePower,doors=new Set(s.doors.flatMap(d=>d.powerCircuit?[d.powerCircuit]:[]));
 const fixtures=siteLightingTopology(s.site).filter(f=>!f.failed&&!f.emergencyOnly&&
  f.kind!=='street'&&!f.propertyExterior&&f.mainCircuit!=='backup:emergency'&&!doors.has(f.mainCircuit)&&
  Object.hasOwn(power.circuits,f.mainCircuit)&&(power.switches[f.switchId??f.id]??true));
 const circuits=[...new Set(fixtures.map(f=>f.mainCircuit))].sort();
 if(!circuits.length)return;
 const on=circuits.filter(id=>power.circuits[id]);
 // When supplied, one existing light circuit may drop out. If supply is
 // already unavailable on all eligible circuits, a single one may return.
 const pool=on.length?on:circuits;
 const seed=s.site.encounter?.seed??s.site.seed;
 const circuit=pool[Math.floor(encounterRng(seed,1078)()*pool.length)];
 const delay=8+Math.floor(encounterRng(seed,1079)()*7);
 s.latePhaseBeat={kind:'lighting',at:s.seconds+delay,revision:power.revision,circuit,on:!power.circuits[circuit],resolved:false};
}
/** Returns only a public environmental event; never exposes fixture or
 * actor positions. Rechecking revision avoids undoing player interventions. */
export function advanceLatePhase(s:Session):'interrupted'|'restored'|'priority-expired'|undefined{
 const beat=s.latePhaseBeat;
 if(!beat||beat.resolved||s.phase!=='running'||s.mission!=='extract'||s.seconds<beat.at)return;
 if(beat.kind==='priority'&&s.seconds<=beat.at)return;
 beat.resolved=true;
 if(beat.kind==='priority')return 'priority-expired';
 if(s.sitePower?.revision!==beat.revision||!setSiteCircuitPower(s,beat.circuit,beat.on))return;
 return beat.on?'restored':'interrupted';
}
