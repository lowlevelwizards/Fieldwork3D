import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,stepSession,debrief,missionText} from '../src/breach-game.ts';
import {chooseLatePhase} from '../src/worldgen/encounter-late-phase.ts';
import {armLatePhase,advanceLatePhase,latePhaseBrief,priorityDepartureText} from '../src/breach-late-phase.ts';
import {setSessionLightingMode,setSiteCircuitPower} from '../src/equipment-site-power.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {assessOperation} from '../src/breach-operations.ts';
import {generateSite} from '../src/breach-site.ts';

test('new scenario lane is sparse, independent and versioned',()=>{
 const seeds=Array.from({length:128},(_,i)=>i+1);
 const selected=seeds.map(seed=>chooseLatePhase(seed,true,false));
 assert.ok(selected.filter(x=>!x).length>70);
 for(const plan of ['unstable-lighting-v1','priority-window-v1'])
  assert.ok(selected.includes(plan));
 for(const seed of seeds){
  assert.equal(chooseLatePhase(seed,false,false),undefined);
  assert.equal(chooseLatePhase(seed,true,true),undefined);
 }
 const seed=seeds.find(n=>chooseLatePhase(n,true,false)==='priority-window-v1');
 const a=generateSite(seed,'small',undefined,{mission:'clear',livingNpc:true});
 const b=generateSite(seed,'small',undefined,{mission:'clear',livingNpc:true,latePhaseVariety:1});
 assert.equal(a.encounter.latePhase,undefined);
 const {latePhase,...unchanged}=b.encounter;
 assert.equal(latePhase,'priority-window-v1');
 assert.deepEqual(unchanged,a.encounter);
 assert.deepEqual(b.doors,a.doors);
 assert.deepEqual(b.cover,a.cover);
});
function session(plan,mode='night'){
 const s=newSession(0,48151,'full-view','small','clear');
 s.site.encounter.latePhase=plan;
 setSessionLightingMode(s,mode);
 s.operators=team(s);
 s.squadExtractionRequired=true;s.phase='running';s.started=true;s.mission='secure';
 for(const a of s.operators){a.plan=[];a.firePolicy='hold';}
 const a=team(s)[0];
 a.p={...s.scenario.objective};a.priorP={...a.p};
 return s;
}
test('actual objective handoff arms priority clock; expiration does not close operation',()=>{
 const s=session('priority-window-v1');
 assert.match(latePhaseBrief(s),/45s/);
 stepSession(s,1/60);
 assert.equal(s.mission,'extract');
 assert.equal(s.phase,'running');
 assert.equal(s.latePhaseBeat.kind,'priority');
 assert.match(missionText(s),/PRIORITY 45s/);
 const initial=snapshot(s);
 s.seconds=s.latePhaseBeat.at+.1;
 stepSession(s,1/60);
 assert.equal(s.phase,'running');
 assert.equal(s.latePhaseBeat.resolved,true);
 assert.ok(s.events.includes('PRIORITY WINDOW CLOSED — EXIT STILL AVAILABLE'));
 assert.equal(priorityDepartureText(s),'');
 const end=snapshot(s);
 applyReplayFrame(s,initial);
 assert.match(priorityDepartureText(s),/45s/);
 applyReplayFrame(s,end);
 assert.equal(priorityDepartureText(s),'');
});
test('priority departure rewards an actual successful squad closeout exactly once',()=>{
 const s=session('priority-window-v1');
 stepSession(s,1/60);
 assert.equal(s.mission,'extract');
 const exit=s.scenario.extract;
 for(const [index,a] of team(s).entries()){
  a.p={x:exit.x+(index%2?10:-10),y:exit.y+(index<2?10:-10)};
  a.priorP={...a.p};
 }
 stepSession(s,1/60);
 assert.equal(s.phase,'won');
 const score=debrief(s);
 assert.equal(score.score,93);
 assert.ok(score.scoreComponents.some(c=>c.label==='PRIORITY DEPARTURE'&&c.amount===3));
 assert.deepEqual(debrief(s).scoreComponents,score.scoreComponents);
});
test('lighting beat uses existing power state and restores recorded state on seek',()=>{
 const s=session('unstable-lighting-v1');
 const base=snapshot(s);
 stepSession(s,1/60);
 assert.equal(s.mission,'extract');
 const beat=s.latePhaseBeat;
 assert.equal(beat.kind,'lighting');
 assert.equal(s.sitePower.circuits[beat.circuit],true);
 s.seconds=beat.at+.1;
 stepSession(s,1/60);
 assert.equal(s.sitePower.circuits[beat.circuit],false);
 assert.ok(s.events.includes('LOCAL POWER INTERRUPTED'));
 assert.equal(s.sitePower.revision,1);
 const after=snapshot(s);
 assert.equal(advanceLatePhase(s),undefined);
 applyReplayFrame(s,base);
 assert.equal(s.sitePower.circuits[beat.circuit],true);
 applyReplayFrame(s,after);
 assert.equal(s.sitePower.circuits[beat.circuit],false);
});
test('a pre-existing outage can restore only an eligible ordinary lighting circuit',()=>{
 const s=session('unstable-lighting-v1','blackout');
 s.doors[0].powerCircuit='mains:0';
 stepSession(s,1/60);
 const beat=s.latePhaseBeat;
 assert.equal(beat.kind,'lighting');
 assert.equal(beat.on,true);
 assert.notEqual(beat.circuit,'mains:0');
 const backup=s.sitePower.circuits['backup:emergency'];
 s.seconds=beat.at+.1;
 stepSession(s,1/60);
 assert.equal(s.sitePower.circuits[beat.circuit],true);
 assert.equal(s.sitePower.circuits['mains:0'],false);
 assert.equal(s.sitePower.circuits['backup:emergency'],backup);
 assert.ok(s.events.includes('LOCAL POWER RESTORED'));
});
test('explicit power edits, manual closeout and legacy scenarios remain authoritative',()=>{
 const s=session('unstable-lighting-v1');
 stepSession(s,1/60);
 const beat=s.latePhaseBeat;
 assert.ok(beat);
 setSiteCircuitPower(s,beat.circuit,false);
 const edited=s.sitePower;
 s.seconds=beat.at+.1;
 assert.equal(advanceLatePhase(s),undefined);
 assert.equal(s.sitePower,edited);
 const other=session('unstable-lighting-v1');
 setSiteCircuitPower(other,'mains:0',false);
 armLatePhase(other);
 assert.equal(other.latePhaseBeat,undefined);
 other.manualCloseout=true;
 assert.equal(latePhaseBrief(other),undefined);
 const quick=session('priority-window-v1');
 quick.squadExtractionRequired=false;
 assert.equal(latePhaseBrief(quick),undefined);
 armLatePhase(quick);assert.equal(quick.latePhaseBeat,undefined);
 const old=session(undefined);
 armLatePhase(old);
 assert.equal(old.latePhaseBeat,undefined);
});
test('priority commendation is modest, optional and never rewards abandoning or harming people',()=>{
 const base={assessmentVersion:3,kind:'clear',outcome:'success',objective:true,teamSize:4,casualties:0,elapsed:20,shots:0,hits:0,civilianInjured:0,civilianDown:0};
 assert.equal(assessOperation(base).score,90);
 assert.equal(assessOperation({...base,priorityDeparture:true}).score,93);
 for(const facts of [{missingOperators:1},{casualties:1,evacuatedCasualties:1},{civilianPlayerInjured:1},{lightlyWounded:1}])
  assert.equal(assessOperation({...base,...facts,priorityDeparture:true}).score,assessOperation({...base,...facts}).score);
});
