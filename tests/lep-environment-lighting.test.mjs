import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {environmentPower} from '../src/equipment-operation-environment.ts';
import {setSiteFixtureSwitch} from '../src/equipment-site-power.ts';
import {resolvedStaticLighting} from '../src/equipment-lighting-program-cache.ts';
import {daylightSources,windowLightTransmission,connectedRoomAmbient} from '../src/equipment-room-daylight.ts';
import {localIlluminationField,actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {lightRadialGain,materialLightGain,illuminationAt} from '../src/equipment-light-field.ts';
import {LocalIlluminationReceiver,enableLocalIlluminationMaterial} from '../src/rendering/breach-local-illumination.ts';
const p=(x,y)=>({x,y}),wall=(x1,y1,x2,y2)=>({a:p(x1,y1),b:p(x2,y2)});
const room=(id,x)=>({id,x,y:80,w:160,h:160,kind:'room',tone:1,purpose:'living'});
const door={id:'AB',...wall(240,135,240,185),open:false,openFraction:0,openedAt:-1,kind:'hinged',hinge:'a',style:'wood'};
const window={id:'W',x:80,y:160,width:80,vertical:true};
const fixture=()=>({seed:912,name:'LEP light transfer',layout:'corridor',archetype:'house',condition:'occupied',conditionLevel:12,
 rooms:[room('a',80),room('b',240),room('c',400)],roomCount:3,
 walls:[wall(80,80,560,80),wall(80,240,560,240),wall(80,80,80,120),wall(80,200,80,240),
 wall(240,80,240,135),wall(240,185,240,240),wall(400,80,400,240),wall(560,80,560,240)],
 doors:[{...door}],windows:[{...window}],cover:[],enemies:[p(490,160)],
 spawn:[p(100,160),p(120,160),p(140,160),p(160,160)],entrance:p(60,160),objective:p(490,160),extract:p(580,160),
 bounds:{minX:0,minY:0,maxX:640,maxY:320}});
function session(mode='day'){
 const site=fixture(),s=newSession(0,912,'floor-plan','small','hold',site);
 s.lightingMode=mode;s.sitePower=environmentPower(site,{mode,power:'supplied'});
 for(const f of resolvedStaticLighting(s).electrical.program.fixtures)setSiteFixtureSwitch(s,f.id,false);
 return s;
}
function advance(s){s.seconds+=.25;s.objectRevision++;}
test('LEP1 windowed room receives daylight across its footprint, open connection transfers less, opaque wall does not',()=>{
 const s=session();
 try{
  const closed=resolvedStaticLighting(s),field=localIlluminationField(s);
  assert.ok(closed.roomFill.get('a')>.3);
  assert.ok(field.sample(p(215,210))>.3);
  assert.ok(field.sample(p(320,160))<.02);
  s.doors[0].open=true;s.doors[0].openFraction=1;advance(s);
  const open=resolvedStaticLighting(s),next=localIlluminationField(s);
  assert.ok(open.roomFill.get('b')>.09);
  assert.ok(next.sample(p(380,210))>.09);
  assert.ok(next.sample(p(480,160))<.02);
  assert.equal(next.sample(p(40,160)),.85);
  assert.equal(resolvedStaticLighting(s),open);
  for(const a of s.operators.filter(a=>a.health>0))assert.equal(next.sample(a.p),actorLightingLevels(s).get(a.id));
  s.doors[0].openFraction=.5;advance(s);
  assert.ok(resolvedStaticLighting(s).roomFill.get('b')<open.roomFill.get('b'));
  s.doors[0].open=false;s.doors[0].openFraction=0;advance(s);
  assert.ok(localIlluminationField(s).sample(p(320,160))<.02);
 }finally{activateSite(null);}
});
test('LEP1 closed opaque covering removes direct daylight and spill; night remains dark',()=>{
 const s=session();
 try{
  s.doors[0].open=true;s.doors[0].openFraction=1;advance(s);
  const before=resolvedStaticLighting(s);
  s.windows[0].covering={family:'curtain',side:1,opening:0,palette:'linen',integrity:1};advance(s);
  assert.equal(windowLightTransmission(s.windows[0]),0);
  assert.equal(daylightSources(s,.85).length,0);
  const after=resolvedStaticLighting(s);
  assert.notEqual(after,before);
  assert.ok(localIlluminationField(s).sample(p(210,200))<.02);
  assert.ok(localIlluminationField(s).sample(p(320,160))<.02);
 }finally{activateSite(null);}
 const night=session('night');
 try{assert.ok(localIlluminationField(night).sample(p(215,210))<.08);}
 finally{activateSite(null);}
});
test('LEP1 electrical spill obeys the same graph; two hops bounded',()=>{
 const s=session('night');
 try{
  setSiteFixtureSwitch(s,'light:a',true);
  const closed=resolvedStaticLighting(s);
  assert.ok(closed.roomFill.get('a')>.1);
  assert.equal(closed.roomFill.get('b')??0,0);
  s.doors[0].open=true;s.doors[0].openFraction=1;advance(s);
  const open=resolvedStaticLighting(s);
  assert.ok(open.roomFill.get('b')>0);
  assert.ok(open.roomFill.get('b')<open.roomFill.get('a'));
  assert.equal(open.roomFill.get('c')??0,0);
  setSiteFixtureSwitch(s,'light:a',false);
  assert.ok((resolvedStaticLighting(s).roomFill.get('b')??0)<open.roomFill.get('b'));
 }finally{activateSite(null);}
});
test('LEP2 shared radial profiles preserve legacy behavior and are bounded and monotonic',()=>{
 assert.equal(lightRadialGain(.5),.25);
 assert.equal(lightRadialGain(.5,'mounted'),.575);
 for(const profile of ['daylight','fixture','street','portable','mounted']){
  let last=1;
  for(let i=0;i<=100;i++){const v=lightRadialGain(i/100,profile);assert.ok(v>=0&&v<=last+1e-12);last=v;}
  assert.equal(last,0);
 }
 const src={id:'light',p:p(0,0),range:100,intensity:1,heading:0,halfAngle:.34,profile:'mounted'};
 assert.equal(illuminationAt(p(50,0),[src],[],0),.575);
 assert.equal(illuminationAt(p(50,0),[src],[wall(20,-30,20,30)],0),0);
 assert.equal(illuminationAt(p(-20,0),[src],[],0),0);
 assert.ok(materialLightGain(.15)>.035+.965*(.15/.62)**2*(3-2*.15/.62));
 assert.equal(materialLightGain(0),.035);assert.equal(materialLightGain(1),1);
});
test('LEP2 fallback contains room-local ambient, no repeated upload, no increase in sampling grid',()=>{
 const s=session(),renderer={},receiver=new LocalIlluminationReceiver(renderer);
 try{
  receiver.update(s);
  const bytes=receiver.roomFallback.image.data;
  assert.equal(bytes.length,256*4);
  assert.ok(bytes[4]>75);assert.ok(bytes[8]<6);assert.ok(bytes[12]<6);
  const version=receiver.roomFallback.version;
  s.seconds+=.25;receiver.update(s);assert.equal(receiver.roomFallback.version,version);
  s.doors[0].open=true;s.doors[0].openFraction=1;advance(s);receiver.update(s);
  assert.ok(receiver.roomFallback.version>version);assert.ok(bytes[8]>20);
  const m=new THREE.MeshStandardMaterial();enableLocalIlluminationMaterial(m);
  const shader={fragmentShader:'#include <opaque_fragment>',vertexShader:'',uniforms:{}};
  m.onBeforeCompile(shader,renderer);
  assert.equal(shader.uniforms.fwRoomFallback.value,receiver.roomFallback);
  m.dispose();
 }finally{receiver.dispose();activateSite(null);}
});

test('LEP1 existing open boundaries carry at most two bounces and never modify knowledge',()=>{
 const s=session();
 try{
  const site={...s.site,rooms:[...s.site.rooms,room('d',560)],
   walls:s.site.walls.filter(w=>w.a.x!==400&&w.a.x!==560),
   doors:[{...door,open:true,openFraction:1}],
   openings:[{id:'BC',kind:'arch',...wall(400,100,400,220)},{id:'CD',kind:'arch',...wall(560,100,560,220)}]};
  // Explicit solid jambs are part of the reused architecture description.
  site.walls.push(wall(400,80,400,100),wall(400,220,400,240),wall(560,80,560,100),wall(560,220,560,240));
  s.site=site;s.doors[0].open=true;s.doors[0].openFraction=1;
  const knowledge=[s.seenGround.size,s.intel.rooms.size,s.seconds,s.objectRevision];
  const levels=connectedRoomAmbient(s,new Map([['a',.55]]),[]);
  assert.ok(levels.get('b')>0);assert.ok(levels.get('c')>0);
  assert.ok(levels.get('c')<levels.get('b'));assert.equal(levels.get('d')??0,0);
  assert.equal(levels.get('a'),.55);
  assert.deepEqual([s.seenGround.size,s.intel.rooms.size,s.seconds,s.objectRevision],knowledge);
 }finally{activateSite(null);}
});
