/** CP4 immutable fictional mission envelope. No squad-size scaling in play. */
export type CareerCaseBand=0|1|2|3|4;
export const CAREER_CASE_BANDS=[
 {id:0,label:'Patrol',scale:'small',risk:1,min:1,max:2,recommended:2,reward:470},
 {id:1,label:'Enhanced response',scale:'small',risk:1,min:1,max:3,recommended:3,reward:580},
 {id:2,label:'Tactical response',scale:'standard',risk:2,min:2,max:5,recommended:4,reward:700},
 {id:3,label:'Special operations',scale:'expanded',risk:3,min:3,max:8,recommended:6,reward:930},
 {id:4,label:'Established unit',scale:'expanded',risk:3,min:3,max:10,recommended:8,reward:1100}
] as const;
export function validCareerCaseBand(x:unknown):x is CareerCaseBand{
 return typeof x==='number'&&Number.isInteger(x)&&x>=0&&x<=4;
}
export function careerCaseBandForSuccess(successful:number):CareerCaseBand{
 return successful>=20?4:successful>=12?3:successful>=7?2:successful>=3?1:0;
}
