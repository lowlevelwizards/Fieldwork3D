import test from 'node:test';
import assert from 'node:assert/strict';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
import {newSession,team} from '../src/breach-game.ts';
import {environmentPower,campaignFixtureSwitches} from '../src/equipment-operation-environment.ts';
import {planSiteLighting} from '../src/equipment-site-lighting.ts';
import {copySitePowerState} from '../src/equipment-site-power.ts';
import {fixtureLightingVisuals} from '../src/equipment-lighting-visuals.ts';
import {lowLightDispersion,roomAwarePerception,nightVisionLightingLevel,actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {activeInfraredSources,activeWeaponLightSources} from '../src/equipment-portable-light-sources.ts';
import {setEquipmentChoice,initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {infraredLightEmitting,visibleLightEmitting} from '../src/equipment-weapon-light-operations.ts';
test('OD-B slow emergency phase is deterministic and copied into restart/replay state',()=>{
 const site=l1BaselineSite();const power=environmentPower(site,{mode:'emergency',power:'backup',emergencyPattern:'intermittent'});
 assert.equal(copySitePowerState(power).emergencyPattern,'intermittent');
 const on=planSiteLighting(site,'emergency',power,0),dim=planSiteLighting(site,'emergency',power,1.5);
 assert.ok(on.fixtures.length>0);assert.ok(on.fixtures.every((f,i)=>f.intensity>dim.fixtures[i].intensity));
 assert.deepEqual(planSiteLighting(site,'emergency',power,3),on);
 const s=newSession(0,undefined,'floor-plan','small','hold',site);s.lightingMode='emergency';s.sitePower=power;
 const first=fixtureLightingVisuals(s);s.seconds=.5;assert.equal(fixtureLightingVisuals(s),first);s.seconds=1.5;assert.notEqual(fixtureLightingVisuals(s),first);
});
test('OD-B deliberate blackout retains switchable mains and exterior fixtures',()=>{
 const site=l1BaselineSite(),env={mode:'night',power:'supplied',blackoutIntent:'defender'};
 const switches=campaignFixtureSwitches(site,env);
 assert.ok(Object.entries(switches).filter(([id])=>id.startsWith('light:')).every(([,on])=>!on));
 assert.ok(environmentPower(site,env).circuits['mains:0']);
});
test('OD-B darkness widens simulated dispersion without changing geometry or RNG',()=>{
 assert.equal(lowLightDispersion(1,false,280),1);
 assert.ok(lowLightDispersion(0,false,280)>lowLightDispersion(0,false,20));
 assert.ok(lowLightDispersion(.12,'dual-tube',280)<lowLightDispersion(.12,false,280));
 assert.equal(roomAwarePerception(0,'dual-tube',100).gain,roomAwarePerception(0,false,100).gain);
});
test('OD-B IR is an explicit separate channel and never produces visible light',()=>{
 const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite());
 s.lightingMode='blackout';s.sitePower=environmentPower(s.site,{mode:'blackout',power:'outage'});
 const a=team(s)[0];a.equipment=setEquipmentChoice(a.equipment??initialEquipmentLoadout(a.weapon),'utility','utility-ir');a.weaponLightOn=true;
 assert.equal(infraredLightEmitting(a),true);assert.equal(visibleLightEmitting(a),false);
 assert.equal(activeWeaponLightSources([a],s.doors).length,0);assert.equal(activeInfraredSources([a]).length,1);
 assert.equal(nightVisionLightingLevel(s,a.id,false),actorLightingLevels(s).get(a.id));
 assert.ok(nightVisionLightingLevel(s,a.id,true)>nightVisionLightingLevel(s,a.id,false));
 a.weaponLightOn=false;assert.equal(activeInfraredSources([a]).length,0);
});

import {readFileSync} from 'node:fs';
test('OD-B mobile optical work remains bounded and stationary',()=>{
 const css=readFileSync(new URL('../src/breach-style.css',import.meta.url),'utf8');
 const grain=css.slice(css.indexOf('#nvgOptics::before{'),css.indexOf('#nvgOptics::after{'));
 assert.ok(grain.length<40000,'bounded static texture payload');
 assert.match(grain,/background-repeat:no-repeat/);
 const presenter=readFileSync(new URL('../src/rendering/breach-site-light-presenter.ts',import.meta.url),'utf8');
 assert.match(presenter,/FIXTURE_POOL_RAYS\*12/);
 assert.doesNotMatch(presenter,/new THREE\.(SpotLight|PointLight|WebGLRenderTarget)/);
});
