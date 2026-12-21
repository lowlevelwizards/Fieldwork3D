import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,stepSession} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {activateSite} from '../src/breach-core.ts';
import {npcIdentity} from '../src/breach-ai-identity.ts';
import {enableNpcJobTrace,readNpcJobTrace} from '../src/breach-npc-activity-diagnostics.ts';
const p=(x,y)=>({x,y});
const wall=(ax,ay,bx,by)=>({a:p(ax,ay),b:p(bx,by)});
function scene(mode){
 const primary={id:'primary',...wall(220,100,220,148),open:false,openedAt:0};
 const alternate={id:'alternate',...wall(100,240,148,240),open:false,openedAt:0,locked:mode==='blocked'};
 const doors=mode==='single'?[primary]:[primary,alternate];
 const rooms=[{id:'a',x:40,y:40,w:180,h:200},{id:'b',x:220,y:40,w:160,h:200},{id:'c',x:40,y:240,w:180,h:140}].map(r=>({...r,kind:'room',tone:1}));
 const walls=[wall(40,40,380,40),wall(380,40,380,240),wall(380,240,220,240),wall(220,240,220,380),wall(220,380,40,380),wall(40,380,40,40),
  wall(220,40,220,100),wall(220,148,220,240),...(mode==='single'?[wall(40,240,220,240)]:[wall(40,240,100,240),wall(148,240,220,240)])];
 const site={seed:31063,name:'Room change fixture',layout:'open',training:false,rooms,roomCount:3,walls,doors,cover:[],windows:[],entrance:p(320,130),spawn:[p(320,130),p(340,160),p(340,190),p(340,215)],enemies:[p(160,120),p(180,150),p(100,165),p(125,350)],enemyHeadings:[0,0,0,0],objective:p(350,210),extract:p(350,80),bounds:{minX:0,minY:0,maxX:420,maxY:420}};
 const s=newSession(0,undefined,'true-blind','standard','clear',site,{forceContext:'military',operationsOpposition:'eastern'});
 s.phase='running';s.started=true;s.seconds=2;
 for(const a of team(s))a.firePolicy='hold';
 const [reporter,watcher,support,remote]=enemies(s);
 for(const a of enemies(s))Object.assign(a,{encounterGroupId:'test',personality:'guard',encounterRole:'sentry',encounterReadiness:'attentive',encounterActivity:'watching',encounterRoutine:[],lastReportAt:s.seconds,encounterReactionUntil:0,npcIdentity:npcIdentity(12,a.id,'test','sentry','defensive','regular-force','trained')});
 enableNpcJobTrace(s);
 const report={id:1001,senderId:reporter.id,at:s.seconds,origin:{...reporter.p},estimate:p(270,120),uncertainty:35,deliveredTo:[],source:'auditory'};
 s.reports.push(report);
 return {s,report,watcher,support,remote};
}
for(const mode of ['two','single','blocked'])test('local warning: '+mode+' route yields a real result',t=>{
 const {s,report,watcher,support,remote}=scene(mode);
 try{
  for(let i=0;i<360;i++)stepSession(s,1/60);
  const trace=readNpcJobTrace(s).filter(x=>x.actorId===support.id);
  t.diagnostic(JSON.stringify({roles:report.assignedRoles,delivered:report.deliveredTo,watcher:watcher.p,support:support.p,remote:remote.p,trace:trace.map(x=>[x.at,x.event,x.job.kind,x.job.outcome]),doors:s.doors.map(d=>[d.id,d.open])}));
  assert.equal(report.assignedRoles[watcher.id],'watch');
  assert.equal(report.assignedRoles[support.id],'support');
  assert.ok(!report.deliveredTo.includes(remote.id));
  assert.ok(watcher.p.x<220&&watcher.p.y<240);
  if(mode==='two'){
   assert.ok(support.p.y>240,'support must physically enter another room');
   assert.ok(trace.some(x=>x.event==='outcome'&&x.job.kind==='relocate'&&x.job.outcome==='completed'));
   assert.ok(s.doors.find(d=>d.id==='alternate').open);
   const frame=snapshot(s),visible=()=>({p:{...support.p},heading:support.heading,doors:s.doors.map(d=>[d.open,d.openFraction])});
   const expected=visible();
   for(let i=0;i<12;i++)stepSession(s,1/60);
   applyReplayFrame(s,frame);
   assert.deepEqual(visible(),expected);
  }else{
   assert.ok(support.p.y<240&&support.p.x<220);
   assert.ok(!trace.some(x=>x.event==='chosen'&&x.job.kind==='relocate'));
  }
 }finally{activateSite(null);}
});
test('physical withdrawal reaches another room and remains there after the alarm decays',t=>{
 const {s,support}=scene('two');
 try{
  s.reports=[];support.personality='cautious';support.morale=.4;
  s.noise.push({id:9001,p:p(250,120),radius:1000,time:s.seconds,kind:'gunshot'});
  for(let i=0;i<360;i++)stepSession(s,1/60);
  assert.ok(support.p.y>240);
  const reached={...support.p};
  assert.ok(readNpcJobTrace(s).some(x=>x.actorId===support.id&&x.event==='outcome'&&x.job.kind==='withdraw'&&x.job.outcome==='completed'));
  for(let i=0;i<900;i++)stepSession(s,1/60);
  assert.deepEqual(support.p,reached);
  assert.equal(support.intent.kind,'hold');
  t.diagnostic(JSON.stringify({shelter:reached,heldForSeconds:15}));
 }finally{activateSite(null);}
});
test('a newly blocked door during relocation leads to a bounded failure, not a false arrival',()=>{
 const {s,support}=scene('two');
 try{
  for(let i=0;i<30;i++)stepSession(s,1/60);
  assert.equal(support.intent.kind,'relocate');
  s.doors.find(d=>d.id==='alternate').locked=true;
  for(let i=0;i<800;i++)stepSession(s,1/60);
  const outcomes=readNpcJobTrace(s).filter(x=>x.actorId===support.id&&x.event==='outcome'&&x.job.kind==='relocate');
  assert.ok(outcomes.some(x=>x.job.outcome==='failed'||x.job.outcome==='interrupted'));
  assert.ok(!outcomes.some(x=>x.job.outcome==='completed'));
  assert.ok(support.p.y<240);
 }finally{activateSite(null);}
});
