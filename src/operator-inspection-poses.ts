/** Shared readiness identities for player inspection and deterministic Lab tracks. */
import type {LabTrack} from './breach-lab-tracks.ts';
import type {Handling} from './breach-weapon-pose.ts';
export const READY_INSPECTION_TRACKS=[
 {label:'HIGH READY',mode:'high',track:'high-ready'},
 {label:'LOW READY',mode:'low',track:'low-ready'},
 {label:'READY',mode:'ready',track:'ready'},
 {label:'SHORT STOCK',mode:'short',track:'short-stock'},
 {label:'POINT SHOOT',mode:'point',track:'point-shoot'},
 {label:'ACTIVE AIM',mode:'ads',track:'active-aim'}
] as const satisfies readonly {label:string;mode:Handling;track:LabTrack}[];
export const LAB_HANDLING_BY_TRACK:Readonly<Partial<Record<LabTrack,Handling>>>=
 Object.freeze(Object.fromEntries(READY_INSPECTION_TRACKS.map(p=>[p.track,p.mode])));
export const INSPECTION_POSES=[
 {id:'low',label:'Low ready',posture:'stand',handlingOverride:READY_INSPECTION_TRACKS[1].mode,track:READY_INSPECTION_TRACKS[1].track},
 {id:'high',label:'High ready',posture:'stand',handlingOverride:READY_INSPECTION_TRACKS[0].mode,track:READY_INSPECTION_TRACKS[0].track},
 {id:'ready',label:'Ready',posture:'stand',handlingOverride:READY_INSPECTION_TRACKS[2].mode,track:READY_INSPECTION_TRACKS[2].track},
 {id:'crouch',label:'Crouched',posture:'crouch',handlingOverride:READY_INSPECTION_TRACKS[1].mode,track:'crouch'}
] as const;
// Studio-only sight presentation is not an extra legacy menu or simulation mode.
const STUDIO_SIGHT_POSE={id:'sight',label:'Sight inspection',posture:'stand',handlingOverride:READY_INSPECTION_TRACKS[5].mode,track:READY_INSPECTION_TRACKS[5].track} as const;
export type InspectionPoseId=typeof INSPECTION_POSES[number]['id']|typeof STUDIO_SIGHT_POSE.id;
export function inspectionPose(id:unknown){return id==='sight'?STUDIO_SIGHT_POSE:INSPECTION_POSES.find(p=>p.id===id);}
export function inspectionPoseFrame(id:InspectionPoseId,held:boolean,thumbnail=false,forceHeld=false){
 const pose=thumbnail?INSPECTION_POSES[0]:inspectionPose(id)??INSPECTION_POSES[0];
 return {posture:pose.posture,handlingOverride:pose.handlingOverride,unarmedPreview:!(held||forceHeld)};
}
