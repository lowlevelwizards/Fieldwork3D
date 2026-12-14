/** Reversible presentation clock for an authored handheld-light toggle. */
export type HandheldLightTransition={from:number;to:0|1;at:number};
export const HANDHELD_LIGHT_SECONDS=.66;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function handheldLightPhase(t:HandheldLightTransition|undefined,desired:boolean,seconds:number):number{
 const end=desired?1:0;
 if(!t||t.to!==end||!Number.isFinite(seconds))return end;
 const duration=HANDHELD_LIGHT_SECONDS*Math.max(.05,Math.abs(t.to-t.from));
 return clamp(t.from+(t.to-t.from)*clamp((seconds-t.at)/duration));
}
export function requestHandheldLightTransition(t:HandheldLightTransition|undefined,desired:boolean,seconds:number):HandheldLightTransition{
 return {from:handheldLightPhase(t,!desired,seconds),to:desired?1:0,at:seconds};
}
