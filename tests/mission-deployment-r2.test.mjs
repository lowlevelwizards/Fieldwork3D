import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {activateSite,passable,route} from '../src/breach-core.ts';
import {exteriorBriefedAt} from '../src/breach-site-footprint.ts';
import {verifiedDeploymentChoices} from '../src/breach-deployment.ts';
import {newSession,team,selectDeployment,deploymentPlacements,validDeploymentPlacements} from '../src/breach-game.ts';
import {initializeWindows} from '../src/breach-windows.ts';
import {probeWindowCrossing} from '../src/breach-mantle.ts';

test('R2: every offered staging option is exterior-connected and body-clear',()=>{
 try{
  for(const seed of [12,13,14]){
   const site=generateSite(seed,'small');activateSite(site);
   const opts=verifiedDeploymentChoices(site);
   assert.deepEqual(opts,verifiedDeploymentChoices(site));
   for(const o of opts){
    assert.ok(site.doors.some(d=>d.id===o.id)||
      site.windows?.some(w=>w.id===o.id));
    assert.equal(o.spots.length,4);
    assert.ok(o.spots.every(p=>passable(p,8)&&exteriorBriefedAt(site,p)));
    if(o.kind==='window'){
     const w=initializeWindows(site.windows).find(w=>w.id===o.id);
     assert.ok(w);
     const inside={x:w.x+(w.x-o.approach.x)*27/37,
       y:w.y+(w.y-o.approach.y)*27/37};
     assert.ok(probeWindowCrossing(o.approach,inside,{
       cover:site.cover,walls:site.walls,doors:site.doors,
       windows:[{...w,open:true}],canStand:p=>passable(p,8)}));
    }
    assert.ok(route(site.spawn[0],o.approach,
      p=>passable(p,8)&&exteriorBriefedAt(site,p)).length>0);
   }
  }
 }finally{activateSite(null);}
});
test('R2: insertion is optional, pre-plan only and resets to actual front',()=>{
 try{
  const site=generateSite(12,'small');
  const session=newSession(0,12,'floor-plan','small',undefined,site);
  const alternative=verifiedDeploymentChoices(site).find(o=>o.id!=='FRONT');
  if(alternative){
   assert.equal(selectDeployment(session,alternative.id),true);
   assert.deepEqual(team(session).map(a=>a.p),alternative.spots);
  }
  assert.equal(selectDeployment(session,'FRONT'),true);
  assert.deepEqual(team(session).map(a=>a.p),site.spawn);
  team(session)[0].plan=[{id:1,kind:'move',p:{x:0,y:0}}];
  assert.equal(selectDeployment(session,'FRONT'),false);
  session.started=true;
  assert.equal(selectDeployment(session,'FRONT'),false);
 }finally{activateSite(null);}
});

test('Step 3: alternative insertion faces actual portal; formation edits are atomic',()=>{
 try{
  const site=generateSite(12,'small'),s=newSession(0,12,'floor-plan','small',undefined,site);
  const choice=verifiedDeploymentChoices(site).find(o=>o.id!=='FRONT');
  const id=choice?.id??'FRONT',portal=choice?.portal??site.entrance;
  const placement=deploymentPlacements(s,id);
  assert.equal(placement.length,team(s).length);
  for(const p of placement)assert.ok(Math.cos(p.heading-Math.atan2(portal.y-p.p.y,portal.x-p.p.x))>.999);
  const overlapping=placement.map((p,i)=>i===1?{...p,p:{...placement[0].p}}:p);
  assert.equal(validDeploymentPlacements(s,id,overlapping),false);
  const before=team(s).map(a=>({...a.p}));
  assert.equal(selectDeployment(s,id,overlapping),false);
  assert.deepEqual(team(s).map(a=>a.p),before);
  assert.equal(validDeploymentPlacements(s,id,placement),true);
  {
   placement[0].heading+=Math.PI/4;placement[0].posture='crouch';
   assert.equal(selectDeployment(s,id,placement),true);
   assert.equal(team(s)[0].heading,placement[0].heading);
   assert.equal(team(s)[0].posture,'crouch');
  }
  s.started=true;assert.equal(selectDeployment(s,id,placement),false);
 }finally{activateSite(null);}
});
