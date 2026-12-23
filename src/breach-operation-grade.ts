/** Shared live grade and campaign consequences. Old receipts are read
 * unchanged; only a recorded authoritative operation score selects this policy. */
export type OperationGrade='S'|'A'|'B'|'C'|'D'|'F';
export type GradedOperation=Readonly<{grade:OperationGrade;score:number}>;
export function operationGrade(score:number):OperationGrade{
 return score>=97?'S':score>=90?'A':score>=80?'B':score>=70?'C':score>=55?'D':'F';
}
export function gradedOperation(r:{grade:string;operationScore?:number}):GradedOperation|null{
 const score=r.operationScore;
 return typeof score==='number'&&Number.isInteger(score)&&score>=0&&score<=100&&r.grade===operationGrade(score)?{score,grade:operationGrade(score)}:null;
}
export const GRADE_CONSEQUENCES:Readonly<Record<OperationGrade,{bonus:number;standing:number;merit:number}>>={
 S:{bonus:90,standing:5,merit:12},
 A:{bonus:75,standing:4,merit:10},
 B:{bonus:50,standing:2,merit:7},
 C:{bonus:30,standing:0,merit:4},
 D:{bonus:10,standing:-3,merit:-2},
 F:{bonus:0,standing:-7,merit:-6}
};

/** Optional frozen ledger from the v3 terminal assessment. Historical reports do
 * not receive a synthetic breakdown on load. */
export function validOperationScoreBreakdown(raw:unknown,score:number|undefined):raw is readonly import('./breach-operations.ts').OperationScoreComponent[]{
 if(!Array.isArray(raw)||raw.length<3||raw.length>32||!Number.isInteger(score))return false;
 return raw.every(x=>x&&typeof x==='object'&&Object.keys(x).length===2&&
  typeof x.label==='string'&&x.label.length>0&&x.label.length<=120&&
  Number.isSafeInteger(x.amount)&&Math.abs(x.amount)<=1000000)&&
  raw.reduce((sum,x)=>sum+x.amount,0)===score;
}
