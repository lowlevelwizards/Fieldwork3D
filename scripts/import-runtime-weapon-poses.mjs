import {readFileSync,writeFileSync} from 'node:fs';
import {parseRuntimePoseLibrary} from '../src/breach-runtime-pose-library.ts';
if(!process.argv[2])throw Error('Usage: node --experimental-strip-types scripts/import-runtime-weapon-poses.mjs <v3-export.json>');
const library=parseRuntimePoseLibrary(readFileSync(process.argv[2],'utf8'));
writeFileSync(new URL('../src/breach-shipped-weapon-poses.ts',import.meta.url),'/** Validated human-approved Workbench v3 publication. */\nexport const SHIPPED_WEAPON_POSES='+JSON.stringify(library,null,2)+';\n');
console.log('Validated publication. Review and commit generated data.');