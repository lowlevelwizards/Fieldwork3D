/** Workbench-only recovery data. Never install this into tactical runtime. */
import {PRESET_IDS,specForPreset,parsePoseLibrary,type PoseLibrary} from './operator-pose-library.ts';
import {POSE_SLOTS,parseRuntimePoseLibrary,type RuntimePoseLibrary} from './breach-runtime-pose-library.ts';
import {WORKBENCH_TARGETS,readWorkbenchPose,type WorkbenchPose} from './operator-pose-workbench.ts';
import type {Handling} from './breach-weapon-pose.ts';
export const WORKBENCH_SESSION_STORAGE='fieldwork.pose-workbench.session.v1';
export type SessionSelection=typeof WORKBENCH_TARGETS[number]|'torso'|'weaponRotation';
export type SessionEdit={pose:WorkbenchPose;slot:Handling;follow:boolean;palms?:[number[],number[]]};
export type WorkbenchSession={version:1;kind:'fieldwork-workbench-session';preset:string;slot:Handling;selection:SessionSelection;fine:boolean;reachAssist:boolean;edits:SessionEdit[]};
export type WorkbenchBackup={version:1;kind:'fieldwork-workbench-backup';session:WorkbenchSession;draft:RuntimePoseLibrary;legacy:PoseLibrary};
const slots=new Set<string>(POSE_SLOTS);
const selections=new Set<string>([...WORKBENCH_TARGETS,'torso','weaponRotation']);
function readEdit(row:SessionEdit):SessionEdit{
 const pose=readWorkbenchPose(JSON.stringify(row.pose));
 if(!PRESET_IDS.has(pose.preset)||specForPreset(pose.preset).weapon!==pose.weapon||!slots.has(row.slot))throw Error('Invalid session pose or stance');
 const palms=row.palms;
 if(palms!==undefined&&(!Array.isArray(palms)||palms.length!==2||palms.some(p=>!Array.isArray(p)||p.length!==3||p.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>180))))throw Error('Invalid session palm angles');
 return {pose,slot:row.slot,follow:row.follow===true,...(palms?{palms}: {})};
}
export function readWorkbenchSession(raw:string):WorkbenchSession{
 if(raw.length>3_000_000)throw Error('Session too large');
 const d=JSON.parse(raw);
 if(d?.version!==1||d.kind!=='fieldwork-workbench-session'||!PRESET_IDS.has(d.preset)||!slots.has(d.slot)||!selections.has(d.selection)||!Array.isArray(d.edits)||d.edits.length>PRESET_IDS.size*slots.size)throw Error('Invalid Workbench session');
 const edits:SessionEdit[]=d.edits.map(readEdit);
 if(new Set(edits.map(e=>e.pose.preset+':'+e.slot)).size!==edits.length)throw Error('Duplicate session pose');
 return {version:1,kind:d.kind,preset:d.preset,slot:d.slot,selection:d.selection,fine:d.fine===true,reachAssist:d.reachAssist===true,edits};
}
export function readWorkbenchBackup(raw:string):WorkbenchBackup{
 if(raw.length>6_000_000)throw Error('Backup too large');
 const d=JSON.parse(raw);
 if(d?.version!==1||d.kind!=='fieldwork-workbench-backup')throw Error('Invalid Workbench backup');
 return {version:1,kind:d.kind,session:readWorkbenchSession(JSON.stringify(d.session)),draft:parseRuntimePoseLibrary(JSON.stringify(d.draft)),legacy:parsePoseLibrary(JSON.stringify(d.legacy))};
}
