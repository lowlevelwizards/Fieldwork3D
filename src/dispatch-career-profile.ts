/** CP0/CP1 contracts. A profile is not a live campaign and cannot issue assets.
 * Existing department.successful is the single progression counter.
 * The new profile must not be activated until the live no-primary boundary passes. */
import {authorizedChapter,type AuthorizationState} from './dispatch-career-authorizations.ts';
import type {DispatchDepartmentV1} from './dispatch-department.ts';
export const DISPATCH_PATROL_PROFILE=Object.freeze({version:1,id:'patrol-career'} as const);
export type DispatchPatrolProfile=typeof DISPATCH_PATROL_PROFILE;
export function validDispatchPatrolProfile(raw:unknown):raw is DispatchPatrolProfile{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
 const v=raw as Record<string,unknown>;
 return Object.keys(v).length===2&&v.version===1&&v.id==='patrol-career';
}
export const DISPATCH_PATROL_START=Object.freeze({
 referenceId:'us-police-polo-2020',officers:2,funds:300,hostileLimit:2,
 sidearm:'glock-g19-gen3',supplies:Object.freeze({medical:3,ammo:120,flash:0,wedges:0,cuffs:12})
} as const);
export const DISPATCH_CAREER_CHAPTERS=[
 {id:'patrol',label:'Patrol',successful:0,roster:2,deployment:2},
 {id:'enhanced',label:'Enhanced Response',successful:3,roster:4,deployment:3},
 {id:'tactical',label:'Tactical Response',successful:7,roster:6,deployment:4},
 {id:'special',label:'Special Operations',successful:12,roster:9,deployment:6},
 {id:'established',label:'Established Unit',successful:20,roster:12,deployment:8}
] as const;
export function projectDispatchCareerChapter(department:Pick<DispatchDepartmentV1,'successful'>){
 const n=department.successful;
 if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid successful response count');
 let index=0;
 for(let i=1;i<DISPATCH_CAREER_CHAPTERS.length;i++)if(n>=DISPATCH_CAREER_CHAPTERS[i].successful)index=i;
 const chapter=DISPATCH_CAREER_CHAPTERS[index];
 const next=DISPATCH_CAREER_CHAPTERS[index+1]??null;
 return {chapter,next,remaining:next?next.successful-n:0};
}

/** CP2: stable milestone IDs derived from the existing lifetime counter. */
export const DISPATCH_CAREER_MILESTONES=[
 {id:'patrol-personal',successful:1,label:'Personal equipment'},
 {id:'patrol-medical',successful:2,label:'Patrol equipment upgrade'},
 {id:'enhanced',successful:3,label:'Enhanced Response'},
 {id:'enhanced-attachments',successful:4,label:'Equipment expansion'},
 {id:'enhanced-protection',successful:5,label:'Protective equipment'},
 {id:'enhanced-preparation',successful:6,label:'Specialist preparation'},
 {id:'tactical',successful:7,label:'Tactical Response'},
 {id:'tactical-armory',successful:9,label:'Armory expansion'},
 {id:'special',successful:12,label:'Special Operations'},
 {id:'special-equipment',successful:15,label:'Specialist equipment'},
 {id:'established',successful:20,label:'Established Unit'},
 {id:'established-development',successful:25,label:'Continued development'}
] as const;
export type DispatchCareerMilestoneId=typeof DISPATCH_CAREER_MILESTONES[number]['id'];
export type DispatchProgressionReceipt=Readonly<{version:1;successfulBefore:number;successfulAfter:number;milestones:readonly DispatchCareerMilestoneId[]}>;
const validCount=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=1000000;
export function dispatchProgressionReceipt(before:number,after:number):DispatchProgressionReceipt{
 if(!validCount(before)||!validCount(after)||after<before||after-before>1)throw Error('Invalid career progression interval');
 return {version:1,successfulBefore:before,successfulAfter:after,milestones:DISPATCH_CAREER_MILESTONES.filter(m=>m.successful>before&&m.successful<=after).map(m=>m.id)};
}
export function validDispatchProgressionReceipt(raw:unknown):raw is DispatchProgressionReceipt{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
 const r=raw as Record<string,unknown>;
 if(Object.keys(r).length!==4||r.version!==1||!validCount(r.successfulBefore)||!validCount(r.successfulAfter)||
 r.successfulAfter<r.successfulBefore||r.successfulAfter-r.successfulBefore>1||!Array.isArray(r.milestones))return false;
 const actual=r.milestones;
 const expected=dispatchProgressionReceipt(r.successfulBefore,r.successfulAfter).milestones;
 return actual.length===expected.length&&expected.every((id,i)=>actual[i]===id);
}
type CareerContext={dispatchAuthorizations?:AuthorizationState;dispatchCareerProfile?:DispatchPatrolProfile;dispatchDepartment?:Pick<DispatchDepartmentV1,'successful'>;rules?:{template:string}};
export function dispatchCareerProgress(c:CareerContext){
 if(c.rules?.template!=='dispatch'||!validDispatchPatrolProfile(c.dispatchCareerProfile)||!c.dispatchDepartment)return null;
 const n=c.dispatchDepartment.successful;
 const chapterProjection=c.dispatchAuthorizations?projectDispatchCareerChapter({successful:DISPATCH_CAREER_CHAPTERS[authorizedChapter(c.dispatchAuthorizations)].successful}):projectDispatchCareerChapter(c.dispatchDepartment);
 return {...chapterProjection,successful:n,
 earned:DISPATCH_CAREER_MILESTONES.filter(m=>m.successful<=n),
 upcoming:DISPATCH_CAREER_MILESTONES.find(m=>m.successful>n)??null};
}
