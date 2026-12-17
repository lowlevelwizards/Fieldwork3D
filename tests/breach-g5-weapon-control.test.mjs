import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,stepSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {BALLISTICS} from '../src/breach-ballistics.ts';
import {WEAPONS} from '../src/breach-combat.ts';
import {DEFAULT_SKILLS,acquisitionSkillFactor} from '../src/breach-skills.ts';
import {advanceWeaponControl,shotControlImpulse,weaponControlCondition,weaponControlCone} from '../src/breach-combat-handling.ts';
import {acquisitionSeconds} from '../src/breach-firing-cadence.ts';
import {shotDispersionCone} from '../src/breach-shot-ignition.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {weaponHandlingModifiers,sightAcquisitionScale} from '../src/equipment-weapon-handling.ts';
import {GLOCK_9MM_BALLISTICS,GLOCK_9MM_WEAPON} from '../src/secondary-ballistics.ts';
import {GLOCK_APPEARANCE_REFERENCES} from '../src/weapons/geometry/glock-family-silhouettes.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {MissionRecorder,applyReplayFrame} from '../src/breach-replay.ts';

const dt=1/60;
const skills=n=>Object.fromEntries(Object.keys(DEFAULT_SKILLS).map(k=>[k,n]));
const shooter=(value,extra={})=>({skills:skills(value),stability:.60,recoil:.20,
 velocity:0,turning:0,suppression:0,injuryStage:0,...extra});
const severe={velocity:34,turning:1.5,suppression:.7,injuryStage:2};
const profiles=[...Object.entries(BALLISTICS),['pistol',GLOCK_9MM_BALLISTICS]];
const p=(x,y)=>({x,y});
const time=(weapon,a,range,mods)=>acquisitionSeconds({
 base:weapon.acquisition,range,skillFactor:acquisitionSkillFactor(a.skills.handling),
 condition:weaponControlCondition(a),moving:false,enemy:false,
 attachmentFactor:sightAcquisitionScale(mods,range),cautious:false});

test('movement and pivots share one bounded disturbance; other conditions have diminishing returns',()=>{
 const calm=shooter(.5),c=overrides=>weaponControlCondition({...calm,...overrides});
 const walking=c({velocity:50}),turn=c({turning:2}), both=c({velocity:50,turning:2});
 assert.equal(walking.motion,turn.motion);
 assert.deepEqual(walking,both);
 const pressure=c({suppression:.7}),wound=c({injuryStage:2});
 const combined=c({velocity:50,turning:2,suppression:.7,injuryStage:2});
 assert.ok(combined.disturbance>Math.max(walking.disturbance,pressure.disturbance,wound.disturbance));
 assert.ok(combined.disturbance<walking.disturbance+pressure.disturbance+wound.disturbance);
 assert.ok(combined.disturbance<1);
 assert.ok(weaponControlCondition(shooter(.9,{suppression:.7})).pressure<
   weaponControlCondition(shooter(.2,{suppression:.7})).pressure);
 assert.deepEqual(weaponControlCondition({...calm,skills:undefined}),c({}));
});

test('each profile settles faster with practice, not a hidden bonus to projectile damage',()=>{
 for(const [kind,profile] of profiles){
  for(const scene of [{},severe]){
   const recruit=shooter(.25,scene),elite=shooter(.85,scene);
   const r=weaponControlCondition(recruit),e=weaponControlCondition(elite);
   const slower=advanceWeaponControl(recruit,.20,profile,1,r);
   const faster=advanceWeaponControl(elite,.20,profile,1,e);
   assert.ok(faster.recoil<slower.recoil,kind);
   assert.ok(faster.stability>slower.stability,kind);
   for(const mode of ['point','ads','area']){
    const low=shotControlImpulse(recruit,mode,profile,1,false);
    const high=shotControlImpulse(elite,mode,profile,1,false);
    assert.ok(high.recoil<low.recoil&&high.stability>low.stability,kind+mode);
   }
   const settled=advanceWeaponControl(recruit,.2,profile,1,weaponControlCondition(shooter(.25)));
   assert.ok(slower.stability<=settled.stability,kind);
  }
 }
});

test('point, precision and long-range skill affect their own sight pictures',()=>{
 const a=shooter(.5),c=weaponControlCondition(a);
 const cone=(profile,n,key,mode,range)=>weaponControlCone(
  {...a,skills:{...a.skills,[key]:n}},mode,profile,c,range,160);
 for(const [kind,profile] of profiles){
  for(const [key,mode,range] of [['pointShooting','point',30],['precision','ads',95],['longRange','ads',300]])
   assert.ok(cone(profile,.85,key,mode,range)<cone(profile,.25,key,mode,range)*.8,kind+' '+key);
  assert.equal(cone(profile,.85,'longRange','point',30),cone(profile,.25,'longRange','point',30));
  assert.equal(cone(profile,.85,'pointShooting','ads',300),cone(profile,.25,'pointShooting','ads',300));
 }
});

test('every configured catalog preset and issued pistol gets the same skill curve',t=>{
 const catalog=[
  ...FAMILY_PRESETS.map(x=>({id:x.id,weapon:x.weapon,secondary:false,
   config:selectWeaponFamilyPreset(initialWeaponConfiguration(x.weapon),x.id)})),
  ...GLOCK_APPEARANCE_REFERENCES.map(x=>({id:x.id,weapon:'smg',secondary:true}))
 ];
 const scores={};
 for(const {id,weapon,secondary,config} of catalog){
  const ballistic=secondary?GLOCK_9MM_BALLISTICS:BALLISTICS[weapon];
  const baseline=secondary?GLOCK_9MM_WEAPON:WEAPONS[weapon];
  const mods=weaponHandlingModifiers(config);
  if(!secondary)assert.ok(config.build,id);
  const range=baseline.optimalRange*.62;
  const a=shooter(.25,{weapon}),b=shooter(.85,{weapon}),c=shooter(.25,{weapon,...severe});
  const accRatio=time(baseline,b,range,mods)/time(baseline,a,range,mods);
  const coneRatio=mode=>shotDispersionCone(b,mode,range,false,mods,baseline.optimalRange,ballistic)/
   shotDispersionCone(a,mode,range,false,mods,baseline.optimalRange,ballistic);
  const result=[accRatio,coneRatio('ads'),coneRatio('point')];
  for(const n of result)assert.ok(Math.abs(n-.7)<.06,id);
  for(const [i,n] of (scores.first??result).entries())assert.ok(Math.abs(n-result[i])<1e-10,id);
  scores.first??=result;
  assert.ok(time(baseline,c,range,mods)>time(baseline,a,range,mods),id);
  assert.ok(shotDispersionCone(c,'ads',range,true,mods,baseline.optimalRange,ballistic)>
   shotDispersionCone(a,'ads',range,false,mods,baseline.optimalRange,ballistic),id);
 }
 t.diagnostic(catalog.length+' configured profiles');
 const a=shooter(.5),cond=weaponControlCondition(a);
 assert.ok(weaponControlCone(a,'ads',BALLISTICS.rifle,cond,140,260)<
  weaponControlCone(a,'ads',GLOCK_9MM_BALLISTICS,cond,140,85));
});

function firstShot({weapon='carbine',pistol,skill,pressured=false}){
 const start=p(150,110),end=p(270,110);
 const site={seed:31061,name:'G5 game pipeline',layout:'open',training:false,
  rooms:[],roomCount:0,walls:[],doors:[],cover:[],windows:[],entrance:p(140,110),
  spawn:[start,p(90,160),p(90,200),p(90,240)],enemies:[end],enemyHeadings:[0],
  objective:p(350,290),extract:p(100,300),bounds:{minX:0,minY:0,maxX:520,maxY:380}};
 const s=newSession(0,undefined,'true-blind','standard','hold',site,{forceContext:'military'});
 try{
  const a=team(s)[0],b=enemies(s)[0];
  for(const ally of team(s).slice(1))ally.firePolicy='hold';
  Object.assign(a,{heading:0,weaponYaw:0,aim:0,fireCd:0,firePolicy:'engage',stability:.65,
    skills:skills(skill),weapon,lastHitAt:-100,weaponConfiguration:initialWeaponConfiguration(weapon)});
  a.equipment=pistol?{...initialEquipmentLoadout(null),secondary:initialSecondaryEquipment(a.id,pistol)}:
    initialEquipmentLoadout(weapon);
  if(pistol)a.secondarySwitch={...a.secondarySwitch,active:'secondary',desired:'secondary',fraction:1};
  if(pressured){a.suppression=.74;a.injuryStage=1;a.health=3;}
  Object.assign(b,{heading:0,weaponYaw:0,health:100,maxHealth:100,encounterReactionUntil:Infinity});
  a.awareness.visualProgress[b.id]=1;
  s.phase='running';s.started=true;s.seconds=2;
  for(let i=0;i<100&&s.phase==='running';i++){
   stepSession(s,dt);
   const event=s.shots.find(e=>e.shooterId===a.id);
   if(!event)continue;
   const recorder=new MissionRecorder();recorder.capture(s,true);
   const expected={ray:event.traceEnd,result:event.end,recoil:a.recoil,stability:a.stability};
   applyReplayFrame(s,recorder.at(s.seconds));
   const after=s.shots.find(e=>e.id===event.id);
   assert.deepEqual({ray:after.traceEnd,result:after.end,recoil:a.recoil,stability:a.stability},expected);
   assert.equal(after.secondaryWeapon,pistol);
   return {time:event.firedAt-2,recoil:expected.recoil};
  }
  assert.fail('clear, identified contact never fired');
 }finally{activateSite(null);}
}

test('the real session exposes the G5 difference on all classes and replays the same committed shot',t=>{
 const models=[...Object.keys(BALLISTICS).map(weapon=>({weapon})),
  ...GLOCK_APPEARANCE_REFERENCES.map(({id:pistol})=>({pistol}))];
 for(const model of models){
  const a=firstShot({...model,skill:.25});
  const b=firstShot({...model,skill:.85});
  const c=firstShot({...model,skill:.85,pressured:true});
  const id=model.weapon??model.pistol;
  t.diagnostic(id+' recruit/veteran/veteran under pressure: '+
   [a,b,c].map(v=>v.time.toFixed(3)).join(' / '));
  assert.ok(a.time-b.time>=1.9*dt,id);
  assert.ok(b.recoil<a.recoil,id);
  assert.ok(c.time-b.time>=.95*dt,id);
 }
});
