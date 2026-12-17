/** Scoped deterministic gunplay comparisons. Run in repository root with
 * node scripts/audit/gunplay-condition-matrix.mjs. Emits CSV to stdout.
 * Models continuous exposure, 3 unarmored injury stages and fixed conditions.
 * It does not model perception, obstacle/safety checks, decisions, target
 * reactions, reloads, armor or line-of-sight. Sights/gear are explicit inputs,
 * not a resolved weapon assembly. Dark-scene levels are fixture values.
 */
import assert from 'node:assert/strict';
import {BALLISTICS,readyMode,recoverWeapon,rayHitsActor,shotYaw} from '../../src/breach-ballistics.ts';
import {shotDispersionCone} from '../../src/breach-shot-ignition.ts';
import {WEAPONS} from '../../src/breach-combat.ts';
import {GLOCK_9MM_BALLISTICS,GLOCK_9MM_WEAPON} from '../../src/secondary-ballistics.ts';
import {skillMultiplier,acquisitionSkillFactor} from '../../src/breach-skills.ts';
import {acquisitionSeconds} from '../../src/breach-firing-cadence.ts';
import {contactAimOnAcquisition,contactAcquisitionScale} from '../../src/breach-fire-urgency.ts';
import {lowLightDispersion} from '../../src/equipment-sight-lighting.ts';
import {sightAcquisitionScale} from '../../src/equipment-weapon-handling.ts';

const skill=v=>({pointShooting:v,longRange:v,precision:v,recoilControl:v,composure:v,handling:v});
const defaults={platform:'pistol',range:80,stability:.65,velocity:0,turning:0,suppression:0,injuryStage:0,recoil:0,skill:.5,posture:'standing',nearCover:false,sightSystem:'irons',stable:1,acquisition:1,recovery:1,recoilKick:1,short:false,compression:0,illumination:.67,nvg:false,yawOffset:0,side:'blue'};
const scenarios=[
 ['baseline',{}],['settled',{stability:1}],['low skill',{skill:.35}],['high skill',{skill:.8}],
 ['high point skill only',{skills:{pointShooting:.8}}],['high composure only',{skills:{composure:.8}}],['high recoil control only',{skills:{recoilControl:.8}}],['high handling only',{skills:{handling:.8}}],
 ['moving speed 50',{velocity:50}],['moving low stability',{velocity:50,stability:.35}],
 ['turning',{turning:.5}],['suppressed',{suppression:.5}],['injured',{injuryStage:1}],
 ['recoil',{recoil:.08}],['barrel offset',{yawOffset:.1}],['crouched target',{posture:'crouch'}],
 ['target near cover',{nearCover:true}],['short stock',{short:true}],['dark no nvg',{illumination:.05}],
 ['dark with dual nvg',{illumination:.05,nvg:'dual-tube'}],
 ['movement and suppression',{velocity:50,suppression:.5}],
 ['movement suppression injury',{velocity:50,suppression:.5,injuryStage:1}],
 ['compounded fight',{velocity:50,stability:.35,turning:.5,suppression:.5,injuryStage:1,short:true,yawOffset:.1,illumination:.05}],
 ['compounded trained',{velocity:50,stability:.35,turning:.5,suppression:.5,injuryStage:1,short:true,yawOffset:.1,illumination:.05,skill:.8}],
 ['carbine',{platform:'carbine'}],['smg',{platform:'smg'}],['rifle',{platform:'rifle'}],['shotgun',{platform:'shotgun'}],['pistol opposing actor',{side:'red'}],['carbine reflex',{platform:'carbine',sightSystem:'reflex'}],
 ['pistol handheld light',{acquisition:1.15,recovery:.82,recoilKick:1.10,stable:1.12}],
 ['carbine vertical grip',{platform:'carbine',stable:.97,recovery:1.075}],
 ['carbine folded stock',{platform:'carbine',stable:1.085,recovery:.87,recoilKick:1.15,acquisition:1.105}],
];
// Difference of two independent uniform rolls has a triangular CDF.
function cdf(x){return x<=-1?0:x<0?(x+1)**2/2:x<1?1-(1-x)**2/2:1}
function hitChance(cone,range,radius,offset){const half=Math.asin(Math.min(1,radius/range));return cdf((half-offset)/cone)-cdf((-half-offset)/cone)}
function evaluate(config){
 const x={...defaults,...config},moving=x.velocity>10;
 const isPistol=x.platform==='pistol',weapon=isPistol?GLOCK_9MM_WEAPON:WEAPONS[x.platform];
 const profile=isPistol?GLOCK_9MM_BALLISTICS:BALLISTICS[x.platform];
 const id=isPistol?'smg':x.platform,mode=readyMode(x.range,1,id);
 const mods={sightSystem:x.sightSystem,stable:x.stable,acquisition:x.acquisition,recovery:x.recovery,recoilKick:x.recoilKick};
 const radius=Math.max(4.2,10.5-(x.posture==='crouch'?1.7:0)-(x.nearCover?2:0));
 const illumination=lowLightDispersion(x.illumination,x.nvg,x.range);
 const compression=x.short?1.30+Math.max(0,x.compression)*.38:1;
 const skills={...skill(x.skill),...x.skills};
 const shooter={weapon:id,stability:x.stability,velocity:x.velocity,turning:x.turning,suppression:x.suppression,injuryStage:x.injuryStage,recoil:x.recoil,skills};
 const cone=()=>shotDispersionCone(shooter,mode,x.range,moving,mods,weapon.optimalRange,profile)*illumination*compression;
 const acq=acquisitionSeconds({base:weapon.acquisition,moving,skillFactor:acquisitionSkillFactor(skills.handling),enemy:x.side==='red',attachmentFactor:sightAcquisitionScale(mods,x.range),cautious:false,range:x.range})*contactAcquisitionScale('contact');
 // Ideal lower bound, target already confirmed and barrel aligned as specified.
 const first=Math.max(0,((mode==='point'?.34:.91)-contactAimOnAcquisition(0))*acq);
 const interval=Math.ceil((weapon.interval*(x.side==='red'?1.3:1))*60-1e-9)/60;
 const firstCone=cone(),firstHit=hitChance(firstCone,x.range,radius,x.yawOffset);
 let p=[1,0,0,0],median=null,atOne=null,stagesOne=null;
 for(let n=1;n<=weapon.capacity;n++){
  const at=first+(n-1)*interval;
  if(atOne===null&&at>1){atOne=p[3];stagesOne=p[1]+2*p[2]+3*p[3]}
  const h=hitChance(cone(),x.range,radius,x.yawOffset),next=[0,0,0,p[3]];
  for(let j=0;j<3;j++){next[j]+=p[j]*(1-h);next[j+1]+=p[j]*h}p=next;
  if(median===null&&p[3]>=.5)median=at;
  shooter.recoil=Math.min(.9,shooter.recoil+profile.recoilKick*x.recoilKick*(n>2?1.2:1)*(2-skillMultiplier(skills.recoilControl,.42)));
  shooter.stability=Math.max(0,shooter.stability-(mode==='point'?.23:.16)*(2-skillMultiplier(skills.composure,.38))-shooter.recoil*.10);
  for(let tick=0;tick<Math.round(interval*60);tick++){
   Object.assign(shooter,recoverWeapon(shooter.recoil,shooter.stability,x.recovery/60,profile,moving));
   if(x.turning>.12)shooter.stability=Math.max(0,shooter.stability-Math.min(1.6,x.turning*.30)/60);
  }
 }
 if(atOne===null){atOne=p[3];stagesOne=p[1]+2*p[2]+3*p[3]}
 return {x,skills,mode,first,interval,cone:firstCone,firstHit,median,atOne,stagesOne,downMagazine:p[3],illumination,compression};
}
assert.equal(readyMode(100,1,'smg'),'point');assert.equal(readyMode(101,1,'smg'),'ads');
assert.equal(hitChance(.1,100,10.5,0),1);assert.equal(hitChance(.1,100,10.5,.5),0);
// Cross-check the closed-form probabilities with actual ray tests and seeded
// samples. This validates the geometry assumption without a stochastic report.
for(const [spread,offset] of [[.2063,0],[.2063,.1],[.858,.1]]){
 let seed=123456789,hits=0;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<100000;i++)if(rayHitsActor({x:0,y:0},shotYaw(offset,spread,random(),random()),{x:80,y:0},10.5))hits++;
 assert.ok(Math.abs(hits/100000-hitChance(spread,80,10.5,offset))<.006);
}
assert.ok(evaluate({velocity:50}).firstHit<evaluate({}).firstHit);
assert.ok(evaluate({suppression:.5}).firstHit<evaluate({}).firstHit);
assert.deepEqual(evaluate({velocity:50}),evaluate({velocity:50}));
console.log('scenario,range,platform,side,mode,stability,velocity,turning,suppression,injury_stage,recoil,point_skill,precision_skill,long_range_skill,composure,recoil_control,handling,target_posture,target_near_cover,sight,stable_modifier,acquisition_modifier,recovery_modifier,recoil_modifier,illumination,nvg,short_stock,compression,yaw_offset_rad,first_delay_s,interval_s,cone_rad,first_hit_pct,median_down_s,down_1s_pct,injury_stages_1s,down_magazine_pct,light_multiplier,short_stock_multiplier');
for(const [name,config] of scenarios)for(const range of [40,80,100,101,120,200]){
 const r=evaluate({...config,range}),v=n=>n===null?'>magazine':n.toFixed(3);
 const x=r.x,k=r.skills;
 console.log([name,range,x.platform,x.side,r.mode,x.stability,x.velocity,x.turning,x.suppression,x.injuryStage,x.recoil,k.pointShooting,k.precision,k.longRange,k.composure,k.recoilControl,k.handling,x.posture,x.nearCover,x.sightSystem,x.stable,x.acquisition,x.recovery,x.recoilKick,x.illumination,x.nvg,x.short,x.compression,x.yawOffset,v(r.first),v(r.interval),v(r.cone),v(r.firstHit*100),v(r.median),v(r.atOne*100),v(r.stagesOne),v(r.downMagazine*100),v(r.illumination),v(r.compression)].join(','));
}
