import test from 'node:test';
import assert from 'node:assert/strict';
import {census,graphCycles} from '../scripts/verification/core-architecture-census.mjs';
test('CORE census separates runtime, type, tooling and lab consumers',()=>{
 const r=census({'index.html':'<script type="module" src="/src/main.ts"></script>','map-lab.html':'<script src="./src/lab.ts"></script>','src/main.ts':"import {x} from './x.ts'; import type {T} from './types.ts'; import('./lazy.ts'); import(dynamic);",'src/x.ts':'export const x=1; export const unused=2;','src/types.ts':'export type T=number;','src/lazy.ts':'export default 1;','src/lab.ts':'export const lab=1;','src/tool.ts':'export const tool=1;','tests/tool.test.mjs':"import {tool} from '../src/tool.ts';",'src/orphan.ts':'export const orphan=1;'});
 const row=p=>r.source.find(x=>x.path===p);
 assert.equal(row('src/x.ts').production,true);
 assert.equal(row('src/types.ts').production,false);
 assert.equal(row('src/types.ts').entryReachable,true);
 assert.equal(row('src/lazy.ts').production,true);
 assert.equal(row('src/lab.ts').entryReachable,true);
 assert.equal(row('src/tool.ts').toolingReachable,true);
 assert.deepEqual(r.unreachableCandidates,['src/orphan.ts']);
 assert.ok(r.unusedExportCandidates.some(x=>x.path==='src/x.ts'&&x.name==='unused'));
 assert.equal(r.opaque.length,1);
});
test('CORE census reports cycles, exact duplicate files and unresolved imports',()=>{
 const r=census({'src/a.ts':"import './b.ts';",'src/b.ts':"import './a.ts';",'src/c.ts':'export const n=1;','src/d.ts':'export const n=1;','src/e.ts':"import './missing.ts'; const flag=params.get('perf');"});
 assert.deepEqual(r.cycles,[['src/a.ts','src/b.ts']]);
 assert.deepEqual(r.exactDuplicates,[['src/c.ts','src/d.ts']]);
 assert.equal(r.unresolved[0].specifier,'./missing.ts');
 assert.equal(r.flags[0].name,'perf');
 assert.deepEqual(graphCycles(new Map([['a',['a']]])),[['a']]);
});

test('CORE tracks workers and type edges without inventing runtime dependencies',()=>{
 const r=census({'index.html':'<script src="/src/main.ts"></script>','src/main.ts':"import {type T} from './type.ts'; type U=import('./other.ts').U; const worker=new Worker(new URL('./worker.ts',import.meta.url)); const x=import.meta.glob('./*.ts');",'src/type.ts':'export type T=number;','src/other.ts':'export type U=string;','src/worker.ts':'export const worker=1;'});
 assert.deepEqual(r.edges['src/main.ts'],['src/other.ts','src/type.ts','src/worker.ts']);
 assert.deepEqual(r.runtimeEdges['src/main.ts'],['src/worker.ts']);
 assert.equal(r.source.find(x=>x.path==='src/worker.ts').production,true);
 assert.equal(r.opaque[0].kind,'import.meta glob');
});

test('CORE tracks HTML stylesheets without mislabeling file reads as module imports',()=>{const r=census({'index.html':'<link rel="stylesheet" href="./src/main.css"><link href="/src/theme.css" rel="stylesheet">','src/main.css':'body{}','src/theme.css':'body{}','tests/read.test.mjs':"new URL('../docs/notes.md',import.meta.url); new URL('../src/removed.ts',import.meta.url);"});assert.deepEqual(r.unreachableCandidates,[]);assert.deepEqual(r.edges['index.html'],['src/main.css','src/theme.css']);assert.deepEqual(r.unresolved,[]);});
