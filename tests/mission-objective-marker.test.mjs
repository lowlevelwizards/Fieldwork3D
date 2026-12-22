import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreach2DActorRenderer} from '../src/breach-2d-actor-renderer.ts';
import {createBreach2DProjectedOverlays} from '../src/breach-2d-projected-overlays.ts';
const noop=()=>{};
function scene(){
  return {mission:'secure',missionType:'intel',phase:'planning',
    scenario:{objective:{x:100,y:120},extract:{x:12,y:40}},
    site:{training:true},intel:{mode:'full-view'},objectiveIntel:{level:'confirmed',discovered:true},
    primaryIntel:{id:'primary',model:'laptop',p:{x:100,y:120},surface:{p:{x:125,y:150},height:16},discovered:true,collectedBy:null},
    optionalIntel:[{id:'optional',model:'phone',p:{x:160,y:180},discovered:true,collectedBy:null}],
    operators:[],civilians:[],doors:[],seconds:0,
    passageLeases:{},holdTime:0};
}
function render(state,{projected=false,replaying=false,omniscient=false,markers=true}={}){
 const text=[],arcs=[];
 const draw=new Proxy({fillText:(label,x,y)=>text.push({label,x,y}),arc:(x,y,r)=>arcs.push({x,y,r})},{
   get:(o,key)=>o[key]??noop});
 const worldToScreen=(p,height=0)=>({x:p.x+2*height,y:p.y-height});
 const getFrame=()=>({state,replaying,replayObjectiveMarkers:markers,stage:{camera:{}},cssW:390,cssH:844,dpr:1});
 const config={draw,rect:noop,line:noop,circle:noop,worldToScreen,colorFor:()=>'',uid:()=>undefined,getFrame,
   replayKnowledge:{omniscient,disclosure:()=>({mode:omniscient?'full':'squad'})},
   replayCamera:{},route2D:{draftRouteNeighbors:noop,drawLiveWatchMarkers:noop},
   projectedRouteCache:{beginFrame:noop},replay2D:{renderReplayMovementHistory:noop,renderReplayGhosts:noop,renderReplayBallistics:noop,renderReplayFollowMarker:noop}};
 if(projected)createBreach2DProjectedOverlays(config).renderProjectedPlans();
 else createBreach2DActorRenderer(config).missionMarkers();
 return {text,arcs};
}
for(const projected of [false,true]){
 const board=projected?'projected':'plan';
 test(board+' puts one secure objective ring on the exposed primary prop, keeping optional intel separate',()=>{
  const s=scene(),{text,arcs}=render(s,{projected});
  assert.deepEqual(text.map(t=>t.label),['PHONE','SECURE LAPTOP']);
  const expected=projected?{x:171,y:127,r:17}:{x:125,y:150,r:33};
  assert.deepEqual(arcs.filter(a=>a.r>10),[expected]);
 });
 test(board+' does not reveal unknown objectives or exact undiscovered prop placement',()=>{
  const s=scene();s.objectiveIntel={level:'unknown',discovered:false};s.primaryIntel.discovered=false;
  assert.deepEqual(render(s,{projected}).text.map(t=>t.label),['PHONE']);
  s.objectiveIntel.level='confirmed';
  const marker=render(s,{projected});
  assert.deepEqual(marker.text.map(t=>t.label),['PHONE','SECURE INTEL']);
  assert.deepEqual(marker.arcs.filter(a=>a.r>10),[projected?{x:118,y:111,r:17}:{x:100,y:120,r:33}]);
 });
 test(board+' uses one known person or target marker and historical replay objective coordinates',()=>{
  const s=scene();s.optionalIntel=[];delete s.primaryIntel;
  s.missionType='rescue';s.rescue={p:{x:100,y:120}};
  assert.deepEqual(render(s,{projected}).text.map(t=>t.label),['SECURE PERSON']);
  s.missionType='capture';delete s.rescue;
  assert.deepEqual(render(s,{projected}).text.map(t=>t.label),['SECURE TARGET']);
  s.missionType='intel';s.primaryIntel=scene().primaryIntel;
  const {text,arcs}=render(s,{projected,replaying:true});
  assert.deepEqual(text.map(t=>t.label),['SECURE INTEL']);
  assert.deepEqual(arcs,[projected?{x:118,y:111,r:17}:{x:100,y:120,r:33}]);
  s.objectiveIntel={level:'unknown',discovered:false};
  assert.deepEqual(render(s,{projected,replaying:true}).text,[]);
  assert.equal(render(s,{projected,replaying:true,omniscient:true}).text[0].label,'SECURE INTEL');
  assert.deepEqual(render(s,{projected,replaying:true,omniscient:true,markers:false}).text,[]);
 });
}

test('discovered primary intel retains its unified marker before the stage changes',()=>{
 const s=scene();s.mission='clear';s.objectiveIntel={level:'unknown',discovered:false};
 for(const projected of [false,true])assert.deepEqual(render(s,{projected}).text.map(t=>t.label),['PHONE','SECURE LAPTOP']);
});
