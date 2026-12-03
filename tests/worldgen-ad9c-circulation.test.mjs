import test from 'node:test';
import assert from 'node:assert/strict';
import {geometrySeams,geometryCirculationReservations} from '../src/worldgen/geometry-circulation.ts';
import {overlapsCirculationReservation} from '../src/worldgen/circulation-reservations.ts';
import {rotatedFootprint} from '../src/worldgen/prop-orientation.ts';
import {auditGeneratedSite} from '../src/breach-site-audit.ts';
const room={id:'A',zoneId:'ZONE-1',kind:'room',purpose:'sales',x:0,y:0,w:180,h:160,tone:0};
const other={...room,id:'B',x:180,y:40,w:100,h:100};
const site={rooms:[room,other],planFamily:'compound alcove',walls:[],doors:[{id:'FRONT',a:{x:0,y:60},b:{x:0,y:102}}],openings:[]};
test('real open seams on a compound footprint reserve a continuous through-route',()=>{
 const seams=geometrySeams(site);
 assert.equal(seams.length,2);
 const lanes=geometryCirculationReservations(site);
 assert.ok(lanes.filter(l=>l.roomId==='A').length>=4);
 assert.ok(lanes.some(l=>l.roomId==='B'));
 assert.ok(overlapsCirculationReservation({x:160,y:90,w:20,h:20},lanes,'A'));
 const blocked={...site,walls:[{a:{x:180,y:40},b:{x:180,y:140}}]};
 assert.deepEqual(geometrySeams(blocked),[]);
 assert.deepEqual(geometryCirculationReservations({...site,planFamily:'ordinary'}),[]);
});
test('turning an already oriented fixture uses relative parity, not a second absolute swap',()=>{
 const item={w:20,h:60,orientation:1};
 assert.deepEqual(rotatedFootprint(item,1),{w:20,h:60});
 assert.deepEqual(rotatedFootprint(item,3),{w:20,h:60});
 assert.deepEqual(rotatedFootprint(item,0),{w:60,h:20});
});
test('record C0 seed 113 medium retail mobility witness without hiding blocked routes',()=>{
 const result=auditGeneratedSite(113,'medium');
 assert.equal(result.archetype,'retail');
 assert.deepEqual(result.errors,[]);
 console.log('AD9c C0 seed 113 mobility',{blockedApproaches:result.mobilityQuality.blockedApproaches,blockedFlow:result.mobilityQuality.blockedFlow,quality:result.compositeQuality.score});
});
