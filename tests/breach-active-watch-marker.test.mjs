import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newSession,team,planWatch,stepSession,
  retargetActiveWatch,removeActiveWatch} from '../src/breach-game.ts';
import {watchPresentation,toggleWatchExpansion,collapseWatchExpansion} from '../src/ui/watch-presentation.ts';
import {activeWatchTarget} from '../src/ui/active-watch-marker.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

const target=(p)=>({x:p.x+65,y:p.y-45});
function executedWatch(){
  const s=newSession();
  const rook=team(s).find(a=>a.id==='rook');
  const point=target(rook.p);
  assert.ok(planWatch(s,'rook',point,undefined,'here'));
  s.phase='running';
  for(let i=0;i<25;i++)stepSession(s,1/60);
  assert.equal(rook.plan.some(n=>n.aimMode==='track'),false,
    'the authored WATCH waypoint should be consumed during execution');
  assert.deepEqual(activeWatchTarget(rook),point,
    'its persistent tracking point must survive without a queued node');
  s.phase='planning';
  return {s,rook,point};
}

test('active WATCH stays visible after its original waypoint executes',()=>{
  const {rook,point}=executedWatch();
  assert.deepEqual(activeWatchTarget(rook),point);
});

test('dragging an executed WATCH retargets only that operator, not the route',()=>{
  const {s,rook}=executedWatch();
  const queuedBefore=structuredClone(rook.plan);
  const updated=target({x:rook.p.x+9,y:rook.p.y+18});
  assert.equal(retargetActiveWatch(s,'rook',updated),true);
  assert.deepEqual(activeWatchTarget(rook),updated);
  assert.deepEqual(rook.plan,queuedBefore);
  const before=activeWatchTarget(rook);
  assert.equal(retargetActiveWatch(s,'rook',{...rook.p}),false);
  assert.deepEqual(activeWatchTarget(rook),before);
  s.phase='running';
  assert.equal(retargetActiveWatch(s,'rook',{x:200,y:200}),false);
});

test('DELETE WATCH releases tracking without deleting future movement orders',()=>{
  const {s,rook}=executedWatch();
  const before=structuredClone(rook.plan);
  assert.equal(removeActiveWatch(s,'rook'),true);
  assert.equal(activeWatchTarget(rook),null);
  assert.equal(rook.aimInstruction,null);
  assert.deepEqual(rook.plan,before);
  assert.equal(removeActiveWatch(s,'rook'),false);
});

test('WATCH marker hides after releasing, running or incapacitation',()=>{
  const {rook,point}=executedWatch();
  assert.deepEqual(activeWatchTarget(rook),point);
  rook.pace='run';assert.equal(activeWatchTarget(rook),null);
  rook.pace='walk';rook.health=0;
  assert.equal(activeWatchTarget(rook),null);
  rook.health=4;rook.aimInstruction={mode:'fixed',angle:0};
  assert.equal(activeWatchTarget(rook),null);
});

test('rewinding and scrubbing replay restores the actual active target',()=>{
  const {s,rook,point}=executedWatch();
  const frame=snapshot(s);
  rook.aimInstruction=null;
  applyReplayFrame(s,frame);
  assert.deepEqual(activeWatchTarget(rook),point);
  const saved=frame.actors.find(a=>a.id==='rook').aimInstruction.point;
  assert.notEqual(saved,rook.aimInstruction.point,
    'replay must not alias mutable target points');
});

test('2D and projected 3D use persistent WATCH marker; pointer retargets and context deletes',()=>{
  const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
  const routes=read('breach-2d-route-overlays.ts');
  const projected=read('breach-2d-projected-overlays.ts');
  const picking=read('breach-tactical-picking.ts');
  const pointer=read('breach-pointer-command-controller.ts');
  const commands=read('breach-tactical-context-command.ts');
  const palette=read('ui/tactical-palette-controller.ts');
  assert.match(routes,/function drawActiveWatchMarker\(/);
  assert.match(routes,/paintWatchPresentation\(draw,/);
  assert.match(projected,/route2D\.drawLiveWatchMarkers\(worldToScreen\)/);
  assert.match(projected,/drawActiveWatchMarker\(worldToScreen/);
  assert.match(picking,/watchPresentation\(\{state,selected,selectedNode/);
  assert.match(pointer,/p.mode==='activeWatch'/);
  assert.match(pointer,/retargetActiveWatch\(port.state,port.selected,target\)/);
  assert.match(commands,/const accepted=input.selectedActiveWatch\?\s*removeActiveWatch\(state,selected\)/);
  assert.match(commands,/return finish\(accepted,'SELECTED ORDER NO LONGER AVAILABLE'/);
  assert.match(palette,/label:'DELETE WATCH'/);

});

test('HVR cluster preserves exact independent Watch points and cycles owners without editing',()=>{
 const {s,rook,point}=executedWatch();
 const peer=team(s).find(a=>a.id!==rook.id);
 assert.ok(peer);
 s.doors=[];
 peer.aimInstruction={mode:'track',point:{x:point.x+4,y:point.y+2}};
 peer.pace='walk';
 const before=structuredClone(team(s).map(a=>({aim:a.aimInstruction,plan:a.plan})));
 const input={state:s,selected:rook.id,selectedNode:null,selectedActiveWatch:false,project:p=>({...p})};
 const compact=watchPresentation(input);
 const group=compact.find(g=>g.members.some(m=>m.owner===rook.id));
 assert.equal(group.members.length,2);
 assert.equal(group.expanded,false);
 assert.equal(group.handles.length,0);
 assert.equal(group.next.owner,rook.id);
 assert.equal(watchPresentation({...input,selectedActiveWatch:true}).find(g=>g.key===group.key).expanded,false);
 toggleWatchExpansion(s,group.key);
 const expanded=watchPresentation({...input,selectedActiveWatch:true}).find(g=>g.members.some(m=>m.owner===rook.id));
 assert.equal(expanded.expanded,true);
 assert.equal(expanded.handles.length,2);
 assert.equal(expanded.next.owner,peer.id);
 assert.notDeepEqual(expanded.handles[0].screen,expanded.handles[1].screen);
 assert.equal(expanded.handles[0].screen.y,expanded.handles[1].screen.y);
 assert.equal(Math.abs(expanded.handles[0].screen.x-expanded.handles[1].screen.x),28);
 collapseWatchExpansion(s);
 assert.equal(watchPresentation(input).find(g=>g.key===group.key).expanded,false);
 assert.deepEqual(team(s).map(a=>({aim:a.aimInstruction,plan:a.plan})),before);
 const zoomed=watchPresentation({...input,project:p=>({x:p.x*10,y:p.y*10})});
 assert.equal(zoomed.find(g=>g.members.some(m=>m.owner===rook.id)).members.length,1);
});

test('a lone WATCH is a direct handle, not a shared tab, even when unselected',()=>{
 const {s,rook,point}=executedWatch();
 s.doors=[];
 const input={state:s,selected:rook.id,selectedNode:null,selectedActiveWatch:false,project:p=>({...p})};
 const g=watchPresentation(input).find(g=>g.members.some(m=>m.owner===rook.id));
 assert.equal(g.members.length,1);
 assert.equal(g.expanded,false);
 assert.deepEqual(g.owners,[rook.id]);
 assert.equal(g.handles.length,1);
 assert.deepEqual(g.handles[0].screen,point);
 assert.equal(g.handles[0].member.owner,rook.id);
 const selected=watchPresentation({...input,selectedActiveWatch:true}).find(g=>g.members.some(m=>m.owner===rook.id));
 assert.equal(selected.expanded,false);
 assert.deepEqual(selected.handles[0].screen,point);
 const picking=readFileSync(new URL('../src/breach-tactical-picking.ts',import.meta.url),'utf8');
 assert.match(picking,/if\(group.members.length>1&&!group.expanded\)push\(group.next,group.tab,true\)/);
 assert.match(picking,/push\(handle.member,handle.screen,false\)/);
});

test('WATCH groups anywhere in projected overlap, has a zoom deadband and excludes drag previews',()=>{
 const {s,rook,point}=executedWatch();
 s.doors=[];
 const peer=team(s).find(a=>a.id!==rook.id);
 peer.pace='walk';
 peer.aimInstruction={mode:'track',point:{x:point.x+100,y:point.y}};
 const before=structuredClone(team(s).map(a=>({aim:a.aimInstruction,plan:a.plan})));
 const input={state:s,selected:rook.id,selectedNode:null,selectedActiveWatch:false,project:p=>({x:p.x*.29,y:p.y*.29})};
 const find=(overrides={})=>watchPresentation({...input,...overrides}).find(g=>g.members.some(m=>m.owner===rook.id));
 const scale=n=>p=>({x:p.x*n,y:p.y*n});
 const g=find();
 assert.equal(g.members.length,2);
 assert.deepEqual(new Set(g.owners),new Set([rook.id,peer.id]));
 assert.equal(find({project:scale(.33)}).members.length,2);
 assert.equal(find({project:scale(.37)}).members.length,1);
 assert.equal(find({project:scale(.33)}).members.length,1);
 assert.equal(find().members.length,2);
 const dragged=find({selectedActiveWatch:true,draggingNode:point,draggingWatchTarget:true});
 assert.equal(dragged.members.length,1);
 assert.equal(dragged.handles.length,1);
 assert.deepEqual(dragged.handles[0].screen,input.project(point));
 assert.equal(find().members.length,2);
 peer.aimInstruction=null;
 const single=find();
 assert.equal(single.members.length,1);
 assert.equal(single.handles.length,1);
 assert.deepEqual(rook.aimInstruction,before.find(a=>a.aim?.point?.x===point.x).aim);
});
