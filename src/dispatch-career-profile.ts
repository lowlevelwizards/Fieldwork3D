/** CP0/CP1 contracts. A profile is not a live campaign and cannot issue assets.
 * Existing department.successful is the single progression counter.
 * The new profile must not be activated until the live no-primary boundary passes. */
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
 sidearm:'glock-g19-gen3',supplies:Object.freeze({medical:3,ammo:120,flash:0,wedges:0,cuffs:0})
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
