import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMissionPacing} from '../src/breach-mission-pacing.ts';
import {readObjectiveNotice} from '../src/breach-objective-notice.ts';
const e=(t,text,meta,kind='objective')=>({id:t,t,kind,text,meta});
test('recorded phases separate discovery, delivery and final squad departure',()=>{
 const p=summarizeMissionPacing([
  e(1,'HOSTILES SECURED'),e(2,'PERSON FOUND',{action:'objective-secure'}),
  e(3,'CIVILIAN EXTRACTED',{targetId:'civilian-1'}),
  e(4,'CIVILIAN EXTRACTED',{targetId:'rescue-1',objectId:'rescue'}),
  e(5,'FIRED',undefined,'shot'),e(7,'MISSION COMPLETE')
 ]);
 assert.equal(p.objectiveAt,2);
 assert.equal(p.objectiveDeliveredAt,4);
 assert.equal(p.extractionAt,7);
 assert.equal(p.closeoutKind,'extraction');
 assert.equal(p.postObjectiveShotEvents,1);
 assert.equal(p.objectiveToExtraction,5);
});
test('quiet mission remains quiet, legacy recordings do not invent delivery',()=>{
 const p=summarizeMissionPacing([e(2,'DOCUMENTS RECOVERED'),e(5,'MISSION COMPLETE')]);
 assert.equal(p.objectiveDeliveredAt,null);
 assert.equal(p.postObjectiveShotEvents,0);
 assert.equal(p.firstContactAt,null);
});
test('handover and withdrawal are genuine closeout but not extraction success',()=>{
 for(const [text,kind] of [['SCENE HANDED OVER','handover'],['SQUAD WITHDRAWN','withdrawal']]){
  const p=summarizeMissionPacing([e(1,'OBJECTIVE SECURED'),e(5,text)]);
  assert.equal(p.closeoutKind,kind);
  assert.equal(p.closeoutAt,5);
  assert.equal(p.extractionAt,null);
 }
});
test('objective delivered notification is distinct from objective located',()=>{
 for(const subject of ['INTEL','CAPTIVE','RESCUE PERSON']){
  assert.deepEqual(readObjectiveNotice(subject+' EXTRACTED — ACCOUNT FOR SQUAD'),
   {label:'OBJECTIVE DELIVERED',instruction:'Extract the remaining squad.'});
 }
 assert.equal(readObjectiveNotice('CIVILIAN EXTRACTED — SUPPORT RECEIVED'),undefined);
});
