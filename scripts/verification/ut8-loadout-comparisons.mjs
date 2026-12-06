/** Pair existing identical-seed probes by actual equipment profile. Do not
 * confuse terminal success or a cleared queue with a completed move. */
const profiles=['light','standard','loaded','shield'];
const delta=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?a-b:null;
export function compareLoadoutProbes(rows){
 const groups=new Map();
 for(const row of rows){
  const key=[row.seed,row.mission,row.actualArchetype].join(':');
  if(!groups.has(key))groups.set(key,new Map());
  const group=groups.get(key);
  if(group.has(row.profile))throw Error('Duplicate profile in '+key);
  group.set(row.profile,row);
 }
 const pairs=[],incomplete=[];
 const extract=row=>{
  const q=row.report,a=q.issued[0],actor=q.pending.find(x=>x.id===a.id);
  return {profile:row.profile,phase:q.phase,stage:q.mission,ticks:q.ticks,kg:a.burden?.kg??null,mobility:a.mobility,
   leadHealth:actor?.health??null,completed:q.outcomeCounts.completed??0,failed:q.outcomeCounts.failed??0,
   casualtyAssociated:q.outcomeCounts['casualty-associated-removal']??0,unexplained:q.issues.length,
   liveMovingSeconds:q.actorSecondsByState.moving??0,waitingSeconds:q.actorSecondsByState.waiting??0,
   pending:actor?.orders.length??null,receipts:q.receipts,
   extracted:q.accountability?.extracted.length??null,livingLeftBehind:q.accountability?.livingLeftBehind.length??null};
 };
 for(const [key,group] of groups){
  if(!profiles.every(p=>group.has(p))){incomplete.push({key,available:[...group.keys()]});continue;}
  const values=profiles.map(p=>extract(group.get(p))),base=values[1];
  pairs.push({key,rows:values,relativeToStandard:values.filter(v=>v.profile!=='standard').map(v=>({
   profile:v.profile,kg:delta(v.kg,base.kg),mobility:delta(v.mobility,base.mobility),
   movingSeconds:delta(v.liveMovingSeconds,base.liveMovingSeconds),waitingSeconds:delta(v.waitingSeconds,base.waitingSeconds),
   health:delta(v.leadHealth,base.leadHealth),phase:v.phase,standardPhase:base.phase,
   sameTerminalOutcome:v.phase===base.phase&&['won','lost'].includes(v.phase),
   note:'Aggregate squad movement can differ with stage and survival; not a controlled speed or protection estimate.'
  }))});
 }
 return {schema:1,pairs,incomplete,limitations:['Profiles are paired by seed, mission and archetype, not by identical realized combat or duration.','Whole-squad movement seconds include all active members; not per-operator arrival.','No ranking of equipment effectiveness from bounded route probes.']};
}
