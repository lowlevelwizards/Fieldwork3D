import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAfterActionReport} from '../src/breach-after-action-report.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('V5.2 source awards reconcile to existing weighted contribution totals',()=>{
 const rec={duration:12,completeness:{complete:true},
  frames:[{actors:[{id:'rook',health:4,injuryStage:0}]}],
  manifest:{actors:[{id:'rook',name:'ROOK',side:'blue'},
   {id:'guard',name:'GUARD',side:'red'}]},
  ballistics:{shots:[{id:1,recordedAt:5,shooterId:'rook',
   targetId:'guard',hit:true,down:true,healthBefore:2,healthAfter:0,
   hitRegion:'torso',surface:'blood'}]},
  events:[{id:1,t:2,kind:'intel',actor:'rook',
   meta:{action:'spot',targetId:'guard'}},
   {id:2,t:3,kind:'intel',actor:'rook',
    meta:{action:'spot',targetId:'guard'}},
   {id:3,t:4,kind:'door',actor:'rook',meta:{action:'door-open'}},
   {id:4,t:9,kind:'objective',actor:'rook',
    meta:{action:'objective-secure'}}],
  executionEvents:[]};
 const op=buildAfterActionReport(rec).operators[0];
 const evidence=op.contributions;
 assert.equal(op.contribution,26);
 assert.equal(evidence.reduce((n,e)=>n+e.points,0),26);
 assert.equal(evidence.filter(e=>e.category==='recon').length,1);
 assert.equal(evidence.find(e=>e.sourceKey==='shot:1').points,14);
 assert.ok(evidence.every(e=>e.sourceKey.startsWith('battle:')||
  e.sourceKey.startsWith('shot:')));
});

test('V5.2 roster retains existing 3D presenter with linked event inspector',()=>{
 const squad=read('src/ui/breach-after-action-squad.ts');
 const ui=read('src/ui/breach-after-action-controller.ts');
 assert.match(squad,/fw-v5-contribution-bar/);
 assert.match(squad,/fw-v5-recorded-actions/);
 assert.match(ui,/s.timelineSelectedKey=sourceKey/);
 assert.doesNotMatch(squad,/createSquadMiniature/);
});

test('WH E report index preserves shared attribution, chronology, and legacy absence',()=>{
 const actors=[{id:'rook',name:'ROOK',side:'blue'},{id:'moss',name:'MOSS',side:'blue'},
  {id:'guard',name:'GUARD',side:'red'}];
 const rec={duration:12,completeness:{complete:true},manifest:{actors},
  frames:[{actors:[{id:'rook',health:4,injuryStage:0},{id:'moss',health:4,injuryStage:0}]}],
  ballistics:{shots:[{id:2,recordedAt:8,shooterId:'rook',targetId:'guard',
   hit:true,down:false,healthBefore:4,healthAfter:3},
   {id:1,recordedAt:4,shooterId:'moss',targetId:'guard',
   hit:false,down:false,healthBefore:4,healthAfter:4}]},
  events:[{id:7,t:9,kind:'surrender',actor:'guard'},
   {id:5,t:3,kind:'intel',actor:'rook',meta:{action:'spot',targetId:'guard'}},
   {id:4,t:2,kind:'intel',actor:'rook',meta:{action:'spot',targetId:'guard'}},
   {id:8,t:10,kind:'door',actor:'rook',meta:{action:'door-open',contributorId:'rook'}},
   {id:9,t:11,kind:'door',actor:'rook',meta:{action:'door-open',contributorId:'moss'}}],
  executionEvents:[]};
 const before=structuredClone(rec);
 const report=buildAfterActionReport(rec);
 assert.deepEqual(rec,before);
 assert.deepEqual(report.shots.map(s=>s.id),[1,2]);
 assert.deepEqual(report.hostiles[0].shots.map(s=>s.id),[1,2]);
 assert.equal(report.hostiles[0].firstSeenAt,2);
 assert.equal(report.hostiles[0].resolvedAt,9);
 const rook=report.operators.find(a=>a.id==='rook'),moss=report.operators.find(a=>a.id==='moss');
 assert.equal(rook.doorsOpened,2);
 assert.equal(moss.doorsOpened,1);
 assert.equal(rook.contactReports,1);
 assert.equal(rook.contribution,8);
 assert.equal(moss.contribution,2);
 assert.deepEqual(buildAfterActionReport(rec),report);
 const legacy={...rec,events:[{id:1,t:1,kind:'door',actor:'rook'}]};
 assert.equal(buildAfterActionReport(legacy).operators.find(a=>a.id==='rook').doorsOpened,null);
});

test('WH E extracted actor recovery uses last recorded state only with explicit extraction',()=>{
 const actors=['rook','moss','ash','lark'].map(id=>({id,name:id.toUpperCase(),side:'blue'}));
 const rec={duration:12,completeness:{complete:true},manifest:{actors},
  frames:[{actors:[{id:'rook',health:4,injuryStage:0},{id:'moss',health:4,injuryStage:0},
   {id:'ash',health:4,injuryStage:0},{id:'lark',health:4,injuryStage:0}]},
   {actors:[{id:'rook',health:2,injuryStage:2},{id:'moss',health:3,injuryStage:1}]},
   {actors:[{id:'moss',health:2,injuryStage:2}]},
   {actors:[{id:'lark',health:4,injuryStage:0}]}],
  ballistics:{shots:[]},events:[
   {id:1,t:3,kind:'objective',actor:'rook',meta:{action:'individual-extraction'}},
   {id:2,t:4,kind:'objective',actor:'rook',meta:{action:'individual-extraction'}},
   {id:3,t:5,kind:'objective',meta:{action:'individual-extraction',contributorId:'moss'}}]};
 const out=buildAfterActionReport(rec);
 const byId=new Map(out.operators.map(a=>[a.id,a.status]));
 assert.equal(byId.get('rook'),'heavy');
 assert.equal(byId.get('moss'),'heavy');
 assert.equal(byId.get('ash'),'unknown');
 assert.equal(byId.get('lark'),'active');
});
