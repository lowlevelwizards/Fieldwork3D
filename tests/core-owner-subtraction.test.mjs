import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as rig from '../src/breach-operator-rig.ts';
import * as detail from '../src/operator-equipment-details.ts';
import * as contact from '../src/breach-weapon-contact-zones.ts';
import * as art from '../src/weapons/geometry/handguard-art-landmarks.ts';
test('compatibility exports keep exact identity',()=>{for(const k of ['ensureRigFlashCanisters','ensureRigWedgeMeshes','ensureRigFlexCuffMeshes'])assert.equal(rig[k],detail[k]);for(const k of ['AR_HANDGUARD_START','arHandguardEnd','akHandguardStart'])assert.equal(contact[k],art[k]);});
test('retired schematic debrief removed',()=>{assert.equal(existsSync(new URL('../src/ui/breach-after-action-miniature.ts',import.meta.url)),false);assert.doesNotMatch(readFileSync(new URL('../src/breach-style.css',import.meta.url),'utf8'),/\.fw-v3-miniature(?:-large)?\s*\{/);});
