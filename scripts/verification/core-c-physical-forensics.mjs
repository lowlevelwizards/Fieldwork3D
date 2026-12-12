/** CORE C0/C1 forensic report: existing audit remains the sole physical
 * measurement. Do not recalculate arrivals or convert cancelled/pending
 * orders to success. Classify exact witnesses and preserve original goals.
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export function physicalForensics(report){
 assert.ok(Number.isInteger(report.ticks)&&report.ticks>0&&report.rows?.length);
 const rows=[],seen=new Set();
 for(const site of report.rows)for(const mode of site.modes){
  for(const op of mode.operators){
   const id=[site.seed,mode.mode,op.id].join('/');
   assert.ok(!seen.has(id),'duplicate physical witness '+id);seen.add(id);
   const cancel=(mode.d329CancelDoorWitness??[]).findLast(w=>
    w.actor===op.id&&op.lastFailedOrder&&
    w.failedOrder?.id===op.lastFailedOrder.id&&
    Math.abs(w.failedOrder.at-op.lastFailedOrder.at)<.05)??null;
   const settle=(mode.entryLandingEvidence??[]).filter(e=>e.actorId===op.id);
   const block=(mode.physicalBlockEvidence??[]).filter(e=>(e.operator??e.actor)===op.id);
   const sources=Object.fromEntries(Object.entries(mode.routeTransitions?.byActor??{}).filter(([key])=>key.startsWith(op.id+':')));
   const actualLocked=!!cancel?.actualSelectedDoor?.locked;
   const outcome=op.arrived?(op.failedOrders>0||op.outcome==='cancelled'?'arrived-after-cancellation':'arrived'):op.outcome==='cancelled'?
    actualLocked?'selected-locked-door':'cancelled-without-selected-lock':
    op.remainingOrders>0?'pending':mode.accepted===0?'unplanned':'drained-unreached';
   rows.push({id,site:site.archetype,seed:site.seed,mode:mode.mode,actor:op.id,
    outcome,reportedOutcome:op.outcome,arrived:op.arrived,goal:op.goal,
    position:op.position,remaining:op.remaining,accepted:mode.accepted,
    activeOrder:op.activeOrderDetails??null,remainingOrders:op.remainingOrders,
    failedOrders:op.failedOrders,lastFailedOrder:op.lastFailedOrder,
    retries:op.retries,blockedSeconds:op.blockedSeconds,
    longestStillSeconds:op.longestStillSeconds,blocker:op.lastBlocker,
    selectedDoor:cancel?.actualSelectedDoor??null,cancel,settle,
    lastBlock:block.at(-1)??null,
    finalFeasibility:(mode.coreCUnresolved??[]).find(x=>x.actor===op.id)?.feasibility??null,sources});
  }
 }
 assert.equal(rows.filter(x=>x.arrived).length,report.summary.physicalArrivals,'arrival census mismatch');
 const counts={};for(const row of rows)counts[row.outcome]=(counts[row.outcome]??0)+1;
 return {schema:1,ticks:report.ticks,corpus:report.corpus??null,
  archivedSiteProvenance:report.archivedSiteProvenance??null,
  summary:report.summary,progress:report.progressSummary??null,
  route:report.routeQualitySummary??null,counts,rows};
}
export function comparePhysicalForensics(base,candidate){
 assert.equal(candidate.ticks,base.ticks);assert.equal(candidate.corpus,base.corpus);
 assert.deepEqual(candidate.archivedSiteProvenance,base.archivedSiteProvenance,'archived world inputs differ');
 assert.deepEqual(candidate.rows.map(x=>[x.id,x.site,x.goal]),base.rows.map(x=>[x.id,x.site,x.goal]),
  'changed authored physical workload');
 const transitions=candidate.rows.flatMap((after,i)=>{
  const before=base.rows[i];
  return before.outcome!==after.outcome||before.remainingOrders!==after.remainingOrders?
   [{id:before.id,before:before.outcome,after:after.outcome,remainingBefore:before.remaining,
    remainingAfter:after.remaining,selectedBefore:before.selectedDoor,selectedAfter:after.selectedDoor}]:[];
 });
 // Release exception policy: compare against actual main rather than
 // silently weakening the independently reported absolute D3/A8 gates.
 // A previously failing actor may improve, but must not acquire a new
 // unresolved failure type, lose a physical success or be hidden by a
 // newly invented cancellation. Cost is deterministic search count,
 // not noisy runner wall-clock measurements.
 const regressions=[];
 for(const key of ['exceptions','invalidPositions','corruptedPlans',
  'physicsStepViolations','unboundedManeuverAttempts','arrivedDespiteCancellation',
  'physicallyPendingOperators','unreachedDrainedOperators','stallEpisodes','retries']){
  const before=base.summary[key],after=candidate.summary[key];
  assert.ok(Number.isFinite(before)&&Number.isFinite(after),'missing physical metric '+key);
  if(after>before)regressions.push({metric:key,before,after});
 }
 for(const key of ['acceptedFour','completedFour','physicalArrivals','physicalCompletedFour','successfulFour']){
  const before=base.summary[key],after=candidate.summary[key];
  assert.ok(Number.isFinite(before)&&Number.isFinite(after),'missing physical metric '+key);
  if(after<before)regressions.push({metric:key,before,after});
 }
 for(const [key,before,after] of [
  ['suspectedLoops',base.progress?.suspectedLoops,candidate.progress?.suspectedLoops],
  ['sustainedStill',base.progress?.sustainedStill,candidate.progress?.sustainedStill],
  ['routeSearches',base.route?.searches,candidate.route?.searches]]){
  assert.ok(Number.isFinite(before)&&Number.isFinite(after),'missing comparison metric '+key);
  if(after>before)regressions.push({metric:key,before,after});
 }
 for(const [i,after] of candidate.rows.entries()){
  const before=base.rows[i];
  if(after.outcome!==before.outcome&&after.outcome!=='arrived')
   regressions.push({actor:after.id,before:before.outcome,after:after.outcome});
  if(after.failedOrders>before.failedOrders)
   regressions.push({actor:after.id,metric:'failedOrders',before:before.failedOrders,after:after.failedOrders});
  if(after.outcome==='selected-locked-door'&&before.outcome==='selected-locked-door'&&
     after.selectedDoor?.id!==before.selectedDoor?.id)
   regressions.push({actor:after.id,metric:'changed selected locked door',before:before.selectedDoor?.id,after:after.selectedDoor?.id});
 }
 return {schema:1,base:base.counts,candidate:candidate.counts,transitions,regressions,
  lostArrivals:transitions.filter(r=>r.before==='arrived'&&r.after!=='arrived'),
  gainedArrivals:transitions.filter(r=>r.before!=='arrived'&&r.after==='arrived')};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const [basePath,candidatePath,output]=process.argv.slice(2);
 const load=path=>physicalForensics(JSON.parse(readFileSync(path,'utf8')));
 const base=load(basePath),candidate=load(candidatePath);
 const comparison=comparePhysicalForensics(base,candidate);
 writeFileSync(output,JSON.stringify({base,candidate,comparison},null,2)+'\n');
 console.log('CORE_C_PHYSICAL_COMPARISON',JSON.stringify(comparison));
 for(const row of candidate.rows.filter(x=>x.outcome==='pending'||x.outcome==='drained-unreached'))
  console.log('CORE_C_UNRESOLVED',JSON.stringify({id:row.id,position:row.position,goal:row.goal,remaining:row.remaining,blocker:row.blocker,retries:row.retries,activeOrder:row.activeOrder,settle:row.settle,lastBlock:row.lastBlock?.routeFeasibility??null,finalFeasibility:row.finalFeasibility}));
 // Fail on lost real arrivals independently of the unchanged D3 gates.
 assert.equal(comparison.lostArrivals.length,0,'CORE C lost a previously arrived actor');
 assert.deepEqual(comparison.regressions,[],'CORE C must not worsen exact-main physical outcomes or deterministic search cost');
}
