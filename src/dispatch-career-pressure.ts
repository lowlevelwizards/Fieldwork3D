/** C0: immutable funded-career offer envelope. All decisions occur before
 * deployment; no dependency on selected squad, gear or live combat. */
import type {CampaignState} from './campaign-state.ts';
import {CAREER_CASE_BANDS,validCareerCaseBand,type CareerCaseBand} from './dispatch-career-case-band.ts';
import {encounterRng} from './worldgen/encounter-rng.ts';
export type IndependentPressure=Readonly<{version:1;tier:1|2|3|4}>;
export type InvestigationPressure=Readonly<{version:2;depth:2|3|4;parentBand:CareerCaseBand;unresolved:boolean}>;
export type CareerPressure=IndependentPressure|InvestigationPressure;
export function investigationBand(p:InvestigationPressure):CareerCaseBand{
 return Math.min(4,Math.max(p.depth,p.parentBand+1)) as CareerCaseBand;
}
export function validCareerPressure(value:unknown):value is CareerPressure{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const p=value as Record<string,unknown>;
 return p.version===1?Object.keys(p).length===2&&[1,2,3,4].includes(p.tier as number):
  p.version===2&&Object.keys(p).length===4&&[2,3,4].includes(p.depth as number)&&validCareerCaseBand(p.parentBand)&&typeof p.unresolved==='boolean';
}
export function careerPressureFor(c:CampaignState|undefined):IndependentPressure|undefined{
 if(!c?.dispatchAuthorizations||!c.dispatchCareerProfile||!c.dispatchDepartment)return undefined;
 const d=c.dispatchDepartment,n=d.successful+Math.floor((d.responses-d.successful)/3);
 return n<2?undefined:{version:1,tier:n>=22?4:n>=11?3:n>=6?2:1};
}
const WEIGHTS=[[28,42,30,0,0],[25,20,40,15,0],[25,12,25,28,10],[25,10,20,25,20]] as const;
export function pressureBandAllowed(p:CareerPressure,band:unknown):band is CareerCaseBand{
 return validCareerCaseBand(band)&&(p.version===2?band===investigationBand(p):WEIGHTS[p.tier-1][band]>0);
}
export function samplePressureBand(seed:number,p:IndependentPressure,standing:number,nonRoutine=false):CareerCaseBand{
 const weights:number[]=WEIGHTS[p.tier-1].map((w,i)=>i===0&&nonRoutine||standing<35&&i>1?0:w);
 let roll=encounterRng(seed,1151)()*weights.reduce((a,b)=>a+b,0);
 for(let i=0;i<weights.length;i++){roll-=weights[i];if(roll<0)return i as CareerCaseBand;}
 return 0;
}
export function pressureCaseShape(seed:number,band:CareerCaseBand,p?:CareerPressure){
 const spec=CAREER_CASE_BANDS[band];
 if(!p)return {scale:spec.scale,risk:spec.risk,reward:spec.reward};
 const size=encounterRng(seed,1152)(),risk=encounterRng(seed,1153)();
 if(p.version===2){
  const scale:'standard'|'expanded'=p.depth===4||size<(band===4?.80:band===3?.55:.18)?'expanded':'standard';
  const risk:2|3=p.depth>=3||band>=3?3:2;
  return {scale,risk,reward:spec.reward};
 }
 const scale: 'small'|'standard'|'expanded'=band===0?'small':band===1?size<.65?'small':'standard':
  band===2?size<.25?'small':size<.93||p.tier===1?'standard':'expanded':
  band===3?size<.55?'standard':'expanded':size<.25?'standard':'expanded';
 const disclosedRisk:1|2|3=band<=1?1:band===2?risk<.20?1:2:band===3?risk<.35?2:3:3;
 return {scale,risk:disclosedRisk,reward:spec.reward};
}
const POPULATION=[[1,3],[1,4],[2,6],[2,8],[3,12]] as const;
export function pressurePopulation(band:CareerCaseBand){return {min:POPULATION[band][0],max:POPULATION[band][1]};}
export function pressureLightWeights(p:CareerPressure){return [[.15,.30],[.25,.35],[.30,.35],[.30,.35]][(p.version===2?p.depth:p.tier)-1];}
