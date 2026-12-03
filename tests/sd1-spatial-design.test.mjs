import test from 'node:test';
import assert from 'node:assert/strict';
import {describeSpatialDesign,openSpaceSeams,permitsMixedUseSeam} from '../src/worldgen/spatial-design.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {generateSite} from '../src/breach-site.ts';
import {assessRoomContracts} from '../src/worldgen/room-contracts.ts';
import {missingPhysicalWorkflowLinks} from '../src/worldgen/workflow-door-audit.ts';
import {circulationReservations} from '../src/worldgen/circulation-reservations.ts';
import {auditSite} from '../src/breach-site-audit.ts';
const room=(id,x,purpose,extra={})=>({id,x,y:0,w:140,h:140,kind:'room',tone:0,purpose,...extra});
const seam={a:{x:140,y:0},b:{x:140,y:140}};
const sample=(rooms,walls=[],doors=[],openings=[])=>({rooms,walls,doors,openings,cover:[],archetype:'house',spatialDesign:1});
test('physical enclosure has independently identifiable activities, preserving legacy IDs',()=>{
 const site=sample([room('A',0,'living'),room('B',140,'kitchen'),room('C',280,'dining')]);
 const before=JSON.stringify(site),model=describeSpatialDesign(site);
 assert.equal(model.spaces.length,1);assert.equal(model.zones.length,3);
 assert.equal(model.departments.length,1);
 assert.equal(model.seams.length,2);
 assert.equal(model.spaces[0].floorArea,3*140*140);
 assert.deepEqual(model.zones.map(z=>z.legacyZoneId),['A','B','C']);
 assert.equal(JSON.stringify(site),before);
});
test('walls, explicit doors, arches and ownership preserve separate spaces',()=>{
 const a=room('A',0,'living'),b=room('B',140,'kitchen');
 for(const site of [sample([a,b],[seam]),sample([a,b],[],[{id:'D',...seam}]),
  sample([a,b],[],[],[{id:'OPEN',...seam,kind:'wide'}]),sample([a,{...b,unitId:'U'}]),
  sample([a,{...b,structureId:'ANNEX'}]),sample([a,{...b,y:140}])]){
   assert.equal(describeSpatialDesign(site).spaces.length,2);
 }
});
test('disconnected kitchens retain separate zones in same department; bedrooms are independent',()=>{
 const site=sample([room('A',0,'kitchen'),room('B',140,'kitchen'),room('C',280,'bedroom'),room('D',420,'bedroom')],[seam,{a:{x:280,y:0},b:{x:280,y:140}},{a:{x:420,y:0},b:{x:420,y:140}}]);
 const model=describeSpatialDesign(site);
 assert.equal(model.zones.length,4);
 assert.deepEqual(model.departments.find(d=>d.role==='household-common').repeatedRoles,['kitchen']);
 assert.equal(model.departments.filter(d=>d.role==='bedroom').length,2);
});
test('open-plan policy explicitly preserves private room and unit boundaries',()=>{
 const a=room('A',0,'living'),b=room('B',140,'kitchen');
 assert.equal(permitsMixedUseSeam('house',a,b,140,0),true);
 assert.equal(permitsMixedUseSeam('house',a,b,140,1),false);
 assert.equal(permitsMixedUseSeam('house',a,{...b,purpose:'bathroom'},140,0),false);
 assert.equal(permitsMixedUseSeam('apartment',a,{...b,unitId:'U'},140,0),false);
 assert.equal(permitsMixedUseSeam('house',a,b,70,0),false);
});
test('circulation-only space may be empty; legacy audits and true essentials retain their rules',()=>{
 const site=sample([room('A',0,'aisle'),room('B',140,'foyer'),room('C',280,'vestibule'),room('D',420,'bedroom')]);
 assert.deepEqual(assessRoomContracts(site).filter(r=>!r.complete).map(r=>r.purpose),['bedroom']);
 assert.equal(assessRoomContracts({...site,spatialDesign:undefined}).filter(r=>!r.complete).length,4);
});
test('workflow and furnishing reservations recognize actual open seam, not a solid wall',()=>{
 const site=sample([room('A',0,'dining'),room('B',140,'kitchen')]);
 assert.equal(missingPhysicalWorkflowLinks(site).length,0);
 assert.equal(missingPhysicalWorkflowLinks({...site,walls:[seam]}).length,1);
 const reserved=circulationReservations(site).filter(r=>r.sharedSpace);
 assert.deepEqual(new Set(reserved.map(r=>r.roomId)),new Set(['A','B']));
});
test('production compiler creates some actual shared spaces without redefining zone roles',()=>{
 let found=0;
 for(const kind of ['house','townhouse','retail','office','clinic','restaurant'])for(const seed of [0,2,3]){
  const site=compileArchitecturalSite(kind,seed,'medium','',undefined,false,true,true);
  const model=describeSpatialDesign(site);
  if(model.spaces.some(s=>new Set(model.zones.filter(z=>z.spaceId===s.id).map(z=>z.role)).size>1))found++;
  assert.equal(model.zones.flatMap(z=>z.roomIds).length,site.rooms.length);
 }
 assert.ok(found>0,'No actual mixed-use space emitted');
});
test('normal generation defaults to SD1 and legacy override remains available',()=>{
 const modern=generateSite(0,'small',undefined,{}, {archetype:'house'});
 const legacy=generateSite(0,'small',undefined,{}, {archetype:'house',spatialDesign:false});
 assert.equal(modern.spatialDesign,1);assert.equal(legacy.spatialDesign,undefined);
 assert.ok(auditSite(modern).spatialDesign);
 assert.equal(auditSite(legacy).spatialDesign,undefined);
 assert.deepEqual(describeSpatialDesign(modern),describeSpatialDesign(modern));
});
