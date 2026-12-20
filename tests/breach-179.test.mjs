import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';
import {muzzleAtShot} from '../src/breach-muzzle.ts';
import {assessFireLane} from '../src/breach-fire-safety.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';

const base={x:0,z:0,heading:0,weaponYaw:0,
  weapon:'carbine',aim:.9,velocity:0,recoil:0,posture:'stand'};
const wall=(x)=>({a:{x,y:-55},b:{x,y:55}});
test('179: real barrel fits freely in open floor, including different headings',()=>{
 for(const heading of [0,Math.PI/4,-Math.PI/2,2.5]){
  const p={...base,heading,weaponYaw:heading};
  const result=weaponClearance(p,[],[],[]);
  assert.equal(result.blocked,false);
  assert.equal(result.obstruction,false);
  assert.equal(result.retraction,0);
  assert.deepEqual(result.muzzle,muzzleAtShot(p));
 }
});
test('179: wall approach folds gun before impact without jumping sockets',()=>{
 const normal=muzzleAtShot(base);
 const short=muzzleAtShot({...base,obstruction:true});
 assert.ok(short.x<normal.x-1);
 const geometry=wall((normal.x+short.x)/2);
 const result=weaponClearance(base,[],[],[geometry]);
 assert.equal(result.blocked,false);
 assert.ok(result.muzzle.x<normal.x);
 assert.ok(result.muzzle.x<geometry.a.x);
 assert.ok(result.obstruction||result.shoulderPullback!==undefined,
  'first retract within reach; only then use underarm compression');
 assert.ok(result.compression>=0&&result.compression<=1);
 // The authorized retraction is now ONE continuous progress channel.
 // Legacy clearanceRetraction must never perform a second stock teleport.
 const ready=fitWeaponPose({weapon:'carbine',handling:'short',yaw:0,
   recoil:0,shortCompression:0,shortFrom:'ads'});
 const tucked=fitWeaponPose({weapon:'carbine',handling:'short',yaw:0,
   recoil:0,shortCompression:1,shortFrom:'ads'});
 const legacy=fitWeaponPose({weapon:'carbine',handling:'short',yaw:0,
   recoil:0,shortCompression:1,shortFrom:'ads',
   clearanceRetraction:2.35});
 assert.ok(tucked.stock.x<ready.stock.x-2);
 assert.deepEqual(tucked.stock.toArray(),legacy.stock.toArray());
});
test('179: a nearby wall still vetoes the physical projectile path, without moving actor',()=>{
 const before=JSON.stringify(base);
 const obstacle=wall(17);
 const result=weaponClearance(base,[],[],[obstacle]);
 assert.ok(result.obstruction||result.shoulderPullback!==undefined,
  'close wall must be respected by either pullback or short stock');
 // A tucked muzzle may clear the wall, unlike the old arbitrary 18-unit
 // exclusion; a real shot from that muzzle must still hit the wall.
 const origin={x:result.muzzle.x,y:result.muzzle.z};
 const lane=assessFireLane(origin,result.muzzle.y,
  {x:100,y:0},result.muzzle.y,[],[obstacle],[]);
 assert.ok(result.blocked||lane.blocker==='wall',
  'either the rigid gun or the full projectile path must veto the wall');
 assert.ok(result.retraction>0||result.shoulderPullback!==undefined);
 assert.equal(JSON.stringify(base),before);
});
test('179: door leaf and height-aware cover use the actual muzzle sweep',()=>{
 const normal=muzzleAtShot(base);
 const short=muzzleAtShot({...base,obstruction:true});
 const x=(normal.x+short.x)/2;
 const door={id:'door',a:{x,y:-30},b:{x,y:30},
   open:false,openedAt:0};
 const result=weaponClearance(base,[door],[],[]);
 assert.ok(result.obstruction);
 const low={x,y:0,w:2,h:60,low:true};
 const cover=weaponClearance(base,[],[low],[]);
 assert.equal(cover.blocked,false);
 // Waist-high cover should not behave like a ceiling-height wall.
 assert.equal(cover.obstruction,false);
});
test('179: renderer and combat use the same clearance, no motor displacement',()=>{
 const render=readFileSync(
   new URL('../src/breach-3d.ts',import.meta.url),'utf8');
 const gameplay=readFileSync(
   new URL('../src/breach-game.ts',import.meta.url),'utf8');
 const firing=readFileSync(
   new URL('../src/breach-firing-pipeline.ts',import.meta.url),'utf8');
 const resolver=readFileSync(
   new URL('../src/breach-shot-resolution.ts',import.meta.url),'utf8');
 const rig=readFileSync(
   new URL('../src/breach-operator-animation-controller.ts',import.meta.url),'utf8');
 assert.match(render,/const clearance=handlingDecision\.placement/);
 assert.match(render,/handlingDecision,posePeople:nearbyAllies/);
 assert.match(rig,/const placement=p\.handlingDecision\?\.placement/);
 assert.match(rig,/clearanceRetraction:placement\.retraction,clearanceBlocked:placement\.blocked/);
 assert.match(resolver,/resolveHandlingDecision\(sightInput,[^\n]+\.placement/);
 assert.match(gameplay,/runCombat\.fire\(s,a,h\)/);
 assert.match(resolver,/if\(sightClearance.blocked\)/);
 assert.match(resolver,/if\(shotClearance.blocked\)/);
 assert.match(firing,/if\(clearance.blocked\)return/);
 assert.match(rig,/clearanceRetraction:p.clearanceRetraction/);
 assert.doesNotMatch(render,/obstruction:!isClear/);
});
