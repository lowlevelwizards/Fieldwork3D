/** Deterministic contextual dwell, without consuming global combat RNG. */
export function routineDwellSeconds(
 actorId:string,activity:string,stop:number,visit:number,patience=.5):number{
 let hash=2166136261;
 const key=actorId+'/'+activity+'/'+stop+'/'+Math.floor(visit/3);
 for(let i=0;i<key.length;i++)
  hash=Math.imul(hash^key.charCodeAt(i),16777619)>>>0;
 const variation=((hash>>>0)%1000)/1000;
 const base=activity==='patrolling'?1.1:
  activity==='inspecting'?1.8:activity==='working'?2.3:2;
 return Math.round((base+variation*1.55)*(.8+.4*Math.max(0,Math.min(1,patience)))*100)/100;
}

/** EB8: quiet people keep their real assigned activity. Do not make an
 * idle occupant seek a fighting position in the absence of evidence. */
export function ambientStationary(activity:string|undefined,role:string|undefined):boolean{
 return activity==='idle'||activity==='inspecting'||activity==='working'||
   activity==='seated'||activity==='resting'||activity==='talking'||
   activity==='watching'&&role!=='patrol';
}
export function contextualRoutineDwell(actorId:string,activity:string,stop:number,visit:number,patience=.5):number{
 const dwell=routineDwellSeconds(actorId,activity,stop,visit,patience);
 return activity==='inspecting'||activity==='working'?dwell+1.5:
   activity==='patrolling'?dwell+.65:dwell+2;
}

/** Bounded backoff for consecutive failed ambient stops, not for intentional dwell. */
export const routineFailurePause=(failures:number)=>Math.min(16,4*Math.max(1,Math.min(4,failures)));

/** Initial ambient pause preserves the existing random draw, but lets
 * individual patience shape the quiet rhythm. No effect on reactive actions. */
export function personalityOpeningDwell(baseline:number,patience=.5):number{
 return Math.round(Math.min(8,Math.max(.5,baseline*(.75+.5*Math.max(0,Math.min(1,patience)))))*100)/100;
}

/** Pressure-case rhythm is seeded by the person and visit, not the simulation
 * random stream. Quiet routines can pause longer without inventing tasks. */
export function individualRoutineDwell(seed:number,actorId:string,activity:string,
 stop:number,visit:number,patience=.5,contextual=true):number{
 const baseline=(contextual?contextualRoutineDwell:routineDwellSeconds)(actorId,activity,stop,visit,patience);
 let h=(2166136261^seed)>>>0;
 for(const ch of actorId+'/'+activity+'/'+stop+'/'+visit)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;
 const sample=(h>>>0)/4294967296;
 return Math.round(Math.min(12,Math.max(.7,baseline*(.75+sample*.8)))*100)/100;
}
