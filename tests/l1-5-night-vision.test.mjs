import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newSession,toggleNvg} from '../src/breach-game.ts';
import {initialEquipmentLoadout,setEquipmentChoice,readEquipmentLoadout}
 from '../src/equipment-loadouts.ts';
import {initialWardrobe,readWardrobe} from '../src/operator-wardrobe-data.ts';
import {HELMET_FIELD_DEFAULTS} from '../src/operator-helmet-field-policy.ts';
import {nvgMounted,nvgOperational,nvgEditable,nvgControlState,nvgDarkPresentation,nvgPresentationGain}
 from '../src/equipment-night-vision.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {createHelmetFieldLayers,updateHelmetFieldLayers}
 from '../src/operator-helmet-field-visuals.ts';
import {readFileSync} from 'node:fs';
const kit=()=>setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-nvg');
const look=()=>({...initialWardrobe(),
 styles:{headwear:'ach'},helmetField:{...HELMET_FIELD_DEFAULTS,shroud:true}});
const actor=()=>({name:'Rook',health:4,equipment:kit(),wardrobe:look(),
 nvgDeployed:false});
test('L1.5 actual utility device and effective shroud both required',()=>{
 const a=actor();
 assert.equal(nvgMounted(a),true);
 assert.equal(nvgOperational(a),false);
 assert.equal(nvgOperational({...a,nvgDeployed:true}),true);
 assert.equal(nvgMounted({...a,equipment:initialEquipmentLoadout()}),false);
 assert.equal(nvgMounted({...a,wardrobe:{...a.wardrobe,helmetField:undefined}}),false);
 assert.equal(nvgMounted({...a,wardrobe:{...a.wardrobe,helmetField:{
  ...HELMET_FIELD_DEFAULTS,goggles:'eyes',battery:true,strobe:true}}}),false,
  'cosmetic goggles/strobe/battery are not night-vision hardware');
 assert.equal(nvgMounted({...a,equipment:setEquipmentChoice(kit(),'head','head-cap')}),false);
 for(const headwear of ['bare','patrol-cap','soviet-steel']){
  assert.equal(nvgMounted({...a,wardrobe:{...a.wardrobe,
   styles:{headwear}}}),false,headwear);
 }
 for(const headwear of ['mich-2001','mich-2002','pasgt'])
  assert.equal(nvgMounted({...a,wardrobe:{...a.wardrobe,
   styles:{headwear}}}),true,headwear);
});
test('L1.5 saved kit and legacy wardrobe missing field do not auto-provision',()=>{
 assert.equal(readEquipmentLoadout(kit(),'carbine').slots.utility,'utility-nvg');
 assert.equal(nvgMounted({equipment:kit(),wardrobe:readWardrobe(initialWardrobe())}),false);
 assert.equal(nvgMounted({equipment:kit(),wardrobe:readWardrobe(look())}),true);
});
test('L1.5 runtime toggle, phase, death, replay and independently equipped operators',()=>{
 const s=newSession();
 const a=s.operators.find(x=>x.id==='rook'),other=s.operators.find(x=>x.id==='moss');
 assert.ok(a&&other);
 a.equipment=kit();a.wardrobe=look();other.equipment=initialEquipmentLoadout();
 assert.equal(toggleNvg(s,a.id),true);
 assert.equal(a.nvgDeployed,true);
 assert.equal(nvgOperational(a),true);
 assert.equal(toggleNvg(s,other.id),false);
 assert.notEqual(other.nvgDeployed,true);
 const rev=s.illuminationRevision;
 assert.equal(toggleNvg(s,a.id),true);
 assert.equal(a.nvgDeployed,false);
 assert.equal(s.illuminationRevision,rev+1);
 s.phase='won';
 assert.equal(toggleNvg(s,a.id),false);
 assert.equal(nvgEditable(a,'running',true),false);
 assert.equal(nvgControlState(a,'running',true).disabled,true);
 a.nvgDeployed=true;a.health=0;
 assert.equal(nvgOperational(a),false);
 assert.equal(nvgControlState(a,'running').pressed,false);
 assert.equal(nvgControlState(a,'running').disabled,true);
});
test('L1.5 replay snapshots restore up/down and legacy films default off',()=>{
 const s=newSession(),a=s.operators.find(x=>x.id==='rook');
 a.equipment=kit();a.wardrobe=look();
 const down=snapshot(s);assert.equal(down.actors.find(x=>x.id===a.id).nvgDeployed,false);
 assert.equal(toggleNvg(s,a.id),true);
 const up=snapshot(s);assert.equal(up.actors.find(x=>x.id===a.id).nvgDeployed,true);
 applyReplayFrame(s,down);assert.equal(a.nvgDeployed,false);
 applyReplayFrame(s,up);assert.equal(a.nvgDeployed,true);
 const old={...down,actors:down.actors.map(x=>{const c={...x};delete c.nvgDeployed;return c;})};
 applyReplayFrame(s,old);
 assert.equal(a.nvgDeployed,false,'old recordings do not inherit future state');
});
test('L1.5 visual model uses cached helmet geometry and actual up/down mounts',()=>{
 const root=new THREE.Group(),v=createHelmetFieldLayers(root,'ach');
 const field={...HELMET_FIELD_DEFAULTS,shroud:true};
 updateHelmetFieldLayers(v,field,0x606c61,true,'eyes-none',true,true,false);
 const raised=v.modules['nvg-stowed'],down=v.modules['nvg-deployed'];
 assert.equal(raised.visible,true);
 assert.equal(down.visible,false);
 const geometry=raised.children[0].children[0];
 updateHelmetFieldLayers(v,field,0x606c61,true,'eyes-none',true,true,true);
 assert.equal(raised.visible,false);assert.equal(down.visible,true);
 assert.equal(raised.children[0].children[0],geometry);
 updateHelmetFieldLayers(v,field,0x606c61,true,'eyes-none',true,false,true);
 assert.equal(raised.visible,false);assert.equal(down.visible,false);
});
test('L1.5 selected optical treatment has no fog/perception/AI writes',()=>{
 const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
 const hud=read('ui/tactical-hud-controller.ts'),sty=read('breach-style.css');
 assert.match(hud,/body\.classList\.toggle\('nvg-selected-view'/);
 assert.match(hud,/nvgOperational\(friendly\.find/);
 assert.match(hud,/e\.code==='KeyN'/);
 assert.match(hud,/nvg\.click\(\)/);
 assert.match(sty,/#breachCanvas/);assert.match(sty,/#breach3dCanvas/);
 assert.match(read('breach-3d.ts'),/nvgDeployed:actor\.nvgDeployed===true/);
 assert.match(read('breach-tactical-control-commands.ts'),/if\(!a\|\|!nvgEditable\(a,s\.phase\)\)return false/);
});


import {setNightVision,issuedNightVision,totalEquipmentMass} from '../src/equipment-loadouts.ts';
import {observerLightVisibilityGain} from '../src/equipment-sight-lighting.ts';
import {equipRosterNightVision,initialRoster} from '../src/breach-roster.ts';
import {equipCampaignNightVision,newCampaign} from '../src/campaign-state.ts';
import {setSquadIllumination} from '../src/breach-tactical-control-commands.ts';
import {operatorLightEmitting} from '../src/equipment-weapon-light-operations.ts';
import {operatorLightBeam,lightBeamFootprint} from '../src/equipment-weapon-light-beam.ts';
import {issuePracticeNightKit} from '../src/equipment-training-flashlight-kit.ts';
import {buildTrainingSite} from '../src/training/training-site-builder.ts';
import {TRIALS,trialConfig} from '../src/training/training-trials.ts';
import {trainingRecordKey} from '../src/training/training-records.ts';

test('NO1/3 independent NVG issue preserves utility and survives save normalization',()=>{
 const base=initialEquipmentLoadout(),dual=setNightVision(base,'dual-tube');
 assert.equal(dual.slots.utility,base.slots.utility);
 assert.equal(issuedNightVision(readEquipmentLoadout(dual,'carbine')),'dual-tube');
 assert.ok(Math.abs(totalEquipmentMass(dual)-totalEquipmentMass(base)-.82)<1e-8);
 const old=kit(),migrated=setNightVision(old,'monocular');
 assert.equal(migrated.slots.utility,'utility-none');
 assert.equal(issuedNightVision(migrated),'monocular');
 assert.ok(Math.abs(totalEquipmentMass(old)-totalEquipmentMass(migrated))<1e-8);
 assert.equal(issuedNightVision(setNightVision(migrated,null)),undefined);
});
test('NO1 quick issue auto-fits bracket and respects phase, headgear and roster ownership',()=>{
 const c=newCampaign(44),id=c.squadIds[0],op=c.operators.find(o=>o.id===id);
 const base={...c,operators:c.operators.map(o=>o.id===id?{...o,loadout:setEquipmentChoice(o.loadout,'head','head-helmet'),wardrobe:look()}:o)};
 const next=equipCampaignNightVision(base,id,'monocular');
 assert.notEqual(next,base);
 const fitted=next.operators.find(o=>o.id===id);
 assert.equal(fitted.loadout.slots.utility,op.loadout.slots.utility);
 assert.ok(nvgMounted({equipment:fitted.loadout,wardrobe:fitted.wardrobe}));
 assert.equal(equipCampaignNightVision({...base,activeContractId:'test'},id,'monocular').operators,base.operators);
 const roster=initialRoster(),member=roster.members[0];
 const ready={...roster,members:roster.members.map(m=>m.id===member.id?{...m,wardrobe:look(),loadout:setEquipmentChoice(m.loadout,'head','head-helmet')}:m)};
 const issued=equipRosterNightVision(ready,member.id,'dual-tube');
 assert.equal(issued.members[0].loadout.nightVision,'dual-tube');
 assert.equal(ready.members[0].loadout.nightVision,undefined);
});
test('NO2/6 portable light and explicit squad state reuse guarded simulation commands',()=>{
 const s=newSession(),a=s.operators.find(a=>a.id==='rook'),b=s.operators.find(a=>a.id==='moss');
 a.equipment=setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-light');
 a.equipment.slots.primary='primary-none';a.secondarySwitch={active:'holstered',desired:'holstered',fraction:0};
 a.weaponLightOn=false;b.health=0;
 assert.equal(operatorLightEmitting(a),false);
 assert.ok(setSquadIllumination(s,'light',true)>0);
 assert.equal(operatorLightEmitting(a),true);
 const beam=operatorLightBeam(a,{x:a.p.x,z:a.p.y,yaw:a.heading});
 const p=lightBeamFootprint(beam.p,beam.heading,[],beam.range,beam.halfAngle);
 assert.ok(p.length>2);
 assert.ok(setSquadIllumination(s,'light',false)>0);
 assert.equal(operatorLightEmitting(a),false);
 assert.equal(setSquadIllumination(s,'light',false),0);
 s.phase='won';assert.equal(setSquadIllumination(s,'light',true),0);
});
test('NO4 recognition has distinct device balance, bounded in all light conditions',()=>{
 assert.ok(observerLightVisibilityGain(0,'dual-tube')>observerLightVisibilityGain(0,'monocular'));
 assert.ok(observerLightVisibilityGain(0,'monocular')>observerLightVisibilityGain(0,false));
 assert.ok(observerLightVisibilityGain(1,'monocular')<observerLightVisibilityGain(1,false));
 for(const x of [NaN,-1,0,.5,1,2])for(const model of [false,'monocular','dual-tube']){
  const value=observerLightVisibilityGain(x,model);assert.ok(value>=.3&&value<=1);
 }
});
test('NO9 new courses have independent records and local issued equipment',()=>{
 const legacy=trainingRecordKey(TRIALS.blackout);
 for(const id of ['flashlight-night','nvg-night','power-outage']){
  const cfg={...trialConfig(id),activity:'trial',trial:id};
  assert.notEqual(trainingRecordKey(TRIALS[id]),legacy);
  const s=newSession(0,undefined,'full-view','small','hold',buildTrainingSite(cfg));
  s.lightingMode=cfg.lighting;
  assert.ok(issuePracticeNightKit(s,cfg.lightKit)>0);
  assert.equal(s.sitePower.ambientModel,'room-aware');
  const blue=s.operators.filter(a=>a.side==='blue');
  if(id==='nvg-night')assert.ok(blue.every(a=>nvgMounted(a)&&!a.nvgDeployed));
  else assert.ok(blue.every(a=>!a.weaponLightOn));
 }
 assert.equal(TRIALS.blackout.lightKit,undefined);
});
test('optic grade follows local lighting rather than a stale global night preset',()=>{
 assert.equal(nvgDarkPresentation(.08,'day'),true);
 assert.equal(nvgDarkPresentation(.85,'blackout'),false);
 assert.equal(nvgDarkPresentation(.40,'night'),false);
 assert.equal(nvgDarkPresentation(undefined,'blackout'),true);
 assert.equal(nvgDarkPresentation(NaN,'day'),false);
});


test('NV3 gain retains an unmistakable optical floor in bright and mixed scenes',()=>{
 for(const mode of ['night','blackout','day'])for(const level of [0,.15,.4,.7,1,undefined,NaN]){
  const mono=nvgPresentationGain(level,mode),dual=nvgPresentationGain(level,mode,true);
  assert.ok(mono.brightness>=1.20&&mono.brightness<=1.58);
  assert.ok(dual.brightness>=mono.brightness&&dual.brightness<=1.65);
  assert.ok(mono.contrast>=.93&&mono.contrast<=1.02);
  assert.ok(mono.noise>=.02&&mono.noise<=.04);
 }
});
test('NV3 mobile baseline uses native filters, not an SVG URL; overlays cannot intercept the HUD',()=>{
 const css=readFileSync(new URL('../src/breach-style.css',import.meta.url),'utf8');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(css,/--nvg-phosphor:grayscale\(1\) sepia\(\.96\)/);
 assert.match(css,/nvg-dual-view\{\s*--nvg-phosphor:grayscale\(1\)/);
 assert.match(css,/-webkit-filter:var\(--nvg-phosphor\)/);
 assert.doesNotMatch(css,/fieldwork-nvg-mobile-bloom/);
 assert.match(css,/#nvgOptics\{display:none;position:fixed;inset:0;z-index:2;pointer-events:none/);
 assert.match(html,/id="nvgOptics" aria-hidden="true"/);
});


test('OD1 optics use a stationary non-repeating noise layer',()=>{
 const css=readFileSync(new URL('../src/breach-style.css',import.meta.url),'utf8');
 const grain=css.slice(css.indexOf('#nvgOptics::before{'),css.indexOf('#nvgOptics::after{'));
 assert.match(grain,/background-repeat:no-repeat/);
 assert.match(grain,/background-size:cover/);
 assert.doesNotMatch(grain,/animation:/);
 assert.doesNotMatch(css,/@keyframes fieldwork-nvg-grain/);
});
