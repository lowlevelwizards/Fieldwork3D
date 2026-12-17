import test from 'node:test';
import assert from 'node:assert/strict';
import {createA3Session,DEFAULT_A3_CONFIG} from '../src/a3-physicality-scenarios.ts';
import {team} from '../src/breach-game.ts';
import {groundItemFit} from '../src/breach-ground-item-fit.ts';
import {releaseDownedSuspectWeapons} from '../src/breach-suspect-weapons.ts';
import {snapshot} from '../src/breach-replay.ts';
const create=scenario=>createA3Session({...DEFAULT_A3_CONFIG,scenario,operators:1,intent:'hold'});

test('rotated equipment fits either side of a solid without moving a valid center',()=>{
 const s=create('brace-wall'),a=team(s)[0];
 for(const weapon of ['carbine','smg','rifle','shotgun']){
  a.weapon=weapon;
  const fit=groundItemFit(s,a);
  for(const sign of [1,-1]){
   const p={x:167-sign*15,y:223};
   const result=fit(p,sign===1?0:Math.PI);
   assert.deepEqual(result?.p,p);
   assert.ok(Math.abs(Math.cos(result.heading))<.01);
   assert.deepEqual(fit(p,sign===1?0:Math.PI),result);
  }
  assert.equal(fit({x:167,y:223}),null);
 }
});
test('equipment respects current door leaves and solid cover',()=>{
 const s=create('doorway'),a=team(s)[0];
 assert.equal(groundItemFit(s,a)({x:270,y:220}),null);
 const c=create('brace-cover');
 assert.equal(groundItemFit(c,team(c)[0])({x:178,y:223}),null);
});
test('drop stays unique and playback retains the final transform',()=>{
 const s=create('brace-wall'),a=s.operators.find(o=>o.side==='red');
 Object.assign(a,{p:{x:153,y:223},heading:0,health:0,downedAt:0});
 releaseDownedSuspectWeapons(s,a);releaseDownedSuspectWeapons(s,a);
 const items=s.droppedFirearms.filter(w=>!w.secondaryWeapon);
 assert.equal(items.length,1);
 const item=items[0],copy=snapshot(s).droppedFirearms.find(w=>w.id===item.id);
 assert.deepEqual(copy.p,item.p);assert.equal(copy.heading,item.heading);
 assert.equal(copy.physicalId,item.physicalId);
});
