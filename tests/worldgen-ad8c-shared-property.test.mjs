import test from 'node:test';
import assert from 'node:assert/strict';
import {addDetachedStructure} from '../src/worldgen/detached-structures.ts';
import {addConnectedAnnex} from '../src/worldgen/connected-annexes.ts';
import {orientArchitecturalSite} from '../src/worldgen/site-orientation.ts';
import {planSharedPropertyExterior,isPropertyAccess,overlapsSharedAccess,overlapsPropertyRect} from '../src/worldgen/shared-property-exterior.ts';
import {addExteriorProperty} from '../src/worldgen/exterior-sites.ts';
import {exteriorZoneRenderLift} from '../src/rendering/property-surface-elevation.ts';
import {generateSite} from '../src/breach-site.ts';
const fixture=()=>({seed:12,name:'property witness',archetype:'house',rooms:[
 {id:'R1',x:100,y:100,w:320,h:300,kind:'room',purpose:'living',tone:0}],
 walls:[{a:{x:100,y:100},b:{x:420,y:100}},{a:{x:100,y:100},b:{x:100,y:400}},
 {a:{x:420,y:100},b:{x:420,y:400}},{a:{x:100,y:400},b:{x:239,y:400}},
 {a:{x:281,y:400},b:{x:420,y:400}}],
 doors:[{id:'FRONT',a:{x:239,y:400},b:{x:281,y:400},open:false,openedAt:-1}],
 cover:[],spawn:[{x:260,y:450}],entrance:{x:260,y:450},extract:{x:260,y:500},
 objective:{x:260,y:250},enemies:[],roomCount:1,layout:'corridor',
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
const roomRect=r=>({x:r.x+r.w/2,y:r.y+r.h/2,w:r.w,h:r.h});
test('ordinary properties acquire no new exterior geometry',()=>{
 assert.deepEqual(planSharedPropertyExterior(fixture()),[]);
});
test('shared yards and access strips use actual exterior ground in every orientation',()=>{
 for(const connect of [false,true])for(const seed of [12,13]){
  const base=(connect?addConnectedAnnex:addDetachedStructure)(fixture(),seed);
  assert.ok(base);
  for(const orientation of [0,11,22,33]){
   const site=orientArchitecturalSite(base,orientation);
   const zones=planSharedPropertyExterior(site),paths=zones.filter(isPropertyAccess);
   assert.ok(zones.some(z=>z.id.startsWith('ad8-shared-')));
   assert.equal(paths.length,connect?1:2);
   for(const z of zones){
    assert.ok(z.w>0&&z.h>0);
    assert.ok(site.rooms.every(r=>!overlapsPropertyRect(z,roomRect(r))));
   }
   assert.ok(paths.every(z=>exteriorZoneRenderLift(z.id)>exteriorZoneRenderLift('ad8-shared-0')));
   const spot={x:paths[0].x,y:paths[0].y,w:8,h:8};
   assert.equal(overlapsSharedAccess(zones,spot),true);
   assert.deepEqual(planSharedPropertyExterior(site),zones);
   const furnished=addExteriorProperty(site,site.seed,false);
   assert.deepEqual(furnished.exteriorZones.filter(z=>z.id.startsWith('ad8-')),zones);
   assert.equal(furnished.cover.some(o=>overlapsSharedAccess(zones,o,0)),false);
  }
 }
});
test('generated shared-property paths survive final furnishing and frontage planning',()=>{
 let accepted=0,fallbacks=0;
 for(const kind of ['house','warehouse','office'])for(const connected of [false,true]){
  const site=generateSite(connected?12:11,'medium',undefined,{},{
   archetype:kind,detachedStructures:!connected,connectedAnnexes:connected});
  if(site.rooms.some(r=>r.structureId)){
   accepted++;
   const paths=site.exteriorZones.filter(isPropertyAccess);
   assert.ok(paths.length>0);
   assert.equal(site.cover.some(o=>overlapsSharedAccess(paths,o,0)),false);
   assert.deepEqual(paths,planSharedPropertyExterior(site).filter(isPropertyAccess));
  }else fallbacks++;
 }
 console.log('AD8c final property coverage',{accepted,fallbacks});
 assert.equal(accepted+fallbacks,6);
});
