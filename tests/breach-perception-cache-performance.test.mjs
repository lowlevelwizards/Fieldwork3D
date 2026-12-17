import test from 'node:test';
import assert from 'node:assert/strict';
import {PerceptionPairCache} from '../src/breach-perception-cache.ts';

const actor=(id,x=0,y=0)=>({
 id,p:{x,y},heading:0,health:3,posture:'stand'
});
test('geometric visibility shared for exact same actor-pair inputs only',()=>{
 const cache=new PerceptionPairCache();
 const a=actor('rook'),b=actor('guard',40,10);let rays=0;
 const doors=[{id:'D1',open:false,openFraction:0,
   a:{x:15,y:-8},b:{x:15,y:8},openedAt:0}];
 const check=()=>cache.get(a,b,1,'1:3',doors,()=>{rays++;return true;});
 assert.equal(check(),true);
 assert.equal(check(),true);
 assert.equal(rays,1);
 a.heading=.1;
 assert.equal(check(),true);assert.equal(rays,2,'facing invalidation');
 b.p.y=11;
 assert.equal(check(),true);assert.equal(rays,3,'movement invalidation');
 b.posture='crouch';
 assert.equal(check(),true);assert.equal(rays,4,'target posture invalidation');
 a.health=0;
 assert.equal(check(),true);assert.equal(rays,5,'health invalidation');
 cache.get(a,b,1,'1:4',doors,()=>{rays++;return false;});
 assert.equal(rays,6,'cover revision invalidation');
 doors[0].open=true;doors[0].openFraction=.9;
 cache.get(a,b,1,'1:4',doors,()=>{rays++;return false;});
 assert.equal(rays,7,'door geometry invalidation');
 cache.get(a,b,2,'1:4',doors,()=>{rays++;return false;});
 assert.equal(rays,8,'tick invalidation');
 assert.ok(cache.hits>=1);
});

test('visibility caches are directional and do not share opposing sight',()=>{
 const cache=new PerceptionPairCache();
 const a=actor('rook'),b=actor('guard',40,0);
 const forward=cache.get(a,b,1,'1',[],()=>true);
 const reverse=cache.get(b,a,1,'1',[],()=>false);
 assert.equal(forward,true);assert.equal(reverse,false);
});

test('same-tick smoke, cover height, and indexed world changes invalidate independently',()=>{
 const cache=new PerceptionPairCache(),a=actor('blue'),b=actor('red',60,0);
 const smoke=[];let rays=0,visible=true,epoch=0;
 const check=()=>cache.get(a,b,1,4,[],()=>{rays++;return visible;},smoke,epoch);
 assert.equal(check(),true);assert.equal(check(),true);assert.equal(rays,1);
 smoke.push({id:1,p:{x:30,y:0},age:0});visible=false;
 assert.equal(check(),false);assert.equal(check(),false);assert.equal(rays,2);
 smoke[0].p.y=10;assert.equal(check(),false);assert.equal(rays,3);
 smoke[0].age=.75;assert.equal(check(),false);assert.equal(rays,4);
 a.coverStanceDrop=2;assert.equal(check(),false);assert.equal(rays,5);
 b.coverStanceDrop=2;assert.equal(check(),false);assert.equal(rays,6);
 epoch=1;assert.equal(check(),false);assert.equal(rays,7);
});

import {geometricallyVisible,newSession,team,enemies} from '../src/breach-game.ts';
import {exposure} from '../src/breach-combat.ts';
import {effectiveEyeHeight,effectiveAimHeight} from '../src/breach-cover-height.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {sightRangeForSite} from '../src/breach-visibility-range-policy.ts';
import {windowCoveringsBlockSight} from '../src/breach-window-covering-optics.ts';
import {smokeObscures} from '../src/breach-utility-smoke.ts';

test('indexed actor optics match exhaustive cover and wall checks on generated sites',()=>{
 let blocked=0,clear=0;
 for(const seed of [17,2345,8421]){
  const s=newSession(0,seed,'full-view','small');
  const a=team(s)[0],b=enemies(s)[0],world=sessionWorldGeometry(s);
  const bounds=s.site.bounds;
  for(let i=0;i<240;i++){
   const px=bounds.minX+((i*67)%241)/241*(bounds.maxX-bounds.minX);
   const py=bounds.minY+((i*43)%239)/239*(bounds.maxY-bounds.minY);
   const angle=i*2.39996323;
   const span=Math.min(110,sightRangeForSite(s.site)*.75);
   a.p={x:px,y:py};
   b.p={x:px+Math.cos(angle)*span,y:py+Math.sin(angle)*span};
   a.heading=Math.atan2(b.p.y-a.p.y,b.p.x-a.p.x);
   a.posture=i%3===0?'crouch':'stand';
   b.posture=i%4===0?'crouch':'stand';
   a.coverStanceDrop=i%6;
   b.coverStanceDrop=i%3;
   s.smokeRegions=i%17===0?[{p:{x:(a.p.x+b.p.x)/2,y:(a.p.y+b.p.y)/2},age:2,id:1}]:[];
   const eye=effectiveEyeHeight(a),aim=effectiveAimHeight(b);
   const expected=!smokeObscures(s.smokeRegions,a.p,b.p)&&
    !windowCoveringsBlockSight(s,a.p,b.p,eye,aim)&&
    !exposure(a.p,b.p,s.doors,false,false,true,world.walls,world.cover,eye,aim).blocked;
   if(expected)clear++;else blocked++;
   assert.equal(geometricallyVisible(a,b,s),expected,`seed ${seed} pair ${i}`);
   assert.equal(geometricallyVisible(a,b,s),expected,`seed ${seed} cached pair ${i}`);
  }
 }
 assert.ok(blocked>0&&clear>0);
});
