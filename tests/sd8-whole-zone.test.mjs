import test from 'node:test';
import assert from 'node:assert/strict';
import {wholeZonePlan,planWholeZoneFurnishing,inspectWholeZoneFurnishing,wholeZoneAdditionLegal} from '../src/worldgen/whole-zone-furnishing.ts';
import {planPrimaryCompositions} from '../src/worldgen/residential-furnishing.ts';
import {furnishRooms} from '../src/worldgen/room-furnishing.ts';
import {roomContainsRectangle} from '../src/worldgen/room-footprint.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
const room=(id,role,x=100,y=100,w=220,h=220)=>({id,purpose:role,x,y,w,h,kind:'room',zoneId:'Z',tone:0});
const site=(rooms,kind='house')=>({seed:1,archetype:kind,spatialDesign:1,functionalProgram:1,architecturalTransitions:1,circulationDesign:1,residentialDesign:kind==='house'?1:undefined,publicDesign:kind==='office'?1:undefined,wholeZoneFurnishing:1,rooms,walls:[],doors:[],openings:[],windows:[],cover:[],spawn:[{x:10,y:10}],enemies:[],entrance:{x:10,y:10},objective:{x:10,y:10},extract:{x:10,y:10},bounds:{minX:0,minY:0,maxX:900,maxY:900}});
test('a continuous kitchen uses one required group across its constituent cells',()=>{
 const s=site([room('A','kitchen'),room('B','kitchen',320,100)]);
 const plan=wholeZonePlan(s);
 assert.equal(plan.length,1);assert.equal(plan[0].primary.length,1);
 const cover=planWholeZoneFurnishing(s,[]);
 for(const id of ['fridge','stove','sink','counter'])assert.equal(cover.filter(o=>o.fixture===id).length,1,id);
 assert.equal(inspectWholeZoneFurnishing({...s,cover}).missing,0);
 assert.deepEqual(cover,planWholeZoneFurnishing(s,[]));
});
test('walls and household ownership split equal raw zone identifiers',()=>{
 const a=room('A','bedroom'),b=room('B','bedroom',320,100);
 const closed={...site([a,b]),walls:[{a:{x:320,y:100},b:{x:320,y:320}}]};
 assert.equal(wholeZonePlan(closed).length,2);
 assert.equal(planWholeZoneFurnishing(closed,[]).filter(o=>o.fixture==='bed').length,2);
 const owned=site([{...a,unitId:'U1'},{...b,unitId:'U2'}]);
 assert.equal(wholeZonePlan(owned).length,2);
 assert.equal(planWholeZoneFurnishing(owned,[]).filter(o=>o.fixture==='bed').length,2);
});
test('intentional repeat slots count distinct existing items rather than reusing one chair',()=>{
 const r=room('A','dining'),s=site([r]);
 const existing=[{x:150,y:150,w:15,h:15,fixture:'chair',orientation:0,low:true}];
 const added=planPrimaryCompositions(s,existing,{groups:[{rooms:[r],recipe:[['chair'],['chair'],['chair']],required:3}],countedSlots:true});
 assert.equal(added.filter(o=>o.fixture==='chair').length,2);
});
test('whole-zone optional additions respect density and real portal approach',()=>{
 const r=room('A','living'),s=site([r]);
 s.doors=[{id:'D1',a:{x:170,y:100},b:{x:218,y:100},open:false,openedAt:-1}];
 assert.equal(wholeZoneAdditionLegal(s,r,[],[{x:194,y:135,w:28,h:28,fixture:'crate'}]),false);
 assert.equal(wholeZoneAdditionLegal(s,r,[],[{x:210,y:210,w:200,h:200,fixture:'crate'}]),false);
});
test('irregular zones keep every solid fixture inside real floor geometry',()=>{
 const r={...room('A','living'),polygon:[{x:100,y:100},{x:320,y:100},{x:320,y:260},{x:260,y:320},{x:100,y:320}]};
 const s=site([r]),f=furnishRooms(s,1);
 assert.ok(f.cover.some(o=>o.fixture==='sofa'||o.fixture==='armchair'));
 assert.ok(f.cover.every(o=>roomContainsRectangle(r,{x:o.x-o.w/2,y:o.y-o.h/2,w:o.w,h:o.h},8)));
});
test('intentional independent work cells keep their own required desk',()=>{
 const s=site([room('A','office'),room('B','office',320,100)],'office');
 const p=wholeZonePlan(s);assert.equal(p.length,1);assert.equal(p[0].primary.length,2);
 const cover=planWholeZoneFurnishing(s,[]);
 assert.equal(cover.filter(o=>o.fixture==='desk').length,2);
});
test('new generation uses SD8 while exact previous policy remains available',()=>{
 let modern=0;
 for(const [archetype,seed] of [['house',47],['office',40],['garage',115],['restaurant',6],['motel',43]]){
  const options={archetype,vehiclePlacement:false,streetInfrastructure:false};
  const s=generateSite(seed,'medium',undefined,{},options);
  assert.deepEqual(auditSite(s).errors,[]);assert.deepEqual(s,generateSite(seed,'medium',undefined,{},options));
  if(s.wholeZoneFurnishing===1){modern++;assert.ok(auditSite(s).wholeZoneQuality);}
  assert.equal(generateSite(seed,'medium',undefined,{}, {...options,wholeZoneFurnishing:false}).wholeZoneFurnishing,undefined);
 }
 assert.ok(modern>=3);
});
