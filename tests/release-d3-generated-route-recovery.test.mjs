import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
function audit(siteIndex){
 const output=execFileSync(process.execPath,[
  'scripts/audit-r7-squad-execution.mjs','11','2700',
  '--site-index='+siteIndex,'--progress','--route-transitions',
  '--entry-settle-witness','--d329-cancellation-door-witness'
 ],{cwd:root,maxBuffer:16*1024*1024,timeout:90000,encoding:'utf8'});
 const report=JSON.parse(output);
 for(const key of ['exceptions','invalidPositions','corruptedPlans',
  'physicsStepViolations','unboundedManeuverAttempts','arrivedDespiteCancellation'])
  assert.equal(report.summary[key],0,key);
 return report.rows[0];
}

test('Retail stuck MOVE physically reaches unchanged goal through a real portal prefix',()=>{
 const row=audit(3);
 assert.equal(row.seed,31084);
 const run=row.modes.find(m=>m.mode==='authored');
 const rook=run.operators.find(a=>a.id==='rook');
 assert.deepEqual(rook.goal,{x:130.5,y:512});
 assert.equal(rook.outcome,'arrived');
 assert.equal(rook.failedOrders,0);
 assert.ok(run.routeTransitions.byActor['rook:initial-portal-recovery']>0);
 for(const actor of ['moss','vale']){
  const op=run.operators.find(a=>a.id===actor);
  assert.equal(op.outcome,'cancelled','do not change other actors’ lock outcome');
  assert.match(op.lastFailedOrder.reason,/DOOR LOCKED/);
 }
});

test('Garage generated lane physically reaches its committed landing without fallback completion',()=>{
 const row=audit(5);
 assert.equal(row.seed,31110);
 const run=row.modes.find(m=>m.mode==='entry');
 assert.equal(run.arrivals,4);
 const ash=run.operators.find(a=>a.id==='ash');
 assert.equal(ash.failedOrders,0);
 const completed=run.entryLandingEvidence.filter(e=>e.actorId==='ash');
 assert.equal(completed.length,1);
 assert.equal(completed[0].source,'order-completed');
 assert.deepEqual(completed[0].originalGoal,ash.goal);
 assert.ok(ash.remaining<=5,'body physically reaches the committed landing');
});

test('Utility MOVE keeps its original GO and takes a legal alternative to a witnessed lock',()=>{
 const row=audit(9);
 assert.equal(row.seed,31162);
 const run=row.modes.find(m=>m.mode==='authored');
 const lock=run.endDoorStates.find(d=>d.id==='D7');
 assert.equal(lock.locked,true);
 assert.equal(lock.open,false);
 assert.equal(run.arrivals,4);
 for(const id of ['rook','moss']){
  const op=run.operators.find(a=>a.id===id);
  assert.equal(op.failedOrders,0);
  assert.equal(op.goal.y,155);
  assert.ok(op.remaining<=5);
  assert.ok(run.routeTransitions.byActor[id+':door-escape-future-portal']>0,
   id+' needs the alternative portal in this fixed world');
 }
});
