import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {newSession,team,enemies,stepSession} from '../src/breach-game.ts';
import {enableNpcJobTrace,readNpcJobTrace} from '../src/breach-npc-activity-diagnostics.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {activateSite} from '../src/breach-core.ts';
const state=s=>({actors:enemies(s).map(a=>({id:a.id,p:{...a.p},heading:a.heading})),
 doors:s.doors.map(d=>({id:d.id,open:d.open,fraction:d.openFraction}))});
for(const archetype of ['house','motel'])test('generated '+archetype+' records visible NPC outcomes and replay state',t=>{
 const seed=42,site=generateSite(seed,'small',undefined,{mission:'hold',forceContext:'military',operationsPacing:'opening'},{archetype});
 assert.equal(site.archetype,archetype);
 const s=newSession(0,seed,'true-blind','small','hold',site,{forceContext:'military',operationsOpposition:'eastern'});
 try{
  s.phase='running';s.started=true;s.seconds=2;for(const a of team(s))a.firePolicy='hold';
  enableNpcJobTrace(s);
  const guard=enemies(s)[0];assert.ok(guard);
  const quietStart=performance.now();
  for(let i=0;i<60;i++)stepSession(s,1/60);
  const quietMs=performance.now()-quietStart;
  s.noise.push({id:9001,p:{...guard.p},radius:1000,time:s.seconds,kind:'gunshot'});
  const alarmStart=performance.now();
  for(let i=0;i<180;i++)stepSession(s,1/60);
  const alarmMs=performance.now()-alarmStart,trace=readNpcJobTrace(s);
  const chosen=trace.filter(x=>x.event==='chosen'),completed=trace.filter(x=>x.event==='outcome'&&x.job.outcome==='completed');
  assert.ok(chosen.some(x=>x.job.kind==='hold'||x.job.kind==='withdraw'||x.job.kind==='investigate'));
  assert.ok(completed.some(x=>x.job.kind==='hold'||x.job.kind==='withdraw'));
  assert.ok(trace.some(x=>x.event==='first-action'));
  const frame=snapshot(s),expected=state(s);
  // Advance the real session, then restore its recorded body and door state.
  for(let i=0;i<12;i++)stepSession(s,1/60);
  applyReplayFrame(s,frame);
  assert.deepEqual(state(s),expected);
  t.diagnostic(JSON.stringify({archetype,actors:expected.actors.length,choices:chosen.length,completed:completed.length,
   routeRejections:trace.filter(x=>x.event==='route-rejected').length,
   quietMsPerTick:quietMs/60,alarmMsPerTick:alarmMs/180}));
 }finally{activateSite(null);}
});
