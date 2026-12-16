import test from 'node:test';
import assert from 'node:assert/strict';
import {observeBloodMemory,projectGroundBlood} from '../src/breach-blood-observation-memory.ts';
import {observeFirearmMemory} from '../src/breach-firearm-observation-memory.ts';
import {recordContactPosition} from '../src/breach-contact-presentation-memory.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {newSession} from '../src/breach-game.ts';

test('observed blood keeps its amount until observed again and cannot reveal new hidden stains',()=>{
 const memory=new Map();
 const stain={id:1,p:{x:10,y:20},surface:'blood',bloodKind:'drop',bloodAmount:1,age:0};
 const unknown={...stain,id:2,p:{x:100,y:100}};
 observeBloodMemory(memory,[stain],()=>true);
 stain.bloodKind='pool';stain.bloodAmount=12;
 observeBloodMemory(memory,[stain,unknown],()=>false);
 const result=projectGroundBlood([stain,unknown],memory,()=>false);
 assert.equal(result.length,1);assert.equal(result[0].bloodAmount,1);
 assert.equal(result[0].bloodKind,'drop');
 observeBloodMemory(memory,[stain,unknown],p=>p.x===10);
 assert.equal(memory.get(1).bloodAmount,12);assert.equal(memory.has(2),false);
 observeBloodMemory(memory,[],()=>false);assert.equal(memory.size,1);
 observeBloodMemory(memory,[],()=>true);assert.equal(memory.size,0);
});

test('actual replay snapshot restores memory independently of live objects and clears legacy fields',()=>{
 const s=newSession(0,23,'floor-plan');s.seconds=1;
 const firearm={id:901,ownerId:'rook',p:{x:10,y:20},heading:0,at:0,weapon:'carbine',
  loadedRounds:4,reserveRounds:0,magazineId:'mag',status:'loose'};
 const stain={id:902,p:{x:10,y:20},surface:'blood',bloodKind:'drop',bloodAmount:1,age:0};
 s.droppedFirearms=[firearm];s.impactMarks=[stain];
 s.firearmMemory=new Map();s.bloodMemory=new Map();s.contactMemory=new Map();
 observeFirearmMemory(s.firearmMemory,[firearm],()=>true);
 observeBloodMemory(s.bloodMemory,[stain],()=>true);
 recordContactPosition(s.contactMemory,'guard',{x:10,y:20},1);
 const frame=snapshot(s);
 firearm.status='retrieved';stain.bloodAmount=8;
 s.firearmMemory.clear();s.bloodMemory.clear();s.contactMemory.clear();
 s.seconds=2;const later=snapshot(s);
 assert.equal(frame.observedFirearms[0].status,'loose');
 assert.equal(frame.observedBlood[0].bloodAmount,1);
 assert.deepEqual(frame.observedContacts[0][1].p,{x:10,y:20});
 applyReplayFrame(s,later);
 assert.equal(s.firearmMemory.size,0);assert.equal(s.bloodMemory.size,0);assert.equal(s.contactMemory.size,0);
 applyReplayFrame(s,frame);
 assert.equal(s.firearmMemory.get(901).status,'loose');
 assert.equal(s.bloodMemory.get(902).bloodAmount,1);
 assert.deepEqual(s.contactMemory.get('guard').p,{x:10,y:20});
 applyReplayFrame(s,{...frame,observedFirearms:undefined,observedBlood:undefined,observedContacts:undefined});
 assert.equal(s.firearmMemory,undefined);assert.equal(s.bloodMemory,undefined);assert.equal(s.contactMemory,undefined);
});
