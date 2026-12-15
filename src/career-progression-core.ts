/** Shared bounded career arithmetic and ordered capability eligibility.
 * Content, standing thresholds, and grant policies belong to profiles. */
export const clampCareer=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
export const advanceCareerStanding=(standing:number,delta:number)=>clampCareer(standing+delta,0,100);
export const advanceCareerMerit=(merit:number,delta:number,maximum:number)=>clampCareer(merit+delta,0,maximum);
export type CareerGate=Readonly<{id:string;standing:number;merit:number;successful:number;requires:readonly string[]}>;
export function eligibleCareerGate(gate:CareerGate,earned:readonly string[],standing:number,merit:number,successful:number){
 return !earned.includes(gate.id)&&gate.requires.every(id=>earned.includes(id))&&standing>=gate.standing&&merit>=gate.merit&&successful>=gate.successful;
}
export const careerNetFunding=(allocation:number,support:number,overhead:number)=>allocation+support-overhead;
export const careerWhole=(value:unknown,max:number):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max;
