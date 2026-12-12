import test from 'node:test';
import assert from 'node:assert/strict';
import {party} from '../src/breach-session-selectors.ts';
import {collectFriendlySafetyBodies,safetyBodyFor} from '../src/breach-friendly-safety-volume.ts';
import {resolveMovementFrame} from '../src/breach-movement-authority.ts';
import {route,setRouteGridAuditObserver} from '../src/breach-core.ts';
import * as facade from '../src/breach-game.ts';
import * as vision from '../src/breach-visual-acquisition.ts';
const p=(x,y)=>({x,y});
test('C3: constant grid neighbors retain deterministic paths and expansion counts',()=>{
 const from=p(96,96),to=p(224,192),clear=q=>q.x>=48&&q.x<=272&&q.y>=48&&q.y<=272&&
  !(q.x>=144&&q.x<=160&&q.y<176);
 const traces=[];
 try{
  setRouteGridAuditObserver(e=>traces.push({grid:e.grid,expanded:e.expanded,found:e.found}));
  const first=route(from,to,clear),second=route(from,to,clear);
  assert.ok(first.length);assert.deepEqual(second,first);assert.deepEqual(first.at(-1),to);
  assert.ok(traces.length>=2);assert.deepEqual(traces[0],traces[1]);
 }finally{setRouteGridAuditObserver(null);}
});
test('C4: duplicate-ID output ownership and original proposal order remain unchanged',()=>{
 const make=(id,side,from,to,alive=true)=>({id,side,from,to,alive});
 const input=[make('z','blue',p(0,0),p(2,0)),make('a','blue',p(50,0),p(51,0)),
  make('a','blue',p(70,0),p(72,0),false)];
 const result=resolveMovementFrame(input,()=>true);
 assert.deepEqual(result.map(x=>x.id),['z','a','a']);
 assert.equal(result[1],result[2]);assert.deepEqual(result[2].point,p(72,0));
});
test('C6: party returns first alive friendly, not dead or hostile duplicate',()=>{
 const red={id:'x',side:'red',health:2},dead={id:'x',side:'blue',health:0};
 const first={id:'x',side:'blue',health:1},last={id:'x',side:'blue',health:2};
 assert.equal(party({operators:[red,dead,first,last]},'x'),first);
 assert.equal(party({operators:[red,dead]},'x'),undefined);
});
test('C7: ordered safety snapshots preserve posture and cover height, exclude exact owners',()=>{
 const actor={id:'a',health:2,p:p(0,0),posture:'stand'};
 const peer={id:'b',health:2,p:p(20,0),posture:'crouch',coverStanceDrop:3};
 const other={id:'a',health:2,p:p(40,0),posture:'stand'};
 const dead={id:'d',health:0,p:p(50,0)};
 const bodies=collectFriendlySafetyBodies([dead,actor,peer,other],actor);
 assert.deepEqual(bodies,[safetyBodyFor(peer),safetyBodyFor(other)]);
 assert.deepEqual(collectFriendlySafetyBodies([actor,peer,other],actor,peer),[safetyBodyFor(other)]);
 peer.p.x=25;assert.equal(bodies[0].x,20);
});
test('C8: public visibility names resolve to one implementation, not wrapper copies',()=>{
 for(const name of ['geometricallyVisible','inSight','personDetected','isDetected','isSeen',
  'observerPointVisible','observerBodyVisible','liveBodyVisible','liveVisibility','CASUALTY_CLOSE_AWARENESS_RADIUS'])
  assert.equal(facade[name],vision[name],name);
});
