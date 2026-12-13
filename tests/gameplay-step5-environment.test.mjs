import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixtureSwitches,campaignEnvironment,environmentPower,freshQuickPower,prepareMissionEnvironment,initialEnvironmentLabel,operationEnvironmentLabel} from '../src/equipment-operation-environment.ts';
import {roomAwareLighting,daylightSources,ambientForPoint} from '../src/equipment-room-daylight.ts';
import {roomContainsPoint,roomFloorPoint} from '../src/worldgen/room-footprint.ts';
import {siteLightingTopology,planSiteLighting} from '../src/equipment-site-lighting.ts';
import {copySitePowerState,setSiteCircuitPower,setSessionLightingMode} from '../src/equipment-site-power.ts';
import {sitePowerControls} from '../src/equipment-site-power-controls.ts';
import {actorLightingLevels,lightVisibilityGain,observerLightVisibilityGain,roomAwarePerception} from '../src/equipment-sight-lighting.ts';
import {exteriorLightingMode} from '../src/equipment-lighting-presentation.ts';
import {fixtureLightingVisuals,LIGHT_VISUAL_CAP} from '../src/equipment-lighting-visuals.ts';
import {illuminationAt} from '../src/equipment-light-field.ts';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {compileMissionFacts} from '../src/briefing/mission-facts.ts';
import {createOperationDossier} from '../src/briefing/briefing-composer.ts';
import {createBriefingCardModel} from '../src/briefing/briefing-view-model.ts';
import {newSession,team,enemies,operationBriefing} from '../src/breach-game.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {advanceActorSightProgress} from '../src/breach-visual-acquisition.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {initialWardrobe} from '../src/operator-wardrobe-data.ts';
import {HELMET_FIELD_DEFAULTS} from '../src/operator-helmet-field-policy.ts';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
import {activateSite} from '../src/breach-core.ts';
const basic=()=>newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite());
const context=['civilian','military','survival'];
test('Step 5 campaign condition distribution is seeded, varied and independent of global settings',()=>{
 for(const kind of context){
  const records=Array.from({length:1000},(_,seed)=>campaignEnvironment(seed,kind));
  assert.deepEqual(records,Array.from({length:1000},(_,seed)=>campaignEnvironment(seed,kind)));
  for(const mode of ['day','evening','night','blackout','emergency'])
   assert.ok(records.some(x=>x.mode===mode),kind+' '+mode);
  for(const power of ['supplied','partial','outage','backup'])
   assert.ok(records.some(x=>x.power===power));
  assert.ok(records.some(x=>x.mode==='day'&&x.power==='outage'));
 }
});
test('Step 5 modern supply is independent of exterior light, legacy presets stay unchanged',()=>{
 const site=l1BaselineSite();
 const day=environmentPower(site,{mode:'day',power:'outage'});
 assert.equal(planSiteLighting(site,'day',day).ambient,.85);
 assert.equal(planSiteLighting(site,'day',day).fixtures.length,0);
 const night=freshQuickPower(site,'night'),dark=freshQuickPower(site,'blackout'),backup=freshQuickPower(site,'emergency');
 assert.equal(planSiteLighting(site,'night',night).ambient,planSiteLighting(site,'blackout',dark).ambient);
 assert.equal(planSiteLighting(site,'blackout',dark).fixtures.length,0);
 assert.ok(planSiteLighting(site,'emergency',backup).fixtures.every(f=>f.power==='backup'));
 assert.ok(planSiteLighting(site,'blackout').fixtures.some(f=>f.power==='backup'),'historical preset preserved');
 assert.equal(exteriorLightingMode('blackout',true),'night');
 assert.equal(exteriorLightingMode('blackout',false),'blackout');
});
test('Step 5 polygon lighting and fallback electrical controls stay in the actual room',()=>{
 const room={id:'triangle',kind:'room',tone:0,x:0,y:0,w:180,h:160,
 polygon:[{x:0,y:160},{x:180,y:160},{x:180,y:0}]};
 const site={seed:11,rooms:[room],cover:[],doors:[],wallDetails:[]};
 assert.ok(roomContainsPoint(room,roomFloorPoint(room)));
 assert.ok(siteLightingTopology(site).every(f=>roomContainsPoint(room,f.p)));
 assert.ok(sitePowerControls(site).every(c=>roomContainsPoint(room,c.p)));
});
test('Step 5 exterior daylight enters a real aperture, coverings limit it, and walls still block it',()=>{
 const room={id:'r',kind:'room',tone:0,x:0,y:0,w:200,h:200};
 const w={id:'w',x:0,y:100,width:60,vertical:true};
 const s={site:{rooms:[room]},sitePower:{ambientModel:'room-aware'},lightingMode:'day',windows:[w]};
 assert.ok(ambientForPoint(s,{x:100,y:100},.85)<.85);
 assert.equal(ambientForPoint(s,{x:-20,y:100},.85),.85);
 const open=daylightSources(s,.85);
 assert.equal(open.length,1);assert.ok(roomContainsPoint(room,open[0].p));
 const point={x:30,y:100},blocker={a:{x:20,y:0},b:{x:20,y:200}};
 assert.ok(illuminationAt(point,open,[],0)>0);
 assert.equal(illuminationAt(point,open,[blocker],0),0);
 assert.equal(illuminationAt({x:-15,y:100},open,[],0),0,'no backwards daylight cone');
 s.windows=[{...w,covering:{family:'curtain',side:1,opening:0,palette:'linen'}}];
 assert.equal(daylightSources(s,.85).length,0);
 s.windows=[{...w,interior:true}];
 assert.equal(daylightSources(s,.85).length,0);
});
test('Step 5 actual modern power change invalidates field and replay restores the physical state',()=>{
 try{
  const s=basic();prepareMissionEnvironment(s,{mode:'blackout',power:'outage'});
  const before=snapshot(s),one=actorLightingLevels(s),fog=s.seenGround.size;
  assert.equal(roomAwareLighting(s),true);
  assert.equal(fixtureLightingVisuals(s).activeCount,0);
  assert.ok(setSiteCircuitPower(s,'mains:0',true));
  assert.notEqual(actorLightingLevels(s),one);
  const after=snapshot(s);
  assert.equal(after.sitePower.ambientModel,'room-aware');
  assert.equal(fixtureLightingVisuals(s).fixtures.length<=LIGHT_VISUAL_CAP,true);
  assert.equal(s.seenGround.size,fog);
  applyReplayFrame(s,before);
  assert.equal(s.sitePower.circuits['mains:0'],false);
  assert.equal(s.sitePower.ambientModel,'room-aware');
  applyReplayFrame(s,after);
  assert.equal(s.sitePower.circuits['mains:0'],true);
  assert.deepEqual(copySitePowerState(s.sitePower),after.sitePower);
 }finally{activateSite(null);}
});
test('Step 5 NVG is a bounded observer-specific low-light gain, never a sight grant',()=>{
 assert.equal(observerLightVisibilityGain(.85,true),1);
 assert.ok(observerLightVisibilityGain(.025,true)>lightVisibilityGain(.025));
 assert.equal(observerLightVisibilityGain(.025,false),lightVisibilityGain(.025));
 try{
  const s=newSession(0,20,'floor-plan','small','capture');
  prepareMissionEnvironment(s,{mode:'blackout',power:'outage'});
  const a=team(s)[0],b=enemies(s)[0];assert.ok(a&&b);
  a.p={x:b.p.x-30,y:b.p.y};a.heading=0;a.weaponYaw=0;b.weaponLightOn=false;
  a.equipment=setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-nvg');
  a.wardrobe={...initialWardrobe(),styles:{headwear:'ach'},helmetField:{...HELMET_FIELD_DEFAULTS,shroud:true}};
  const visible=(o,t)=>o===a&&t===b;
  a.nvgDeployed=false;advanceActorSightProgress(s,1/60,visible);
  const unaided=a.awareness.visualProgress[b.id];
  a.awareness.visualProgress[b.id]=0;a.nvgDeployed=true;
  advanceActorSightProgress(s,1/60,visible);
  assert.ok(a.awareness.visualProgress[b.id]>unaided);
  advanceActorSightProgress(s,1/60,()=>false);
  assert.equal(a.awareness.visualProgress[b.id],0);
  a.wardrobe.helmetField=undefined;
  advanceActorSightProgress(s,1/60,visible);
  assert.equal(a.awareness.visualProgress[b.id],unaided);
 }finally{activateSite(null);}
});
test('Step 5 campaign launch owns conditions, restart and film preserve initial snapshot, Quick Play remains selectable',()=>{
 const make=mode=>new BreachMissionController({
  preferences:()=>({legacyStudy:false,civilianPreview:false,requestedCondition:null,selectedIntelMode:'floor-plan',
    requestedSiteScale:'small',selectedLightingMode:'evening',mode}),
  randomSeed:()=>21,refreshQuickRoster(){},applyRoster(){},applyCampaign(){},
  buildDossier:s=>createOperationDossier(compileMissionFacts(s),{quality:'low'})
 });
 try{
  const seed=Array.from({length:100},(_,i)=>i).find(i=>campaignEnvironment(i,'civilian').mode==='day');
  const site={...l1BaselineSite(),training:undefined,seed,condition:'occupied'};
  const controller=make('mission');
  const s=controller.create({variant:0,seed,missionOverride:'hold',prebuiltSite:site,forceContext:'civilian'});
  assert.equal(s.lightingMode,'day');assert.equal(roomAwareLighting(s),true);
  const initial=copySitePowerState(s.sitePower),dossier=s.operationDossier;
  assert.equal(initialEnvironmentLabel(s.lightingMode,s.sitePower),operationEnvironmentLabel(campaignEnvironment(seed,'civilian')));
  assert.ok(dossier.claims.some(c=>c.id==='environment'&&c.disclosure==='general'));
  assert.ok(dossier.rendered.standard.includes('CONDITIONS'));
  const model=createBriefingCardModel(s.missionType,operationBriefing(s),dossier);
  assert.ok(model.reports.site.some(x=>x.id==='environment'));
  const recorder=controller.recordInitial(s),film=controller.createReplaySession(recorder,s);
  assert.deepEqual(film.sitePower,initial);
  const start=controller.start;
  const fresh=controller.create(controller.restartRequest(start));
  assert.deepEqual(fresh.sitePower,initial);
  assert.deepEqual(fresh.operationDossier,dossier);
  const quick=make('quick').create({variant:0,seed,missionOverride:'hold',prebuiltSite:site});
  assert.equal(quick.lightingMode,'evening');
  setSessionLightingMode(quick,'blackout');
  assert.equal(quick.sitePower.circuits['backup:emergency'],false);
  assert.equal(initialEnvironmentLabel(quick.lightingMode,quick.sitePower),'Night · Power outage');
 }finally{activateSite(null);}
});


test('OD2 campaign fixture profiles include full, mixed and dark sites without changing authored supply',()=>{
 const template={...l1BaselineSite(),condition:'occupied'};
 const env={mode:'night',power:'supplied'};
 const records=Array.from({length:200},(_,seed)=>{
  const site={...template,seed};const switches=campaignFixtureSwitches(site,env);
  assert.deepEqual(switches,campaignFixtureSwitches(site,env));
  return Object.entries(switches).filter(([id])=>id.startsWith('light:')).map(([,on])=>on);
 });
 assert.ok(records.some(r=>r.length&&r.every(Boolean)));
 assert.ok(records.some(r=>r.some(Boolean)&&r.some(x=>!x)));
 assert.ok(records.some(r=>r.length&&r.every(x=>!x)));
 assert.ok(Object.values(campaignFixtureSwitches(template,{mode:'blackout',power:'outage'})).every(Boolean));
});
test('OD2 sealed interiors are nearly dark even in daytime, exterior apertures retain time-sensitive light',()=>{
 const room={id:'r',kind:'room',tone:0,x:0,y:0,w:200,h:200};
 const s={site:{rooms:[room]},sitePower:{ambientModel:'room-aware'},lightingMode:'day',windows:[]};
 assert.ok(ambientForPoint(s,{x:100,y:100},.85)<.05);
 assert.equal(daylightSources(s,.85).length,0);
 s.windows=[{id:'w',x:0,y:100,width:60,vertical:true}];
 const day=daylightSources(s,.85)[0];s.lightingMode='night';
 const night=daylightSources(s,.10)[0];
 assert.ok(day.intensity>night.intensity&&night.intensity>0);
});


test('OD3 room-aware recognition distinguishes dark range, passive optics and zero available light',()=>{
 const close=roomAwarePerception(.04,false,40),far=roomAwarePerception(.04,false,240);
 const assisted=roomAwarePerception(.04,'monocular',40);
 assert.ok(close.gain>far.gain);
 assert.ok(assisted.gain>close.gain&&assisted.recognition>close.recognition);
 assert.deepEqual(roomAwarePerception(0,false,40),roomAwarePerception(0,'monocular',40));
 assert.deepEqual(roomAwarePerception(.85,false,240),{gain:1,recognition:1});
});

test('ELP: normal campaign and quick launch enable electrical layout without a preview flag',()=>{
 const make=mode=>new BreachMissionController({
  preferences:()=>({legacyStudy:false,civilianPreview:false,requestedCondition:null,selectedIntelMode:'floor-plan',
    requestedSiteScale:'small',selectedLightingMode:'evening',mode}),
  randomSeed:()=>21,refreshQuickRoster(){},applyRoster(){},applyCampaign(){},
  buildDossier:s=>createOperationDossier(compileMissionFacts(s),{quality:'low'})
 });
 try{
  for(const mode of ['mission','quick']){
   const controller=make(mode);
   const s=controller.create({variant:0,seed:42,archetype:'house',missionOverride:'hold',forceContext:'civilian'});
   assert.equal(s.site.electricalLayout,1);
   assert.ok(s.site.wallDetails.some(d=>d.kind==='breaker-panel'));
   const restart=controller.create(controller.restartRequest(controller.start));
   assert.deepEqual(restart.site.wallDetails,s.site.wallDetails);
   assert.deepEqual(restart.sitePower,s.sitePower);
  }
 }finally{activateSite(null);}
});
