import test from 'node:test';
import assert from 'node:assert/strict';
import {observeFirearmMemory,projectLiveFirearms} from '../src/breach-firearm-observation-memory.ts';
import {recordContactPosition,reconcileContactPositions,liveContactPresentation} from '../src/breach-contact-presentation-memory.ts';
const at=(x,y=0)=>({x,y});
const visibleAt=x=>p=>p.x===x;
const firearm=(p=at(10),status='loose')=>({
 id:1,ownerId:'red-1',p,heading:0,at:0,weapon:'carbine',
 loadedRounds:4,reserveRounds:0,magazineId:'mag',status
});
test('known firearm holds its prior position and condition outside sight',()=>{
 const memory=new Map(),item=firearm();
 observeFirearmMemory(memory,[item],()=>true);
 item.p.x=90;item.status='secured';
 observeFirearmMemory(memory,[item],()=>false);
 assert.deepEqual(projectLiveFirearms([item],memory,()=>false),[firearm()]);
 assert.deepEqual(projectLiveFirearms([item],memory,()=>true),[item]);
 assert.deepEqual(memory.get(1),firearm());
 observeFirearmMemory(memory,[item],visibleAt(10));
 assert.equal(memory.size,0);
 observeFirearmMemory(memory,[item],visibleAt(90));
 assert.deepEqual(memory.get(1),item);
});
test('retrieval is not visible until the old spot is checked',()=>{
 const memory=new Map(),item=firearm();
 observeFirearmMemory(memory,[item],()=>true);
 item.status='retrieved';
 observeFirearmMemory(memory,[item],()=>false);
 assert.equal(projectLiveFirearms([item],memory,()=>false)[0].status,'loose');
 observeFirearmMemory(memory,[item],()=>true);
 assert.equal(projectLiveFirearms([item],memory,()=>true).length,0);
});
test('an unseen new item never appears in remembered ground',()=>{
 const memory=new Map();
 observeFirearmMemory(memory,[firearm()],()=>false);
 assert.deepEqual(projectLiveFirearms([firearm()],memory,()=>false),[]);
});
test('contact memory is detached, persists, and clears only on negative observation',()=>{
 const contactMemory=new Map(),known=new Map(),subject={id:'red-1',p:at(10)};
 recordContactPosition(contactMemory,subject.id,subject.p,1);
 known.set(subject.id,{p:at(10),at:1,status:'seen'});
 subject.p.x=80;
 reconcileContactPositions(contactMemory,[subject],()=>false,40);
 const s={contactMemory,known,seconds:40};
 assert.deepEqual(liveContactPresentation(s,subject.id),{p:at(10),at:1,status:'seen'});
 reconcileContactPositions(contactMemory,[subject],visibleAt(10),41);
 assert.equal(liveContactPresentation(s,subject.id),null);
 assert.equal(known.size,1,'mission history must survive');
});
test('an observation on the current tick cannot be undone by older position evidence',()=>{
 const memory=new Map();
 recordContactPosition(memory,'red-1',at(80),5);
 reconcileContactPositions(memory,[],()=>true,5);
 assert.deepEqual(memory.get('red-1').p,at(80));
});
test('approximate audible contact expires without overwriting exact memory',()=>{
 const contactMemory=new Map(),known=new Map([['red-1',{p:at(90),at:10,status:'heard'}]]);
 const s={contactMemory,known,seconds:11};
 recordContactPosition(contactMemory,'red-1',at(10),1);
 assert.equal(liveContactPresentation(s,'red-1').p.x,10);
 contactMemory.clear();
 assert.equal(liveContactPresentation(s,'red-1').status,'heard');
 s.seconds=40;
 assert.equal(liveContactPresentation(s,'red-1'),null);
});
