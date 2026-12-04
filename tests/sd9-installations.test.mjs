import test from 'node:test';
import assert from 'node:assert/strict';
import {installationItem,installationValidator,ownedInstallationFootprint,segmentHitsRect} from '../src/worldgen/installation-geometry.ts';
import {planSpecializedEssentials,planSpecializedCompanions,inspectSpecializedInstallations,installationRelated} from '../src/worldgen/specialized-installations.ts';
import {wholeZonePlan,planWholeZoneFurnishing} from '../src/worldgen/whole-zone-furnishing.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {propDefinition} from '../src/worldgen/asset-catalog.ts';
const line=(x,y,xx,yy)=>({a:{x,y},b:{x:xx,y:yy}});
const room=(id,purpose,x=100,y=100,w=320,h=240)=>({id,purpose,x,y,w,h,kind:'room',zoneId:'Z',tone:0});
const shell=r=>[line(r.x,r.y,r.x+r.w,r.y),line(r.x+r.w,r.y,r.x+r.w,r.y+r.h),line(r.x+r.w,r.y+r.h,r.x,r.y+r.h),line(r.x,r.y+r.h,r.x,r.y)];
const sample=(kind,rooms,walls=[])=>({seed:1,archetype:kind,spatialDesign:1,functionalProgram:1,architecturalTransitions:1,circulationDesign:1,residentialDesign:kind==='house'?1:undefined,publicDesign:['restaurant','office','clinic','retail'].includes(kind)?1:undefined,industrialDesign:kind==='warehouse'?1:undefined,wholeZoneFurnishing:1,specializedInstallations:1,rooms,walls,doors:[],openings:[],windows:[],cover:[],spawn:[{x:10,y:10}],enemies:[],entrance:{x:10,y:10},objective:{x:10,y:10},extract:{x:10,y:10},bounds:{minX:0,minY:0,maxX:1000,maxY:1000}});
test('domestic and commercial kitchen groups use canonical fixtures and real walls',()=>{
 for(const kind of ['house','restaurant']){
  const r=room('K','kitchen'),s=sample(kind,[r],shell(r)),zones=wholeZonePlan(s);
  const added=planSpecializedEssentials(s,zones,[],installationValidator(s));
  const expected=kind==='restaurant'?['fridge','prep-table','commercial-range','dish-station']:['fridge','counter','stove','sink'];
  assert.deepEqual(added.map(o=>o.fixture).sort(),expected.sort());
  for(const o of added){const d=propDefinition(o.fixture);assert.equal(o.w,o.orientation%2?d.depth:d.width);assert.equal(o.h,o.orientation%2?d.width:d.depth);}
  const q=inspectSpecializedInstallations({...s,cover:added},zones)[0];assert.equal(q.wallSupported,4);assert.ok(q.coordinatedWetOrKitchen);
 }
});
test('an impossible atomic template does not commit a partial kitchen',()=>{
 const r=room('K','kitchen',100,100,75,75),s=sample('house',[r],shell(r));
 assert.deepEqual(planSpecializedEssentials(s,wholeZonePlan(s),[],installationValidator(s)),[]);
});
test('bathroom assembly retains every essential fixture and working face',()=>{
 const r=room('B','bathroom',100,100,220,180),s=sample('house',[r],shell(r));
 const out=planSpecializedEssentials(s,wholeZonePlan(s),[],installationValidator(s));
 assert.ok(out.some(o=>o.fixture==='shower'||o.fixture==='bathtub'));assert.ok(out.some(o=>o.fixture==='sink'));assert.ok(out.some(o=>o.fixture==='toilet'));
 assert.ok(installationValidator(s)([r],[],out));
});
test('desk and dining companions face a real primary anchor',()=>{
 for(const [role,anchorId,chairId] of [['office','desk','office-chair'],['dining','dining-table','chair']]){
  const r=room('R',role),s=sample('office',[r],shell(r)),anchor=installationItem(anchorId,{x:260,y:220},0);
  const z=[{rooms:[r],role,primary:[],companions:[[chairId],[chairId]]}];
  const out=planSpecializedCompanions(s,z,[anchor],installationValidator(s));
  assert.ok(out.length>=1);assert.ok(out.every(o=>installationRelated(role,anchor,o)));
  assert.deepEqual(out,planSpecializedCompanions(s,z,[anchor],installationValidator(s)));
 }
});
test('shelf banks retain a real clear strip and reject neighboring obstruction',()=>{
 const r=room('S','storage'),s=sample('warehouse',[r],shell(r)),rack=installationItem('rack',{x:260,y:160},0);
 const z=[{rooms:[r],role:'storage',primary:[],companions:[['rack']]}];
 const out=planSpecializedCompanions(s,z,[rack],installationValidator(s));
 assert.equal(out.length,1);assert.ok(installationRelated('storage',rack,out[0]));
 assert.ok(installationValidator(s)([r],[rack],out,true));
});
test('seam-spanning table requires exact owned floor union, never a wall, door or polygon cut',()=>{
 const a=room('A','dining',100,100,120,180),b=room('B','dining',220,100,120,180);
 const s=sample('house',[a,b]),table=installationItem('dining-table',{x:217,y:190},0);
 assert.ok(ownedInstallationFootprint(s,[a,b],table));
 const wall=line(220,100,220,280);
 assert.equal(ownedInstallationFootprint({...s,walls:[wall]},[a,b],table),false);
 const owned={...b,unitId:'other'};
 assert.equal(ownedInstallationFootprint({...s,rooms:[a,owned]},[a,owned],table),false);
 const polygon={...b,polygon:[{x:220,y:100},{x:340,y:100},{x:340,y:280},{x:290,y:280}]};
 assert.equal(ownedInstallationFootprint({...s,rooms:[a,polygon]},[a,polygon],table),false);
 assert.equal(ownedInstallationFootprint({...s,doors:[{id:'D',...wall,open:false,openedAt:-1}]},[a,b],table),false);
 assert.ok(segmentHitsRect(line(0,0,50,50),{x:20,y:20,w:10,h:10}));
});
test('atomic validator protects working faces and apertures from incidental groups',()=>{
 const r=room('K','kitchen'),s=sample('house',[r],shell(r)),sink=installationItem('sink',{x:200,y:160},0);
 const d=propDefinition('sink'),block=installationItem('crate',{x:200,y:160+d.depth/2+16},0);
 assert.equal(installationValidator(s)([r],[sink],[block],true),false);
 const crossing=installationItem('crate',{x:100,y:210},0);
 assert.equal(installationValidator(s)([r],[],[crossing]),false);
});
test('integrated planner deterministic and SD8 control explicit',()=>{
 const r=room('K','kitchen'),s=sample('house',[r],shell(r));
 const a=planWholeZoneFurnishing(s,[]);assert.deepEqual(a,planWholeZoneFurnishing(s,[]));
 assert.equal(inspectSpecializedInstallations({...s,cover:a},wholeZonePlan(s))[0].completePrimary,true);
 let modern=0;
 for(const [archetype,seed] of [['house',47],['restaurant',6],['office',40],['warehouse',54]]){
  const opts={archetype,vehiclePlacement:false,streetInfrastructure:false};
  const current=generateSite(seed,'medium',undefined,{},opts);
  assert.deepEqual(auditSite(current).errors,[]);
  if(current.specializedInstallations===1){modern++;assert.ok(auditSite(current).installationQuality);}
  assert.equal(generateSite(seed,'medium',undefined,{}, {...opts,specializedInstallations:false}).specializedInstallations,undefined);
 }
 assert.ok(modern>=2);
});
