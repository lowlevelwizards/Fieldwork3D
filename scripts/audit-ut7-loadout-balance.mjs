/** Offline paired game-balance and timing evidence, not real-world performance.
 * Run identically on the baseline and candidate. The production session owns
 * every movement/condition result. CPU time is diagnostic, not device FPS. */
import {performance} from 'node:perf_hooks';
import {newSession,team,planMove,toggling,stepSession} from '../src/breach-game.ts';
import {initialRoster,applyRosterIdentity} from '../src/breach-roster.ts';
import {setEquipmentChoice,setShieldIssue,totalEquipmentMass} from '../src/equipment-loadouts.ts';
import {initialArmorIntegrity} from '../src/equipment-armor.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import assert from 'node:assert/strict';
const results=[];
for(const seed of [3,17,61]){
 let commonTarget;
 for(const profile of ['light','standard','loaded','shield']){
  let roster=initialRoster();
  roster={...roster,members:roster.members.map((op,i)=>{
   if(i!==0)return op;
   let kit=op.loadout;
   if(profile==='light'){kit=setEquipmentChoice(kit,'armor','armor-none');kit=setEquipmentChoice(kit,'backpack','backpack-none');}
   if(profile==='loaded'||profile==='shield')kit=setEquipmentChoice(kit,'armor','armor-carrier');
   if(profile==='shield')kit=setShieldIssue(kit,'heavy');
   return {...op,loadout:kit};
  })};
  const s=newSession(0,seed,'full-view','standard'),a=team(s)[0];
  applyRosterIdentity(s,roster);
  for(const actor of s.operators)actor.firePolicy='hold';
  const start={...a.p};
  const world=sessionWorldGeometry(s);
  if(!commonTarget){
   // Choose a short empty local movement probe. All variants get the same
   // map, endpoint, fixed clock and identical rest of squad.
   for(const angle of [Math.PI,Math.PI/2,-Math.PI/2,0]){
    const p={x:start.x+Math.cos(angle)*65,y:start.y+Math.sin(angle)*65};
    if(world.passable(p,12)&&planMove(s,a.id,p)){commonTarget={...a.plan.at(-1).p};break;}
   }
  }else assert.ok(planMove(s,a.id,commonTarget),'paired move remains authorable');
  assert.ok(commonTarget,'seed has a reachable local probe');
  const initialScale=a.loadMovementScale,integrity=initialArmorIntegrity(a.equipment);
  toggling(s);
  let elapsed=0,arrival=null,timing=[];
  for(let i=0;i<360&&s.phase==='running';i++){
   const t=performance.now();stepSession(s,1/60);timing.push(performance.now()-t);elapsed=(i+1)/60;
   assert.ok(Number.isFinite(a.p.x)&&Number.isFinite(a.p.y),'finite actor position');
   if(arrival===null&&a.plan.length===0)arrival=elapsed;
  }
  timing.sort((x,y)=>x-y);
  results.push({seed,profile,initialScale,finalScale:a.loadMovementScale,kitMass:totalEquipmentMass(a.equipment,a.weaponConfiguration),armor:integrity.torso,shield:a.shieldState?.issue.condition??0,arrival,elapsed,remaining:Math.hypot(a.p.x-commonTarget.x,a.p.y-commonTarget.y),p50Ms:timing[Math.floor(timing.length*.5)]??0,p95Ms:timing[Math.floor(timing.length*.95)]??0});
 }
}
for(const seed of [3,17,61]){
 const rows=results.filter(row=>row.seed===seed),[light,standard,loaded,shield]=rows;
 assert.ok(light.initialScale>=standard.initialScale&&standard.initialScale>=loaded.initialScale,'protection burden ordering');
 assert.ok(shield.initialScale<=loaded.initialScale,'additional issue must not increase mobility');
 assert.ok(light.armor<=standard.armor&&standard.armor<=loaded.armor,'protection capacity ordering');
}
console.log(JSON.stringify({label:'UT7 fixed-clock local movement / issue comparison',results},null,2));
