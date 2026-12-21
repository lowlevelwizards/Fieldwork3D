import {normalizeMapSize} from '../map-size.ts';
import {pressurePopulation} from '../dispatch-career-pressure.ts';
import {CAREER_CASE_BANDS,validCareerCaseBand} from '../dispatch-career-case-band.ts';
/** Contextual armed population budgets independent of number of room cells.
 * Physical placement limits are handled separately by the spawn solver. */
import type {Site} from '../breach-site.ts';
import type {EncounterContext,EncounterPremise} from './encounter-types.ts';
import {encounterRng} from './encounter-rng.ts';
import {hostileMinimumForContract} from './encounter-population-contract.ts';
const modifiers:Record<EncounterPremise,number>={
 routine:0,'after-hours':-1.1,hideout:1.2,guarded:1.6,
 disturbance:.4,defensive:3.1,vacant:-1.9,incident:1.1
};
/** Extra budget is a small progression step, never a new minimum.
 * Routine / quiet orders and earlier contracts retain their existing counts. */
export function operationsPopulationBonus(site:Pick<Site,'scale'|'seed'>,
 context:EncounterContext,premise:EncounterPremise):number{
 const band=context.operationsPacing;
 if(!band||band==='opening'||validCareerCaseBand(context.careerBand)||(context.risk??1)===1||
    premise==='vacant'||premise==='after-hours')return 0;
 if(band==='veteran'&&normalizeMapSize(site.scale)==='large'&&context.risk===3)
  return encounterRng(context.seed??site.seed,317)()<.30?3:2;
 return 1;
}

export function chooseHostileBudget(site:Site,context:EncounterContext,
 premise:EncounterPremise):number{
 const zones=new Set(site.rooms.filter(r=>r.kind==='room').map(r=>r.zoneId??r.id));
 const area=site.rooms.filter(r=>r.kind==='room')
   .reduce((sum,r)=>sum+r.w*r.h,0);
 const capacity=site.identity?.capacity??Math.max(1,zones.size);
 const activity=site.identity?.activity;
 const risk=context.risk??1;
 const mean=1.25+.20*zones.size+.22*Math.sqrt(area/18000)+
   .15*capacity+modifiers[premise]+
   (risk===3?1.2:risk===2?.45:0)+
   (activity==='busy'?.45:activity==='quiet'?-.35:0);
 const rng=encounterRng(context.seed??site.seed,2);
 // Broad overlapping bands and occasional credible upper-tail incidents.
 const variation=(rng()+rng()-1)*3.2+(rng()<.045?2:0);
 const minimum=hostileMinimumForContract({
   mission:context.mission??'clear',premise,risk,careerBand:context.careerBand,pressure:context.pressure
 });
 // New pressure cases sample broad overlapping population independently
 // of property size and disclosed risk, with a small context-dependent bias.
 if(context.pressure&&validCareerCaseBand(context.careerBand)){
  const band=context.careerBand,{min,max}=pressurePopulation(band);
  const sample=encounterRng(context.seed??site.seed,1154);
  const roll=sample(),typical=[2,3,5,7,10][band];
  const n=roll<.09?max:min+Math.floor(sample()*(typical-min+1));
  const bias=sample()<.38?(['guarded','hideout','defensive'].includes(premise)?1:
   ['after-hours','vacant'].includes(premise)?-1:0):0;
  return Math.max(min,Math.min(max,n+bias));
 }
 // The case constraint cannot override mandatory objective population.
 const limit=validCareerCaseBand(context.careerBand)?CAREER_CASE_BANDS[context.careerBand].max:Number.isInteger(context.hostileLimit)&&context.hostileLimit!>=0?
  Math.max(minimum,Math.min(12,context.hostileLimit!)):12;
 const bonus=operationsPopulationBonus(site,context,premise);
 const bounded=(n:number)=>Math.min(12,Math.min(limit,n)+bonus);
 // Some patrol calls have a single armed occupant, even in properties whose
 // legacy room-based mean would always saturate the two-person ceiling.
 if(context.careerBand===0&&encounterRng(context.seed??site.seed,91)()<.40)return 1;
 // Only a small, seeded subset of genuinely quiet low-risk non-capture
 // missions may have no armed defenders. Everyone else retains the existing
 // encounter budget, bounded by the mission's explicit hard minimum.
 if(minimum===0){
   if(encounterRng(context.seed??site.seed,29)()<.34&&
     context.presence!=='heavy')return 0;
   // Empty sites are a deliberate scenario, not an accidental consequence
   // of a negative low-occupancy average and random round-to-zero.
   const sampled=Math.max(1,Math.min(12,Math.round(mean+variation)));
   return bounded(context.presence==='light'?Math.max(1,Math.round(sampled*.6)):
     context.presence==='heavy'?Math.min(12,Math.round(sampled*1.4)+1):sampled);
 }
 const sampled=Math.max(minimum,Math.min(12,Math.round(mean+variation)));
 return bounded(context.presence==='light'?Math.max(minimum,Math.round(sampled*.6)):
   context.presence==='heavy'?Math.min(12,Math.round(sampled*1.4)+1):sampled);
}
