import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCirculationTree} from '../src/worldgen/privacy-aware-circulation.ts';
import {walkingNetwork,networkRoute,circulationClass} from '../src/worldgen/circulation-network.ts';
import {inspectCirculationTopology,inspectWalkingPassages} from '../src/worldgen/circulation-quality.ts';
import {humanCirculationReservations} from '../src/worldgen/human-circulation-reservations.ts';
import {inspectScopedJourneys} from '../src/worldgen/scoped-human-journeys.ts';
import {addSecurityPerimeter} from '../src/worldgen/security-perimeter.ts';
import {auditTacticalMobility} from '../src/worldgen/tactical-mobility-audit.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {passable,withTemporarySiteGeometry,route} from '../src/breach-core.ts';
const seg=(x,y,x2,y2)=>({a:{x,y},b:{x:x2,y:y2}});
const room=(id,x,purpose,extra={})=>({id,x,y:100,w:180,h:180,purpose,kind:purpose==='hallway'?'hall':'room',tone:0,zoneId:id,...extra});
const shell=[seg(100,100,460,100),seg(460,100,460,280),seg(460,280,100,280),seg(100,280,100,100)];
const site=(a='living',b='kitchen',kind='house')=>({
 seed:0,name:'SD4 test',archetype:kind,scale:'medium',rooms:[room('A',100,a),room('B',280,b)],
 spatialDesign:1,functionalProgram:1,architecturalTransitions:1,circulationDesign:1,
 walls:shell,doors:[],openings:[],windows:[],cover:[],spawn:[{x:60,y:190}],enemies:[],
 entrance:{x:60,y:190},objective:{x:390,y:220},extract:{x:60,y:190},
 bounds:{minX:0,minY:0,maxX:850,maxY:850}
});
test('public backbone connects before private transit even when sensitive edges are cheaper',()=>{
 const edges=[{a:0,b:1,score:-20,free:false,eligible:true},
 {a:1,b:2,score:-20,free:false,eligible:true},{a:0,b:2,score:50,free:false,eligible:true}];
 assert.deepEqual([...chooseCirculationTree(['living','bedroom','hallway'],edges,true)].sort(),[1,2]);
 assert.equal(circulationClass(room('H',100,'hallway')),'primary');
});
test('actual open seam is traversable; closed walls and serving apertures are not',()=>{
 const s=site();
 assert.equal(walkingNetwork(s).links.length,1);
 assert.ok(networkRoute(walkingNetwork(s),'A','B'));
 const closed={...s,walls:[...shell,seg(280,100,280,280)]};
 assert.equal(walkingNetwork(closed).links.length,0);
 const serving={...s,walls:[...shell,seg(280,100,280,160),seg(280,220,280,280)],
 openings:[{id:'SERVE',kind:'serving',...seg(280,160,280,220)}]};
 assert.equal(walkingNetwork(serving).links.length,0);
});
test('network detects private transit and avoids other households',()=>{
 const n={nodes:[
 {id:'A',role:'living',classification:'shared',owner:'["PRIMARY","A"]',center:{x:0,y:0}},
 {id:'B',role:'bedroom',classification:'private',owner:'["PRIMARY","A"]',center:{x:100,y:0}},
 {id:'C',role:'kitchen',classification:'service',owner:'["PRIMARY","A"]',center:{x:200,y:0}},
 {id:'D',role:'living',classification:'shared',owner:'["PRIMARY","B"]',center:{x:100,y:100}}],
 links:[['A','B'],['B','C'],['A','D'],['D','C']].map(([a,b],i)=>({id:String(i),a,b,kind:'door',span:seg(100,0,100,48),width:48,ownershipShared:a!=='D'&&b!=='D'})),entryRooms:['A']};
 const r=networkRoute(n,'A','C');assert.deepEqual(r.rooms,['A','B','C']);assert.deepEqual(r.privateTransit,['B']);
 const local={...n,nodes:n.nodes.slice(0,3),links:n.links.slice(0,2)};
 assert.deepEqual(inspectCirculationTopology(local).privateThroughRooms,['B']);
 assert.deepEqual(inspectCirculationTopology(local).nonPrivateIslands,['C']);
});
test('bathroom reservations protect real approach without reserving a serving hatch',()=>{
 const s=site('living','bathroom');
 s.walls=[...shell,seg(280,100,280,166),seg(280,214,280,280)];
 s.doors=[{id:'BATH',...seg(280,166,280,214),open:false,openedAt:-1}];
 const reservations=humanCirculationReservations(s);
 assert.ok(reservations.some(r=>r.roomId==='B'&&r.humanPrimary&&r.kind==='door-approach'));
 const closed={...s,doors:[],openings:[{id:'SERVE',kind:'serving',...seg(280,166,280,214)}]};
 assert.equal(humanCirculationReservations(closed).length,0);
 assert.equal(humanCirculationReservations({...s,circulationDesign:undefined}).length,0);
});
test('doorless mobility probe checks real cover, without creating live doors',()=>{
 const s=site();
 const clear=inspectWalkingPassages(s);assert.ok(clear.checked);
 const blocked={...s,cover:[{x:280,y:190,w:22,h:180,fixture:'half-wall',low:true}]};
 assert.ok(inspectWalkingPassages(blocked).issues.length||walkingNetwork(blocked).links.length===0);
 assert.deepEqual(s.doors,[]);
});
test('staff journeys start inside the relevant workplace and record physical path length',()=>{
 const s=site('stockroom','sales','retail');
 let origins=[];
 const report=withTemporarySiteGeometry(s,()=>inspectScopedJourneys(s,passable,(a,b)=>{origins.push(a);return route(a,b)}));
 assert.ok(report.legs.some(l=>l.profile==='restock'&&l.status==='ok'&&l.from==='A'&&l.to==='B'));
 assert.ok(origins.some(p=>p.x>100&&p.x<280));
 assert.ok(report.legs.every(l=>l.length===undefined||l.length>=0));
});
test('property gates have physical clearance or omit an optional invalid installation',()=>{
 const s=site();s.exteriorZones=[{id:'rear-property',x:620,y:550,w:260,h:130}];
 const next=addSecurityPerimeter(s,0);
 const gate=next.doors.find(d=>d.id==='PROPERTY-GATE');
 assert.ok(gate,'clear property can support a gate');
 const audit=auditTacticalMobility({...next,doors:[gate]});
 assert.equal(audit.blockedFlow+audit.blockedApproaches+audit.blockedSwings+audit.pinchedThresholds,0);
 const blocked={...s,cover:[{x:620,y:550,w:260,h:120,fixture:'shed'}]};
 assert.equal(addSecurityPerimeter(blocked,0).doors.length,0);
});
test('shallow exterior approach can turn alongside a real fence, but still requires a swept lane',()=>{
 const s=site();s.exteriorZones=[{id:'rear-property',x:620,y:48,w:260,h:74}];
 const next=addSecurityPerimeter(s,0);
 const gate=next.doors.find(d=>d.id==='PROPERTY-GATE');
 assert.ok(gate,'a shallow exterior strip with lateral clearance must retain its gate');
 const local={...next,doors:[gate]};
 assert.equal(auditTacticalMobility(local).blockedFlow,0);
 assert.ok(auditTacticalMobility({...local,circulationDesign:undefined}).blockedFlow>0,'legacy straight-depth measurement is not the same as a physically swept gate approach');
 const obstruction={...local,cover:[...local.cover,{x:620,y:25,w:110,h:28,fixture:'shed'}]};
 assert.ok(auditTacticalMobility(obstruction).blockedFlow+auditTacticalMobility(obstruction).blockedApproaches>0);
});
test('production defaults to SD4 and retains explicit SD3 policy',()=>{
 for(const [kind,seed] of [['house',0],['restaurant',6],['motel',43],['office',3]]){
  const options={archetype:kind};
  const s=generateSite(seed,'medium',undefined,{},options);
  assert.equal(s.circulationDesign,1);
  const report=auditSite(s);
  assert.ok(report.walkingNetwork&&report.scopedJourneys&&report.walkingPassages&&report.circulationTopology);
  assert.equal(report.scopedJourneys.attempted,report.scopedJourneys.legs.length);
  const old=generateSite(seed,'medium',undefined,{}, {...options,circulationDesign:false});
  assert.equal(old.architecturalTransitions,1);assert.equal(old.circulationDesign,undefined);
 }
});
