import test from 'node:test';
import assert from 'node:assert/strict';
import {BreachMissionController} from '../src/breach-mission-controller.ts';
import {deploymentPlacements,newSession,selectDeployment,team,validDeploymentPlacements} from '../src/breach-game.ts';
import {enableSmartDeployment,smartDeploymentPlan} from '../src/breach-smart-deployment.ts';
import {doorWouldStrikeActors,PUSHED_OPEN_LIMIT} from '../src/breach-door.ts';
import {EXTRACTION_HALF_EXTENT,pointInExtraction} from '../src/breach-extraction-zone.ts';
import {bodyClear} from '../src/breach-navigation.ts';
import {exteriorBriefedAt} from '../src/breach-site-footprint.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {unobstructed} from '../src/breach-visual-acquisition.ts';
import {segmentsCross} from '../src/breach-core.ts';

const coords=s=>team(s).map(a=>({id:a.id,p:a.p,heading:a.heading,posture:a.posture}));
const controller=(n,mode='mission')=>new BreachMissionController({
 preferences:()=>({mode,deploymentSize:n,legacyStudy:false,civilianPreview:false,
  requestedCondition:null,selectedIntelMode:'floor-plan',requestedSiteScale:'standard',selectedLightingMode:'day'}),
 randomSeed:()=>8,refreshQuickRoster:()=>{},applyRoster:()=>{},applyCampaign:()=>{},buildDossier:()=>undefined
});
function assertClear(s,points){
 const world=sessionWorldGeometry(s);
 assert.ok(points.every(p=>exteriorBriefedAt(s.site,p)&&bodyClear(p,s.doors,8,world)&&
   !pointInExtraction(p,s.site.extract,EXTRACTION_HALF_EXTENT+8)));
 points.forEach((p,i)=>assert.ok(points.slice(0,i).every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=23)));
}
test('motel mission starts fit 5 and 8 operators; preview, restart and route locks agree',()=>{
 for(const n of [5,8]){
  const c=controller(n),s=c.create({variant:0,seed:8,archetype:'motel',missionOverride:'clear'});
  const positions=coords(s);
  assert.equal(s.site.archetype,'motel');
  assert.equal(positions.length,n);
  assertClear(s,positions.map(a=>a.p));
  const preview=deploymentPlacements(s,'FRONT');
  assert.deepEqual(preview.map(({staging,...p})=>p),positions);
  assert.ok(preview.some(a=>a.staging==='near')&&preview.some(a=>a.staging==='back'));
  const manual=preview.map((p,i)=>i===0?{...p,heading:p.heading+.4,posture:'crouch'}:p);
  assert.ok(c.selectDeploymentById(s,false,'FRONT',manual));
  const snapshot=c.start;
  const request=c.restartRequest(snapshot),restart=c.create(request);
  c.restoreStartingSetup(restart,snapshot);
  assert.deepEqual(coords(restart),coords(s));
  team(restart)[0].plan=[{kind:'move'}];
  assert.equal(selectDeployment(restart,'FRONT',manual),false);
  assert.equal(validDeploymentPlacements(restart,'FRONT',manual),false);
 }
});

function frontage(tilt=0,window=false){
 const origin={x:300,y:310};
 const p=(x,y)=>({x:origin.x+x*Math.cos(tilt)-y*Math.sin(tilt),
  y:origin.y+x*Math.sin(tilt)+y*Math.cos(tilt)});
 const wall=(a,b)=>({a:p(...a),b:p(...b)});
 const polygon=[p(-155,-110),p(155,-110),p(155,0),p(-155,0)];
 const xs=polygon.map(q=>q.x),ys=polygon.map(q=>q.y);
 const site={seed:901,name:'Smart Stack fixture',scale:'standard',rooms:[{id:'r',polygon,
  x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}],
  walls:[wall([-155,0],[-26,0]),wall([26,0],window?[49,0]:[155,0]),
   ...(window?[wall([105,0],[155,0])]:[]),wall([155,0],[155,-110]),
   wall([155,-110],[-155,-110]),wall([-155,-110],[-155,0])],
  doors:[{...wall([-26,0],[26,0]),id:'FRONT',open:false,openedAt:0,kind:'hinged',hinge:'a',swing:-1}],
  windows:window?[{...p(77,0),id:'bay',vertical:false,width:56,sillHeight:10,headHeight:50}]:[],
  entrance:p(0,0),extract:p(0,112),spawn:[p(-22,58),p(22,58),p(-44,81),p(44,81)],
  enemies:[],cover:[],objective:p(0,-50),roomCount:1};
 const s=newSession(0,901,'floor-plan','standard','clear',site,{},8);
 enableSmartDeployment(s);
 return {s,p};
}
test('angled, partly-open outward hinge uses the remaining real swing and keeps all eight clear',()=>{
 const {s,p}=frontage(Math.PI/5);
 const door=s.doors[0];door.open=true;door.openFraction=.24;
 assert.equal(doorWouldStrikeActors(door,PUSHED_OPEN_LIMIT,[p(8,30)],8),true);
 const layout=smartDeploymentPlan(s,'FRONT',s.site.spawn,8);
 assert.equal(layout.length,8);
 assertClear(s,layout);
 assert.equal(doorWouldStrikeActors(door,PUSHED_OPEN_LIMIT,layout,9),false);
 assert.deepEqual(smartDeploymentPlan(s,'FRONT',s.site.spawn,8),layout);
});

test('nearby open window is scored using the map optics, not the actor roster',()=>{
 const {s,p}=frontage(0,true);
 const w=s.windows[0];w.open=true;
 const edge={a:p(49,0),b:p(105,0)};
 const samples=[.22,.5,.78].map(t=>p(49+56*t,-20));
 const exposed=points=>points.filter(q=>samples.some(a=>
  segmentsCross({a,b:q},edge)&&unobstructed(a,q,s,false))).length;
 assert.ok(exposed([p(77,34)])>0,'fixture has an actual optical opening');
 const result=smartDeploymentPlan(s,'FRONT',s.site.spawn,8);
 assert.equal(result.length,8);
 assert.equal(exposed(result),0);
 assertClear(s,result);
 assert.equal(selectDeployment(s,'FRONT'),true);
 assert.equal(exposed(team(s).map(a=>a.p)),0);
});

test('Quick Play uses the same start layout; authored training is untouched',()=>{
 const c=controller(4,'quick');
 const s=c.create({variant:0,seed:8,archetype:'motel',missionOverride:'clear'});
 assert.ok(deploymentPlacements(s,'FRONT').every(p=>p.staging));
 assertClear(s,team(s).map(a=>a.p));
 const site={...structuredClone(s.site),training:true};
 const training=c.create({variant:0,prebuiltSite:site});
 assert.deepEqual(team(training).map(a=>a.p),site.spawn);
});

test('unsolved Smart Stack keeps the whole authored layout, labeled as standard',()=>{
 const {s}=frontage();
 // No portal geometry on this saved/custom scenario. Never return a
 // partial preview or silently remove a member from the roster.
 s.doors.splice(0);
 s.site.doors.splice(0);
 const preview=deploymentPlacements(s,'FRONT');
 assert.equal(preview.length,8);
 assert.ok(preview.every(p=>p.staging==='fallback'));
 assert.equal(selectDeployment(s,'FRONT'),true);
 assert.equal(team(s).length,8);
});
