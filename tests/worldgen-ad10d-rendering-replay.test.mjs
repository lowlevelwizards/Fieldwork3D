import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {newSession,team,observerPointVisible} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {visionPolygon} from '../src/breach-vision-polygon.ts';
import {sightRangeForSite} from '../src/breach-visibility-range-policy.ts';
import {effectiveEyeHeight} from '../src/breach-cover-height.ts';
import {windowCoveringSightSegments} from '../src/breach-window-covering-optics.ts';
import {roomContainsPoint,roomFloorArea,roomBoundarySegments} from '../src/worldgen/room-footprint.ts';
import {insideSiteFootprint,exteriorBriefedAt,accessibleExteriorWall} from '../src/breach-site-footprint.ts';
import {polygonRoomGeometry} from '../src/rendering/polygon-room-geometry.ts';
import {captureMissionStart,siteForMissionRestart} from '../src/breach-mission-restart.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {activateSite} from '../src/breach-core.ts';
import {describeProperty} from '../src/worldgen/property-topology.ts';
function inPoly(p,points){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[i],b=points[j];
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
}
const witnesses=[
 ['house',11,{detachedStructures:true,connectedAnnexes:false}],
 ['office',12,{connectedAnnexes:true,detachedStructures:false}],
 ...['house','office','warehouse'].flatMap(k=>[
  [k,11,{vehiclePlacement:false,detachedStructures:true,connectedAnnexes:false}],
  [k,12,{vehiclePlacement:false,connectedAnnexes:true,detachedStructures:false}]]),
 ['retail',24,{detachedStructures:false,connectedAnnexes:false}],
 ...['house','office','retail'].flatMap(k=>[6,13,24].map(seed=>[k,seed,{chamferPilot:true,vehiclePlacement:false}]))
];
test('AD10d generated geometry survives rendering, exterior briefing, restart and replay',()=>{
 let polygons=0,properties=0,detached=0,connected=0,checked=0,leaks=0;
 const examples=[];
 for(const [archetype,seed,opts] of witnesses){
  const site=generateSite(seed,'medium',undefined,{mission:'clear',premise:'routine'},{archetype,...opts});
  const property=describeProperty(site);
  if(property.structures.length>1){properties++;property.connected?connected++:detached++;}
  for(const r of site.rooms){
   const center={x:r.x+r.w/2,y:r.y+r.h/2};
   if(roomContainsPoint(r,center)){
    assert.ok(insideSiteFootprint(site,center));
    assert.equal(exteriorBriefedAt(site,center),false,'all structure interiors start unknown');
   }
   if(!r.polygon)continue;
   polygons++;
   for(const thickness of [0,1.6,2]){
    const g=polygonRoomGeometry(r,thickness);
    try{
     const pos=g.getAttribute('position'),normal=g.getAttribute('normal');
     let area=0;
     for(let i=0;i<pos.count;i+=3){
      if(normal.getY(i)<.99)continue;
      const a=[0,1,2].map(j=>({x:pos.getX(i+j),y:pos.getZ(i+j)}));
      area+=Math.abs((a[1].x-a[0].x)*(a[2].y-a[0].y)-(a[1].y-a[0].y)*(a[2].x-a[0].x))/2;
     }
     assert.ok(Math.abs(area-roomFloorArea(r))<.02,'mesh floor area equals authoritative polygon area');
    }finally{g.dispose();}
   }
   for(const edge of roomBoundarySegments(r).filter(e=>e.a.x!==e.b.x&&e.a.y!==e.b.y)){
    assert.ok(accessibleExteriorWall(site,edge),'chamfer is public facade');
   }
  }
  const s=newSession(0,seed,'exterior-known','medium','clear',structuredClone(site),{enableCivilians:true});
  try{
   const start=captureMissionStart(s,'medium');
   assert.deepEqual(siteForMissionRestart(start),s.site);
   const initial=snapshot(s);
   s.seconds+=1;
   const later=snapshot(s);
   for(const frame of [later,initial,later]){
    applyReplayFrame(s,frame);
    assert.equal(s.seconds,frame.t);
    assert.deepEqual(s.coverState,frame.coverState);
    assert.deepEqual(s.site.rooms,start.site.rooms);
    assert.deepEqual(s.site.walls,start.site.walls);
    assert.deepEqual(describeProperty(s.site),describeProperty(start.site));
   }
   const world=sessionWorldGeometry(s);
   for(const a of team(s).slice(0,2)){
    const crouch=a.posture==='crouch'||effectiveEyeHeight(a)<25;
    const visible=visionPolygon(a.p,a.heading,sightRangeForSite(s.site),world.walls,s.doors,crouch,world.cover,windowCoveringSightSegments(s,crouch));
    const visited=new Set();
    for(const room of s.site.rooms){
     for(let y=Math.ceil(room.y/20)*20+10;y<room.y+room.h-5;y+=20)
      for(let x=Math.ceil(room.x/20)*20+10;x<room.x+room.w-5;x+=20){
       const p={x,y},key=x+','+y;
       if(visited.has(key)||!roomContainsPoint(room,p))continue;
       visited.add(key);checked++;
       if(inPoly(p,visible)&&!observerPointVisible(s,a,p)){
        leaks++;if(examples.length<12)examples.push({seed,archetype,room:room.id,p,origin:a.p});
       }
      }
    }
   }
  }finally{activateSite(null);}
 }
 console.log('AD10d rendering/replay coverage',JSON.stringify({polygons,properties,detached,connected,checked,leaks,examples}));
 assert.deepEqual({missingDetached:detached===0,missingConnected:connected===0,missingPolygon:polygons===0,leaks},{missingDetached:false,missingConnected:false,missingPolygon:false,leaks:0},'integrated geometry/visibility failures: '+JSON.stringify(examples));
});
