/** UT8 offline evidence; never invoked by production gameplay. */
export const TICK=1/60;
const counts=a=>({completed:a.completedOrders??0,failed:a.failedOrders??0});
export const orderIdentity=n=>n.kind==='flash'?'throwable:'+(n.utilityItem??'flashbang'):n.kind==='tool'?'tool:'+(n.toolMethod??'unknown'):n.kind==='interact'?'interaction:'+(n.interaction??'unknown'):n.kind==='door'?'door:'+(n.method??'unknown'):n.kind;
export function actorWitness(a){
 return {id:a.id,p:{...a.p},health:a.health,activeNode:a.activeNode,...counts(a),
  lastFailedOrder:a.lastFailedOrder?{...a.lastFailedOrder}:null,
  plan:a.plan.map(n=>({id:n.id,kind:n.kind,identity:orderIdentity(n),p:{...n.p}}))};
}
export function compareOrderWitness(before,after,tolerance=12){
 const completed=after.completed-before.completed,failed=after.failed-before.failed;
 const remaining=new Set(after.plan.map(n=>n.id));
 const removed=before.plan.filter(n=>!remaining.has(n.id));
 const events=[];
 const casualtyAssociated=before.health>0&&after.health<=0&&completed===0&&failed===0;
 // Multiple removals can occur in a tick (e.g. generated coordination).
 // Never assign aggregate counters to an individual without evidence.
 const single=removed.length===1&&completed>=0&&failed>=0&&completed+failed===1;
 for(const n of removed){
  const distance=n.kind==='move'?Math.hypot(after.p.x-n.p.x,after.p.y-n.p.y):null;
  const outcome=single&&failed===1&&after.lastFailedOrder?.id===n.id?'failed':
   single&&completed===1?(distance!==null&&distance>tolerance?'completed-unreached':'completed'):casualtyAssociated?'casualty-associated-removal':'unattributed-removal';
  events.push({id:n.id,identity:n.identity,outcome,distance,
   ...(outcome==='failed'?{reason:after.lastFailedOrder.reason}:outcome==='casualty-associated-removal'?{reason:'health crossed zero on the same sampled tick; exact clear path unverified'}:{})});
 }
 return {completed,failed,events,unattributed:removed.length!==completed+failed+events.filter(e=>e.outcome==='casualty-associated-removal').length||events.some(e=>e.outcome==='unattributed-removal')};
}
export function percentiles(values){
 const sorted=[...values].sort((a,b)=>a-b);
 const at=p=>sorted.length?sorted[Math.floor((sorted.length-1)*p)]:null;
 return {count:sorted.length,p50:at(.5),p95:at(.95),max:sorted.at(-1)??null};
}
export function newEvidence(){
 const attempts=[],orders=[],states={},stateReasons={},stageTransitions=[],timings=[],issues=[],slowSteps=[];
 let liveActorTicks=0,downActorTicks=0;
 let ticks=0,priorStage=null;
 return {
  attempts,orders,issues,
  attempt(label,actor,accepted,at=null,mission=null){attempts.push({label,actor,accepted:!!accepted,at,mission});},
  stage(at,mission,phase){const current=mission+'|'+phase;if(current!==priorStage){stageTransitions.push({at,mission,phase});priorStage=current;}},
  sample({before,after,statuses,ms,mission,phase,at}){
   ticks++;timings.push(ms);
   this.stage(at,mission,phase);
   if(ms>=16.67){slowSteps.push({at,ms,mission,phase});slowSteps.sort((a,b)=>b.ms-a.ms);if(slowSteps.length>20)slowSteps.pop();}
   const next=new Map(after.map(a=>[a.id,a]));
   for(const a of before){
    const b=next.get(a.id);
    if(!b){issues.push({at,actor:a.id,reason:'actor no longer in deployed witness'});continue;}
    if(!Number.isFinite(b.p.x)||!Number.isFinite(b.p.y))issues.push({at,actor:b.id,reason:'nonfinite position'});
    const delta=compareOrderWitness(a,b);
    if(delta.completed<0||delta.failed<0)issues.push({at,actor:b.id,reason:'counter regression'});
    for(const e of delta.events)orders.push({actor:b.id,at,...e});
    if(delta.unattributed)issues.push({at,actor:b.id,reason:'unattributed queue removal',completed:delta.completed,failed:delta.failed});
   }
   for(const s of statuses){
    if(s.reason==='down'){downActorTicks++;continue;}
    liveActorTicks++;
    states[s.kind]=(states[s.kind]??0)+1;
    const key=s.kind+':'+s.reason;stateReasons[key]=(stateReasons[key]??0)+1;
   }
  },
  finish(){
   const outcomeCounts={};
   for(const e of orders)outcomeCounts[e.outcome]=(outcomeCounts[e.outcome]??0)+1;
   return {ticks,simulatedSeconds:ticks*TICK,attempts:[...attempts],orders:[...orders],outcomeCounts,
    actorSecondsByState:Object.fromEntries(Object.entries(states).map(([k,v])=>[k,v*TICK])),
    actorSecondsByReason:Object.fromEntries(Object.entries(stateReasons).map(([k,v])=>[k,v*TICK])),
    stageTransitions:[...stageTransitions],liveActorSeconds:liveActorTicks*TICK,downActorSeconds:downActorTicks*TICK,hostStepMs:percentiles(timings),slowSteps:[...slowSteps],issues:[...issues]};
  }
 };
}
