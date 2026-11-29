import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRoster,equipRosterGear,setRosterWardrobe} from '../src/breach-roster.ts';
import {resolvedWardrobe} from '../src/operator-wardrobe-data.ts';
import {studioDetailedSources,equipStudioDetailedGear,studioDetailedThumbnail} from '../src/studio/detailed-gear.ts';
const operator=r=>r.members[0];
test('detailed gear choices use actual physical IDs and collapse ballistic cuts into one card',()=>{
 const r=initialRoster(),m=operator(r),source=studioDetailedSources(r,m).get('head');
 const options=[...source.options];
 assert.ok(options.some(o=>o.value==='look:ach'&&o.dataset.physicalId==='head-helmet'));
 assert.ok(options.some(o=>o.value==='look:pasgt'&&o.dataset.physicalId==='head-helmet'));
 assert.ok(!options.some(o=>['look:mich-2001','look:mich-2002'].includes(o.value)));
 assert.equal(options.filter(o=>o.value===source.value).length,1);
 const target=studioDetailedThumbnail(m,'head','look:pasgt');
 assert.deepEqual(target,{kind:'gear',slot:'head',itemId:'head-helmet',appearance:{slot:'headwear',id:'pasgt'}});
});
test('one approved item change uses the canonical gear transaction and cosmetic selection',()=>{
 const fresh=initialRoster();
 const r=equipRosterGear(fresh,operator(fresh).id,'head','head-none','unified'),m=operator(r),before=structuredClone(r);
 assert.equal(m.loadout.slots.head,'head-none');
 const issued=equipRosterGear(r,m.id,'head','head-helmet','unified');
 const next=equipStudioDetailedGear(r,m.id,'head','look:pasgt');
 assert.equal(operator(next).loadout.slots.head,'head-helmet');
 assert.equal(resolvedWardrobe(operator(next).wardrobe,operator(next).loadout).headwear,'pasgt');
 assert.deepEqual(operator(next).loadout,operator(issued).loadout);
 assert.deepEqual(operator(next).magazines,operator(issued).magazines);
 assert.deepEqual(next.members.slice(1),r.members.slice(1));
 assert.deepEqual(r,before);
 assert.equal(equipStudioDetailedGear(next,m.id,'head','look:pasgt'),next);
});
test('active high cut stays selected and is used for thumbnail, without duplicate cut entries',()=>{
 let r=initialRoster();const id=operator(r).id;
 r=equipRosterGear(r,id,'head','head-helmet','unified');
 r=setRosterWardrobe(r,id,{...operator(r).wardrobe,styles:{...operator(r).wardrobe.styles,headwear:'mich-2001'}});
 const m=operator(r);assert.equal(studioDetailedSources(r,m).get('head').value,'look:ach');
 assert.equal(studioDetailedThumbnail(m,'head','look:ach').appearance.id,'mich-2001');
 assert.equal(equipStudioDetailedGear(r,id,'head','look:ach'),r);
});
test('wrong-slot, unknown, duplicate cut and missing operator choices cannot change roster',()=>{
 const r=initialRoster(),id=operator(r).id;
 for(const [who,slot,choice] of [[id,'armor','look:pasgt'],[id,'head','look:unknown'],[id,'head','look:mich-2001'],['missing','head','look:ach']])
  assert.equal(equipStudioDetailedGear(r,who,slot,choice),r);
});

test('clothing cards project canonical physical slots and preserve other operators',()=>{
 const r=initialRoster(),m=operator(r);
 const sources=studioDetailedSources(r,m);
 for(const [slot,style,physical] of [['top','bdu-shirt','top-uniform'],['legs','bdu-trousers','legs-field'],['feet','combat-boots','feet-boots'],['hands','gloves-field','hands-gloves']]){
  const options=[...sources.get(slot).options];
  const card=options.find(o=>o.value==='look:'+style);assert.ok(card,slot);assert.equal(card.dataset.physicalId,physical);
  const target=studioDetailedThumbnail(m,slot,card.value);assert.equal(target.itemId,physical);assert.equal(target.appearance.id,style);
 }
 const next=equipStudioDetailedGear(r,m.id,'top','look:t-shirt');
 assert.equal(resolvedWardrobe(operator(next).wardrobe,operator(next).loadout).top,'t-shirt');
 assert.equal(operator(next).loadout.slots.top,'top-light');assert.deepEqual(next.members.slice(1),r.members.slice(1));
});

test('same physical class visual change does not repack or mutate carried inventory',()=>{
 const r=initialRoster(),m=operator(r);assert.equal(m.loadout.slots.head,'head-helmet');
 const next=equipStudioDetailedGear(r,m.id,'head','look:pasgt');
 assert.notEqual(next,r);assert.equal(resolvedWardrobe(operator(next).wardrobe,operator(next).loadout).headwear,'pasgt');
 assert.deepEqual(operator(next).loadout,m.loadout);assert.deepEqual(operator(next).magazines,m.magazines);
});
