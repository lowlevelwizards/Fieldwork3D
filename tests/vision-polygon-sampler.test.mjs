import test from 'node:test';
import assert from 'node:assert/strict';
import {createVisionPolygonSampler,visionPolygon} from '../src/breach-vision-polygon.ts';
import {newSession,team} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {windowCoveringSightSegments} from '../src/breach-window-covering-optics.ts';
import {sightRangeForSite} from '../src/breach-visibility-range-policy.ts';
import {generateSite} from '../src/breach-site.ts';

test('shared standing/low optical preparation has exact generated polygon parity',()=>{
 const seed=2145437190,size='medium';
 const site=generateSite(seed,size,undefined,{mission:'intel',careerBand:2},{archetype:'house'});
 const s=newSession(0,seed,'exterior-known',size,'intel',site,{},4);
 const world=sessionWorldGeometry(s),range=sightRangeForSite(site);let builds=0;
 const query=createVisionPolygonSampler(world.walls,s.doors,world.cover,low=>{builds++;return windowCoveringSightSegments(s,low);});
 for(const a of team(s))for(const low of [false,true]){
  assert.deepEqual(query(a.p,a.heading,range,low),visionPolygon(a.p,a.heading,range,world.walls,s.doors,low,world.cover,windowCoveringSightSegments(s,low)));
 }
 assert.equal(builds,2);
 // A new synchronous paint must rebuild the actual blocker snapshot.
 const door=s.doors.find(d=>!d.open);assert.ok(door);door.open=true;door.openFraction=1;
 const next=createVisionPolygonSampler(world.walls,s.doors,world.cover,low=>windowCoveringSightSegments(s,low));
 const a=team(s)[0];assert.deepEqual(next(a.p,a.heading,range,false),visionPolygon(a.p,a.heading,range,world.walls,s.doors,false,world.cover,windowCoveringSightSegments(s,false)));
});
