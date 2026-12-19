import test from 'node:test';
import assert from 'node:assert/strict';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {stepSession,team} from '../src/breach-game.ts';
import {electricalDevices,nearbyElectricalDevices} from '../src/ui/electrical-presentation.ts';
import {interactionTargets,paintInteractionTargets} from '../src/ui/interaction-targets.ts';
import {pickTacticalTarget} from '../src/breach-tactical-picking.ts';
import {dispatchTacticalContextCommand} from '../src/breach-tactical-context-command.ts';
import {currentControlState} from '../src/equipment-site-power-controls.ts';

const mission=new BreachMissionController({
 preferences:()=>({mode:'mission',legacyStudy:false,civilianPreview:false,
  selectedIntelMode:'floor-plan',requestedSiteScale:'standard',selectedLightingMode:'day',requestedCondition:null}),
 randomSeed:()=>42,refreshQuickRoster:()=>{},applyRoster:()=>{},applyCampaign:()=>{},buildDossier:()=>undefined
});
const make=(archetype,seed)=>mission.create({variant:0,seed,archetype,missionOverride:'hold',
 assignmentEnvironment:{mode:'day',power:'supplied'},forceContext:'military'});

test('R4 campaign creation places physical switch and breaker hardware on sampled houses and motels',()=>{
 for(const archetype of ['house','motel'])for(const seed of [42,73,503,78220,93887,251197]){
  const s=make(archetype,seed), devices=electricalDevices(s.site);
  assert.equal(s.site.electricalLayout,1);
  for(const kind of ['breaker','switch']){
   const usable=devices.filter(d=>d.kind===kind&&d.controls.some(c=>typeof currentControlState(c,s.sitePower.circuits,s.sitePower.switches)==='boolean'));
   assert.ok(usable.length,archetype+' '+seed+' has no '+kind);
  }
 }
});

test('R4 sighted electrical markers support wider finger taps but still need physical contact on GO',()=>{
 for(const kind of ['breaker','switch']){
  const s=make('house',42);
  s.civilians=[];s.operators=team(s).slice(0,1);
  const a=team(s)[0];
  const devices=electricalDevices(s.site);
  const d=devices.find(d=>d.kind===kind&&d.id.startsWith('eic:'));
  assert.ok(d);
  assert.ok(!interactionTargets(s,a.id).some(t=>t.id===d.id),'unseen interior stays hidden from spawn');
  const hw=s.site.wallDetails.find(w=>w.id===d.id);
  a.p={x:hw.x+Math.sin(hw.angle)*20,y:hw.y+Math.cos(hw.angle)*20};
  a.priorP={...a.p};
  a.heading=Math.atan2(hw.y-a.p.y,hw.x-a.p.x);a.weaponYaw=a.heading;
  assert.ok(nearbyElectricalDevices(s,a,a.p).some(x=>x===d),'known device has valid contact');
  const marker=interactionTargets(s,a.id).find(t=>t.id===d.id);
  assert.equal(marker?.glyph,kind);
  assert.equal(marker.radius,kind==='breaker'?10:5 * 1.15);
  // A tactical projection isolating the device makes radius and phase
  // assertions independent of unrelated door/waypoint samples.
  const project=p=>p.x===d.p.x&&p.y===d.p.y?{x:100,y:100}:{x:900+p.x,y:900+p.y};
  const pick=(pointerKind)=>pickTacticalTarget({
   screen:{x:120,y:100},pointerKind,state:s,replaying:false,selected:a.id,selectedNode:null,
   doorFocusId:null,viewMode:'plan2d',worldToScreen:project,
   executionProblemStatus:()=>null,executionMarkerPoint:()=>({x:0,y:0}),displayRouteCache:null
  });
  assert.equal(pick('touch')?.electricalId,d.id);assert.equal(pick('mouse'),null);
  const c=d.controls[0];
  const initial=currentControlState(c,s.sitePower.circuits,s.sitePower.switches);
  const result=dispatchTacticalContextCommand({
   state:s,selected:a.id,actor:a,node:undefined,door:undefined,selectedActiveWatch:false,
   action:'ctxPower:'+(initial?'off:':'on:')+c.id,medicalCandidate:()=>null
  });
  assert.equal(result.handled,true);assert.equal(a.plan.at(-1)?.objectId,c.id);
  assert.equal(currentControlState(c,s.sitePower.circuits,s.sitePower.switches),initial);
  s.phase='running';assert.equal(pick('touch'),null);
  for(let i=0;i<90;i++)stepSession(s,1/60);
  assert.equal(currentControlState(c,s.sitePower.circuits,s.sitePower.switches),!initial,kind+' did not change state after the physical order');
  assert.equal(a.plan.length,0);
 }
});

test('the shared interaction overlay draws the circular power button only for switches',()=>{
 const draw=(glyph,powerState)=>{
  const calls=[];
  const ctx=Object.fromEntries(['save','restore','setTransform','beginPath','arc','rect','fill','stroke','moveTo','lineTo']
   .map(op=>[op,(...args)=>calls.push([op,...args])]));
  const radius=glyph==='switch'?5*1.15:10;
  paintInteractionTargets(ctx,[{kind:'electrical',id:'device',p:{x:40,y:50},height:16,label:'device',
   glyph,powerState,radius}],p=>p,true,1,null);
  return calls;
 };
 const on=draw('switch','on'),off=draw('switch','off'),breaker=draw('breaker','on');
 assert.deepEqual(on.find(([op])=>op==='arc').slice(1,4),[40,50,5*1.15]);
 assert.ok(on.some(([op,x,y])=>op==='lineTo'&&x===40&&y===50),'vertical power stem');
 assert.ok(!on.some(([op])=>op==='rect'));
 assert.equal(off.filter(([op])=>op==='lineTo').length,2,'off state still has a strike');
 assert.ok(breaker.some(([op])=>op==='rect'));
 assert.ok(!breaker.some(([op])=>op==='arc'));
});
