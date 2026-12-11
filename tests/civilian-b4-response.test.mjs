import test from 'node:test';
import assert from 'node:assert/strict';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {stepCivilianResponse}
 from '../src/breach-civilian-response.ts';
const make=()=>createCivilian({
 id:'civ:7:0',role:'employee',persona:'cautious',activity:'working',
 position:{x:70,y:70},heading:0,roomId:'store',
 routine:[{x:70,y:70},{x:30,y:70}],appearanceSeed:8
});
const env={
 noise:[],people:[],doors:[],walls:[],windows:[],
 canSee:()=>true,canReach:()=>true
};
test('E5-B4: faint out-of-range sounds never cause global panic',()=>{
 const c=make();
 stepCivilianResponse(c,.2,.2,{...env,noise:[{
 id:1,p:{x:950,y:950},radius:30,time:.01,kind:'gunshot'}]});
 assert.equal(c.state,'routine');assert.equal(c.fear,0);
});
test('E5-B4: physically heard gunshot startles only observer, dedupes id',()=>{
 const c=make(),sound={id:2,p:{x:95,y:70},radius:250,
 time:.1,kind:'gunshot'};
 stepCivilianResponse(c,.2,.2,{...env,noise:[sound]});
 assert.equal(c.state,'startled');
 const fear=c.fear,known=c.threatEstimate;
 stepCivilianResponse(c,.4,.2,{...env,noise:[sound]});
 assert.equal(c.fear,fear);
 assert.deepEqual(c.threatEstimate,known);
 stepCivilianResponse(c,1,.6,{...env,noise:[sound]});
 assert.equal(c.state,'fleeing');
 assert.ok(c.goal.x<70);
});
test('E5-B4: blocked escape freezes without teleporting',()=>{
 const c=make(),world={...env,canReach:()=>false,
 noise:[{id:3,p:{x:90,y:70},radius:300,time:.1,kind:'kick'}]};
 stepCivilianResponse(c,.2,.2,world);
 stepCivilianResponse(c,1, .8,world);
 assert.equal(c.state,'frozen');
 assert.deepEqual(c.p,{x:70,y:70});
});
test('E5-B4: visual alarm requires line-of-sight and angular acquisition',()=>{
 const actor={id:'rook',p:{x:100,y:70},heading:0,
 health:4,velocity:0,posture:'stand',side:'blue'};
 const hidden=make();
 stepCivilianResponse(hidden,.25,.25,{...env,people:[actor],canSee:()=>false});
 assert.equal(hidden.fear,0);
 const seen=make();
 stepCivilianResponse(seen,.25,.25,{...env,people:[actor]});
 assert.ok(seen.fear>.70);
 assert.equal(seen.state,'startled');
 const behind=make();
 const rear={...actor,p:{x:35,y:70}};
 stepCivilianResponse(behind,.25,.25,{...env,people:[rear]});
 assert.equal(behind.fear,0);
});

test('Step 4: wounded civilian observes danger but does not start an unauthored escape',()=>{
 const c=make();c.health=1;c.injuryStage=1;c.state='wounded';
 const sound={id:42,p:{x:95,y:70},radius:250,time:.1,kind:'gunshot'};
 const before={...c.p};let routeRequests=0;
 stepCivilianResponse(c,.2,.2,{...env,noise:[sound],routeTo:()=>{routeRequests++;return [];}});
 assert.ok(c.fear>.7);assert.equal(c.state,'wounded');assert.equal(c.goal,null);
 assert.deepEqual(c.p,before);assert.equal(routeRequests,0);
 c.state='escorted';c.following='rook';c.restrained=true;
 stepCivilianResponse(c,.4,.2,{...env,noise:[{...sound,id:43,time:.3}]});
 assert.equal(c.state,'escorted');assert.equal(c.following,'rook');assert.equal(c.restrained,true);
});

test('OCI passive reassurance requires perceived safe presence and preserves hold without custody',()=>{
 const person={id:'rook',p:{x:100,y:70},heading:0,health:4,velocity:0,posture:'stand',side:'blue',aim:0,secondarySwitch:{active:'holstered',desired:'holstered',fraction:0}};
 const ready=make(),hidden=make();
 for(const c of [ready,hidden]){c.state='hiding';c.orderedDown=true;c.fear=.65;}
 for(let i=1;i<=35;i++){
  stepCivilianResponse(ready,i*.2,.2,{...env,people:[person]});
  stepCivilianResponse(hidden,i*.2,.2,{...env,people:[person],canSee:()=>false});
 }
 assert.equal(ready.state,'compliant');assert.equal(ready.orderedDown,true);
 assert.equal(ready.restrained,false);assert.equal(ready.following,null);
 assert.equal(hidden.state,'hiding');assert.equal(hidden.fear,.65);
 stepCivilianResponse(ready,7.3,.3,{...env,people:[{...person,lastShotAt:7.2}]});
 assert.ok(ready.fear>=.72);
});
