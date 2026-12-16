/** C0 diagnostic-only events. Not saved, not consulted by the planner,
 * and allocated only when an observer is attached to the motion recorder. */
import type {StepReason,FootPhase} from './breach-footsteps.ts';
export type GaitDiagnosticEvent=
 | {kind:'decision';time:number;mode:string;status:'down'|'busy'|'cadence'|'phase'|'rest'|'threshold'|'retry-wait'}
 | {kind:'support';time:number;mode:string;pelvisYaw:number;motorYaw:number;reach:{index:0|1;current:number;projected:number;margin:number}[];phases:FootPhase[]}
 | {kind:'request';time:number;mode:string;index:0|1;reason:StepReason;accumulated:number;threshold:number}
 | {kind:'candidate';time:number;index:number;mode:string;position:{x:number;y:number};
    veto:'geometry'|'reach'|'side'|'outline'|'swing'|'environment-sweep'|'accepted'}
 | {kind:'result';time:number;mode:string;index:number;reason:StepReason;valid:boolean;
    starvations:number;steps:number;phases:FootPhase[];pelvisYaw:number;motorYaw:number};
export type GaitDiagnosticSink=(event:GaitDiagnosticEvent)=>void;
