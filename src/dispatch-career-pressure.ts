/** C0: immutable funded-career offer envelope. All decisions occur before
 * deployment; no dependency on selected squad, gear or live combat. */
import type {CampaignState} from './campaign-state.ts';
import {CAREER_CASE_BANDS,validCareerCaseBand,type CareerCaseBand} from './dispatch-career-case-band.ts';
import {encounterRng} from './worldgen/encounter-rng.ts';
export type CareerPressure=Readonly<{version:1;tier:1|2|3|4}>;
export function validCareerPressure(value:unknown):value is CareerPressure{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const p=value as Record<string,unknown>;
 return Object.keys(p).length===2&&p.version===1&&[1,2,3,4].includes(p.tier as number);
}
export function careerPressureFor(c:CampaignState|undefined):CareerPressure|undefined{
 if(!c?.dispatchAuthorizations||!c.dispatchCareerProfile||!c.dispatchDepartment)return undefined;
 const d=c.dispatchDepartment,n=d.successful+Math.floor((d.responses-d.successful)/3);
 return n<3?undefined:{version:1,tier:n>=25?4:n>=12?3:n>=7?2:1};
}
const WEIGHTS=[[35,50,15,0,0],[30,25,40,5,0],[30,15,25,25,5],[30,10,20,25,15]] as const;
export function pressureBandAllowed(p:CareerPressure,band:unknown):band is CareerCaseBand{
 return validCareerCaseBand(band)&&WEIGHTS[p.tier-1][band]>0;
}
export function samplePressureBand(seed:number,p:CareerPressure,standing:number,nonRoutine=false):CareerCaseBand{
 const weights:number[]=WEIGHTS[p.tier-1].map((w,i)=>i===0&&nonRoutine||standing<35&&i>1?0:w);
 let roll=encounterRng(seed,1151)()*weights.reduce((a,b)=>a+b,0);
 for(let i=0;i<weights.length;i++){roll-=weights[i];if(roll<0)return i as CareerCaseBand;}
 return 0;
}
export function pressureCaseShape(seed:number,band:CareerCaseBand,p?:CareerPressure){
 const spec=CAREER_CASE_BANDS[band];
 if(!p)return {scale:spec.scale,risk:spec.risk,reward:spec.reward};
 const size=encounterRng(seed,1152)(),risk=encounterRng(seed,1153)();
 const scale: 'small'|'standard'|'expanded'=band===0?'small':band===1?size<.65?'small':'standard':
  band===2?size<.25?'small':size<.93||p.tier===1?'standard':'expanded':
  band===3?size<.55?'standard':'expanded':size<.25?'standard':'expanded';
 const disclosedRisk:1|2|3=band<=1?1:band===2?risk<.20?1:2:band===3?risk<.35?2:3:3;
 return {scale,risk:disclosedRisk,reward:spec.reward};
}
const POPULATION=[[1,3],[1,4],[2,6],[2,8],[3,12]] as const;
export function pressurePopulation(band:CareerCaseBand){return {min:POPULATION[band][0],max:POPULATION[band][1]};}
export function pressureLightWeights(p:CareerPressure){return [[.15,.30],[.25,.35],[.30,.35],[.30,.35]][p.tier-1];}
