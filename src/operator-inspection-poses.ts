/** Presentation-only poses, independent of gameplay and thumbnail defaults. */
export const INSPECTION_POSES=[
 {id:'low',label:'Low ready',posture:'stand',handlingOverride:'low'},
 {id:'high',label:'High ready',posture:'stand',handlingOverride:'high'},
 {id:'ready',label:'Ready',posture:'stand',handlingOverride:'ready'},
 {id:'crouch',label:'Crouched',posture:'crouch',handlingOverride:'low'}
] as const;
export type InspectionPoseId=typeof INSPECTION_POSES[number]['id'];
export function inspectionPose(id:unknown){return INSPECTION_POSES.find(p=>p.id===id);}
export function inspectionPoseFrame(id:InspectionPoseId,held:boolean,thumbnail=false,forceHeld=false){
 const pose=thumbnail?INSPECTION_POSES[0]:inspectionPose(id)??INSPECTION_POSES[0];
 return {posture:pose.posture,handlingOverride:pose.handlingOverride,unarmedPreview:!(held||forceHeld)};
}
