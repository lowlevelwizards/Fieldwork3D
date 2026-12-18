import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,inSight,stepSession,planWatch,planLook,planMove} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {MissionRecorder,applyReplayFrame} from '../src/breach-replay.ts';
import {heldShotPose} from '../src/breach-shot-pose.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';

const dt=1/60;
const p=(x,y)=>({x,y});
function scene({range=48,confidence=1,watch=false,ally=false,wall=false}={}){
 const spawn=p(150,110),contact=p(spawn.x+range,spawn.y);
 const site={seed:31061,name:'Engage cadence fixture',layout:'open',training:false,
  rooms:[],roomCount:0,walls:wall?[{a:p(175,80),b:p(175,145)}]:[],doors:[],cover:[],windows:[],entrance:p(140,110),
  spawn:[spawn,p(90,160),p(90,200),p(90,240)],enemies:[contact],enemyHeadings:[0],
  objective:p(300,300),extract:p(100,300),
  bounds:{minX:0,minY:0,maxX:520,maxY:380}};
 const s=newSession(0,undefined,'true-blind','standard','hold',site,
  {forceContext:'military',operationsOpposition:'eastern'});
 const lead=team(s)[0],guard=enemies(s)[0];
 s.phase='running';s.started=true;s.seconds=2;
 for(const actor of team(s).slice(1))actor.firePolicy='hold';
 Object.assign(lead,{p:spawn,priorP:spawn,heading:0,weaponYaw:0,aim:.65,
  fireCd:0,firePolicy:'engage',lastHitAt:-100});
 Object.assign(guard,{p:contact,priorP:contact,heading:0,weaponYaw:0,
  health:100,maxHealth:100,encounterReactionUntil:0});
 lead.awareness.visualProgress[guard.id]=confidence;
 if(watch)lead.aimInstruction={mode:'track',point:p(spawn.x+110,spawn.y+110)};
 if(ally){
  const blocker=team(s)[1];
  blocker.p=p(spawn.x+33,spawn.y);blocker.priorP={...blocker.p};
 }
 return {s,lead,guard};
}
function advance(s,ticks){
 const events=new Map();
 for(let i=0;i<ticks&&s.phase==='running';i++){
  stepSession(s,dt);
  for(const shot of s.shots)events.set(shot.id,{...shot});
 }
 return [...events.values()];
}
test('a confirmed, pre-aimed Engage contact gets the first shot on a clear lane',()=>{
 const {s,lead,guard}=scene();
 try{
  assert.ok(inSight(lead,guard,s));
  assert.ok(!inSight(guard,lead,s));
  const shots=advance(s,8);
  assert.equal(shots[0]?.shooterId,lead.id);
  assert.ok(shots[0].firedAt-2<=dt*2);
 }finally{activateSite(null);}
});
test('a close confirmed contact already at the muzzle can be engaged while retaining WATCH',()=>{
 const {s,lead,guard}=scene({watch:true});
 try{
  assert.ok(inSight(lead,guard,s));
  const watch=structuredClone(lead.aimInstruction);
  const shots=advance(s,8);
  assert.equal(shots[0]?.shooterId,lead.id,
    'a confirmed close threat directly in front should not wait on an off-axis WATCH');
  assert.deepEqual(lead.aimInstruction,watch);
 }finally{activateSite(null);}
});

test('close alignment never grants identification or suppresses ally protection',()=>{
 for(const options of [{confidence:0},{ally:true}]){
  const {s,lead,guard}=scene({watch:true,...options});
  try{
   if(options.confidence===0)assert.equal(inSight(lead,guard,s),false);
   const shots=advance(s,2);
   assert.ok(!shots.some(shot=>shot.shooterId===lead.id));
   if(options.ally)assert.equal(team(s)[1].health,4);
  }finally{activateSite(null);}
 }
});
test('WATCH still owns the wider sector instead of granting longer-range off-axis fire',()=>{
 const {s,lead}=scene({watch:true,range:110});
 try{
  const shots=advance(s,6);
  assert.ok(!shots.some(shot=>shot.shooterId===lead.id));
 }finally{activateSite(null);}
});

test('committed near carbine fire has a quick follow-up and keeps identical replay evidence',t=>{
 const {s,lead}=scene({range:35});
 try{
  lead.skills={...lead.skills,recoilControl:.90,handling:.90};
  const first=advance(s,1).find(shot=>shot.shooterId===lead.id);
  assert.equal(first?.mode,'point');
  assert.ok(lead.fireCd<.24,'close follow-up starts sooner: '+lead.fireCd);
  const recorder=new MissionRecorder();
  recorder.capture(s,true);
  const frame=recorder.at(s.seconds);
  const replay=scene().s;
  applyReplayFrame(replay,frame);
  const replayShot=replay.shots.find(shot=>shot.id===first.id);
  assert.ok(replayShot);
  assert.deepEqual(replayShot.traceEnd,first.traceEnd);
  assert.deepEqual(replayShot.end,first.end);
  const livePose=heldShotPose(first,.095);
  assert.ok(livePose);
  assert.deepEqual(heldShotPose(replayShot,.095),livePose);
  const following=advance(s,18).filter(shot=>shot.shooterId===lead.id&&shot.id!==first.id);
  assert.ok(following.some(shot=>shot.firedAt-first.firedAt<.26),'a second committed round follows');
  t.diagnostic('first round after '+(first.firedAt-2).toFixed(3)+
    ' s; confirmed follow-up after '+(following[0].firedAt-first.firedAt).toFixed(3)+' s');
 }finally{activateSite(null);}
});

test('losing the target during the cooldown never queues a follow-up round',()=>{
 const {s,lead,guard}=scene({range:35});
 try{
  const first=advance(s,1).find(shot=>shot.shooterId===lead.id);
  assert.ok(first);
  guard.surrendered=true;
  const shots=advance(s,35);
  assert.ok(!shots.some(shot=>shot.shooterId===lead.id&&shot.id!==first.id));
 }finally{activateSite(null);}
});


function firstContact(order,{range=48,bearing=0,policy='engage',wall=false,walking=false,watchRange=115}={}){
 const {s,lead,guard}=scene({range,confidence:0,wall});
 const point=p(lead.p.x+watchRange,lead.p.y);
 try{
  // Let the actual HERE order settle on an empty lane before contact.
  const hidden=p(lead.p.x-75,lead.p.y);
  Object.assign(guard,{p:hidden,priorP:hidden,heading:Math.PI,weaponYaw:Math.PI,firePolicy:'hold'});
  Object.assign(lead,{aim:0,firePolicy:policy});
  s.phase='planning';
  if(order==='watch')assert.ok(planWatch(s,lead.id,point,undefined,'here'));
  if(order==='look')assert.ok(planLook(s,lead.id,point));
  s.phase='running';
  advance(s,40);
  if(order==='watch')assert.equal(lead.aimInstruction?.mode,'track');
  if(order==='look')assert.equal(lead.aimInstruction?.source,'look');
  const before=lead.aim;
  if(walking){
   s.phase='planning';
   assert.ok(planMove(s,lead.id,p(lead.p.x+55,lead.p.y)));
   s.phase='running';
   advance(s,6);
   assert.ok(lead.velocity>10);
   if(order==='watch')assert.equal(lead.aimInstruction?.mode,'track');
  }
  const contact=p(lead.p.x+range*Math.cos(bearing),lead.p.y+range*Math.sin(bearing));
  Object.assign(guard,{p:contact,priorP:contact,heading:bearing,weaponYaw:bearing});
  const start=s.seconds;
  let confirmed=Infinity,shot=Infinity;
  for(let i=0;i<48;i++){
   const events=advance(s,1);
   if(confirmed===Infinity&&inSight(lead,guard,s))confirmed=s.seconds-start;
   const first=events.find(event=>event.shooterId===lead.id);
   if(first){shot=first.firedAt-start;break;}
  }
  return {before,confirmed,shot};
 }finally{activateSite(null);}
}

test('authored WATCH recognizes and engages new contact sooner than LOOK or routine scanning',t=>{
 for(const range of [48,110]){
  const routine=firstContact(null,{range});
  const look=firstContact('look',{range});
  const watch=firstContact('watch',{range});
  t.diagnostic(JSON.stringify({range,routine,look,watch}));
  assert.ok(routine.before<look.before&&look.before<watch.before);
  assert.ok(watch.confirmed<=routine.confirmed-3*dt);
  assert.ok(watch.shot<=routine.shot-3*dt);
  assert.ok(watch.shot<look.shot&&look.shot<routine.shot);
  assert.ok(watch.shot>=watch.confirmed-dt/2);
 }
});
test('WATCH acquires faster near the actual marker, even at the same range and bearing',t=>{
 const near=firstContact('watch',{range:155,watchRange:155});
 const middle=firstContact('watch',{range:155,watchRange:95});
 const far=firstContact('watch',{range:155,watchRange:35});
 t.diagnostic(JSON.stringify({near,middle,far}));
 assert.ok(near.confirmed<middle.confirmed&&middle.confirmed<=far.confirmed);
 assert.ok(near.shot<middle.shot&&middle.shot<far.shot);
});
test('WATCH cannot speed identification outside the authored sector or override HOLD',()=>{
 const outside={bearing:.77,range:110};
 const routine=firstContact(null,outside);
 const watch=firstContact('watch',outside);
 assert.ok(Number.isFinite(routine.confirmed));
 assert.equal(watch.confirmed,routine.confirmed);
 assert.equal(watch.shot,Infinity);
 const hold=firstContact('watch',{policy:'hold'});
 assert.ok(Number.isFinite(hold.confirmed));
 assert.equal(hold.shot,Infinity);
 const occluded=firstContact('watch',{wall:true});
 assert.equal(occluded.confirmed,Infinity);
 assert.equal(occluded.shot,Infinity);
});
test('a walking WATCH operator still responds before routine movement',t=>{
 const routine=firstContact(null,{range:110,walking:true});
 const watch=firstContact('watch',{range:110,walking:true});
 t.diagnostic(JSON.stringify({routine,watch}));
 assert.ok(watch.confirmed<routine.confirmed);
 assert.ok(watch.shot<routine.shot);
});

function cadenceTrace({range,sidearm=false,platform='carbine',preset,skill=.92,interrupt,ticks=240}){
 const {s,lead,guard}=scene({range});
 try{
  lead.weapon=platform;
  if(preset)lead.weaponConfiguration=selectWeaponFamilyPreset(initialWeaponConfiguration(platform),preset);
  lead.skills={...lead.skills,handling:skill,recoilControl:skill};
  Object.assign(lead,{aim:1,stability:1,magazine:12});
  if(sidearm)Object.assign(lead,{
   secondarySwitch:{...lead.secondarySwitch,active:'secondary',desired:'secondary',fraction:1},
   equipment:{...(lead.equipment??initialEquipmentLoadout()),secondary:initialSecondaryEquipment(lead.id,'glock-g19x')}
  });
  const shots=new Map(),targetPosition={...guard.p};
  for(let i=0;i<ticks&&s.phase==='running';i++){
   // Hold one repeatable, approved sight picture. Restore the target
   // between ticks so casualties and retreat don't censor the rhythm.
   Object.assign(guard,{p:{...targetPosition},priorP:{...targetPosition},heading:0,
    health:100,injuryStage:0,encounterReactionUntil:Infinity});
   stepSession(s,dt);
   for(const event of s.shots)if(event.shooterId===lead.id)shots.set(event.id,event);
   if(shots.size===1)interrupt?.(s,lead,guard,i);
   if(shots.size>=7)break;
  }
  const events=[...shots.values()];
  return {events,gaps:events.slice(1).map((shot,i)=>shot.firedAt-events[i].firedAt)};
 }finally{activateSite(null);}
}

test('live game cadence distinguishes sustained fire, bursts, pairs and singles',t=>{
 const cases=[
  ['sustained carbine',{range:28},5,.46],
  ['short carbine burst',{range:52},3,.48],
  ['aimed carbine pair',{range:105},2],
  ['distant carbine singles',{range:235},1],
  ['Glock close pair',{range:30,sidearm:true},2,.45],
  ['service rifle close burst',{range:35,platform:'rifle',preset:'fnc-service'},3,.49],
  ['heavy rifle close pair',{range:35,platform:'rifle',preset:'fal-5000'},2,.50],
  ['shotgun singles',{range:35,platform:'shotgun'},1]
 ];
 for(const [label,options,count,maxReset] of cases){
  const {events,gaps}=cadenceTrace(options);
  t.diagnostic(label+' '+gaps.map(n=>n.toFixed(3)).join(', '));
  assert.ok(gaps.length>=count,label+' needs a full group and the next shot');
  for(const gap of gaps.slice(0,count-1))assert.ok(gap<.44,label+' grouped round');
  if(maxReset){
   assert.ok(gaps[count-1]>=.30&&gaps[count-1]<maxReset,label+' short reset');
   if(gaps.length>count)assert.ok(gaps[count]<gaps[count-1],label+' cleanly starts another group');
  }else assert.ok(gaps[count-1]>.48,label+' deliberate gap');
  if(options.sidearm)assert.ok(events.every(e=>e.secondaryWeapon==='glock-g19x'));
 }
});

test('a HOLD order interrupts a carbine string without consuming another round',()=>{
 const {events}=cadenceTrace({range:28,interrupt:(_s,lead)=>{lead.firePolicy='hold';}});
 assert.equal(events.length,1);
});

test('a teammate entering the lane after ignition vetoes the rest of a string',()=>{
 const {events}=cadenceTrace({range:35,ticks:24,interrupt:(s,lead)=>{
  const ally=team(s)[1];
  ally.p=p(lead.p.x+18,lead.p.y);
  ally.priorP={...ally.p};
 }});
 assert.equal(events.length,1);
});

import {environmentPower} from '../src/equipment-operation-environment.ts';
import {actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {advanceActorSightProgress,geometricallyVisible,observeActorContactEvidence} from '../src/breach-visual-acquisition.ts';

function darkEncounter(){
 const {s,lead,guard}=scene({range:55,confidence:0});
 s.manualCloseout=false;s.lightingMode='night';
 s.site.rooms=[{id:'dark',x:100,y:65,w:165,h:100}];
 s.sitePower=environmentPower(s.site,{mode:'night',power:'outage'});
 assert.ok(actorLightingLevels(s).get(guard.id)<.02);
 return {s,lead,guard};
}

test('an operator identifies a nearby dark silhouette, with faster response to a visible flash',()=>{
 for(const flash of [false,true]){
  const {s,lead,guard}=darkEncounter();
  try{
   if(flash)guard.lastShotAt=s.seconds;
   let ticks=0;
   while(!inSight(lead,guard,s)&&ticks<180){
    advanceActorSightProgress(s,dt,geometricallyVisible);
    ticks++;s.seconds+=dt;
   }
   assert.ok(ticks>1&&ticks<=(flash?10:90),'identification took '+ticks+' ticks');
   assert.equal(team(s).filter(a=>a!==lead&&a.awareness.visualProgress[guard.id]===1&&
     !geometricallyVisible(a,guard,s)).length,0);
  }finally{activateSite(null);}
 }
});

test('only the engaged observer rapidly recognizes a dark contact returning to view',()=>{
 const {s,lead,guard}=darkEncounter();
 try{
  lead.targetId=guard.id;
  lead.awareness.visualProgress[guard.id]=1;
  observeActorContactEvidence(s,inSight);
  advanceActorSightProgress(s,dt,()=>false);
  assert.equal(inSight(lead,guard,s),false);
  for(let i=0;i<9;i++){
   s.seconds+=dt;advanceActorSightProgress(s,dt,geometricallyVisible);
  }
  assert.equal(inSight(lead,guard,s),true);
  assert.ok(team(s).slice(1).every(a=>!inSight(a,guard,s)));
 }finally{activateSite(null);}
});

test('dark engagement resumes after a sight interruption and ceases on incapacitation',()=>{
 const {s,lead,guard}=darkEncounter();
 try{
  guard.encounterReactionUntil=Infinity;
  const location={...guard.p};
  let first=-1,down=-1,rounds=0;
  for(let tick=0;tick<320&&s.phase==='running';tick++){
   if(guard.health>0){
    guard.p={...location};guard.priorP={...location};
    guard.encounterReactionUntil=Infinity;
   }
   if(first===tick-1&&first>=0)lead.awareness.visualProgress[guard.id]=0;
   stepSession(s,dt);
   if(lead.shots>0&&first<0)first=tick;
   if(guard.health<=0&&down<0){down=tick;rounds=lead.shots;}
   if(down>=0&&tick-down>30)break;
  }
  assert.ok(first>=0&&down>first&&rounds>=2,'expected multiple shots to resolve the contact');
  assert.equal(lead.shots,rounds);
 }finally{activateSite(null);}
});
