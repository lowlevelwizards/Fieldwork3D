import test from 'node:test';import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {captureStudioLabFixture,readStudioLabFixture,studioLabFixtureKit,studioLabFixtureUrl} from '../src/studio-lab-fixture.ts';
import {READY_INSPECTION_TRACKS,LAB_HANDLING_BY_TRACK,INSPECTION_POSES} from '../src/operator-inspection-poses.ts';
import {LAB_TRACKS} from '../src/breach-lab-tracks.ts';
test('shared readiness tracks reference canonical deterministic Lab tracks',()=>{
 assert.equal(new Set(READY_INSPECTION_TRACKS.map(p=>p.track)).size,6);
 for(const p of READY_INSPECTION_TRACKS){assert.ok(LAB_TRACKS.includes(p.track));assert.equal(LAB_HANDLING_BY_TRACK[p.track],p.mode);}
 for(const p of INSPECTION_POSES)assert.ok(LAB_TRACKS.includes(p.track));
});
test('diagnostic fixture contains no live owner, inventory or career; malformed inputs are rejected',()=>{
 const m=initialRoster().members[0],fixture=captureStudioLabFixture(m,true,'low');
 const saved=JSON.stringify(fixture);assert.equal(fixture.id,undefined);assert.equal(fixture.magazines,undefined);assert.equal(fixture.reserve,undefined);
 assert.ok(readStudioLabFixture(saved));assert.deepEqual(studioLabFixtureKit(fixture).slots,m.loadout.slots);
 assert.equal(readStudioLabFixture({...fixture,slots:{...fixture.slots,head:'fake'}}),null);
 const url=studioLabFixtureUrl(fixture,'https://example.invalid/game/studio-preview.html');
 assert.equal(url.pathname,'/game/operator-lab.html');assert.equal(url.searchParams.get('diagnostics'),'1');assert.equal(url.hash.startsWith('#fixture='),true);
});
