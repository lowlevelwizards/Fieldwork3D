import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {newSession,enemies,team,stepSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {enableNpcJobTrace,readNpcJobTrace,summarizeNpcJobTrace,enableNpcActivityDiagnostics,readNpcActivityDiagnostics,noteNpcJob} from '../src/breach-npc-activity-diagnostics.ts';
import {commitNpcJob,finishNpcJob,markNpcJobAction} from '../src/breach-ai-task-state.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

test('AI6 read-only summary distinguishes open, completed, failed, interrupted and partial episodes',()=>{
 const s=newSession(),a=enemies(s)[0];
 assert.equal(summarizeNpcJobTrace(s).events,0);
 enableNpcJobTrace(s);s.seconds=1;
 commitNpcJob(s,a,'routine','first visit',true);
 s.seconds=1.5;markNpcJobAction(s,a);finishNpcJob(s,a,'completed','arrived');
 commitNpcJob(s,a,'routine','another visit',true);finishNpcJob(s,a,'failed','no route');
 commitNpcJob(s,a,'routine','third visit',true);
 commitNpcJob(s,a,'orient','changed action',true);
 const before=readNpcJobTrace(s),summary=summarizeNpcJobTrace(s);
 assert.equal(summary.chosen,4);assert.equal(summary.open,1);
 assert.deepEqual(summary.outcomes,{completed:1,failed:1,interrupted:1});
 assert.equal(summary.meanFirstActionSeconds,.5);assert.equal(summary.unmatchedOutcomes,0);
 assert.deepEqual(readNpcJobTrace(s),before);
 for(let i=0;i<2050;i++)noteNpcJob(s,a,'route-retry');
 assert.ok(summarizeNpcJobTrace(s).dropped>0);
 assert.equal(summarizeNpcJobTrace(s).events,2048);
 enableNpcJobTrace(s,false);assert.equal(summarizeNpcJobTrace(s).events,0);
 enableNpcJobTrace(s);finishNpcJob(s,a,'completed','end captured mid-episode');
 assert.equal(summarizeNpcJobTrace(s).unmatchedOutcomes,1);
 activateSite(null);
});

const view=s=>enemies(s).map(a=>[a.id,a.p.x,a.p.y,a.heading,a.encounterActivity,a.watch?.x,a.watch?.y]);
for(const [archetype,seed] of [['house',5103],['motel',5104]])test('AI6 generated '+archetype+' completes ordinary activity and preserves seeks',t=>{
 const context={mission:'hold',premise:'routine',livingNpc:true,presence:'heavy'};
 const site=generateSite(seed,'medium',undefined,context,{archetype});
 const s=newSession(0,seed,'true-blind','medium','hold',site,context);
 try{
  s.phase='running';s.started=true;for(const a of team(s))a.firePolicy='hold';
  enableNpcJobTrace(s);enableNpcActivityDiagnostics(s);
  const initial=snapshot(s),first=view(s);
  const n=600,policy=[];
  for(let i=0;i<n;i++)stepSession(s,1/60,(phase,ms)=>{if(phase.endsWith('/enemy-policy'))policy.push(ms)});
  const summary=summarizeNpcJobTrace(s),activity=readNpcActivityDiagnostics(s);
  assert.equal(summary.dropped,0);assert.equal(summary.unmatchedOutcomes,0);
  assert.equal(summary.chosen,summary.open+Object.values(summary.outcomes).reduce((a,b)=>a+b,0));
  assert.ok(summary.outcomes.completed>0);
  assert.ok(activity.some(r=>r.arrivals>0));
  const final=snapshot(s),last=view(s);
  assert.notDeepEqual(last,first);
  applyReplayFrame(s,initial);assert.deepEqual(view(s),first);
  applyReplayFrame(s,final);assert.deepEqual(view(s),last);
  applyReplayFrame(s,initial);assert.deepEqual(view(s),first);
  if(archetype==='house'){
   const pair=initial.actors.find(a=>a.encounterActivity==='talking');assert.ok(pair);
   const actor=enemies(s).find(a=>a.id===pair.id);
   assert.equal(actor.encounterActivity,'talking');
   const legacy=structuredClone(initial);
   for(const frame of legacy.actors)delete frame.encounterActivity;
   applyReplayFrame(s,legacy);
   assert.equal(actor.encounterActivity,undefined,'legacy seek must not retain future activity');
  }
  t.diagnostic(JSON.stringify({archetype,actors:enemies(s).length,summary,
    arrivals:activity.reduce((n,r)=>n+r.arrivals,0),failures:activity.reduce((n,r)=>n+r.routeFailures+r.motorBlocks,0),
    policyMsPerTick:policy.reduce((a,b)=>a+b,0)/n}));
 }finally{activateSite(null);}
});

test('AI6 diagnostics do not change quiet-world simulation or recorded activity',()=>{
 const seed=5103,context={mission:'hold',premise:'routine',livingNpc:true,presence:'heavy'};
 const run=enabled=>{
  const site=generateSite(seed,'medium',undefined,context,{archetype:'house'});
  const s=newSession(0,seed,'true-blind','medium','hold',site,context);
  try{
   s.phase='running';s.started=true;for(const a of team(s))a.firePolicy='hold';
   if(enabled){enableNpcJobTrace(s);enableNpcActivityDiagnostics(s);}
   for(let i=0;i<360;i++)stepSession(s,1/60);
   return {view:view(s),actors:enemies(s).map(a=>({id:a.id,job:a.intent,nav:a.nav,routineIndex:a.routineIndex})),
    doors:s.doors.map(d=>[d.id,d.open,d.openFraction])};
  }finally{activateSite(null);}
 };
 assert.deepEqual(run(true),run(false));
});
