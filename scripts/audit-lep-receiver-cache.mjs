/** Matched A/B receiver workload: identical authoritative samples, output
 * bytes and field changes. Counts actual sampler calls and submitted texture
 * versions. Node CPU times are descriptive, not hardware GPU timings. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {l1BaselineSite} from './audit-l1-lighting-baseline.mjs';
import {newSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {environmentPower} from '../src/equipment-operation-environment.ts';
import {setSiteFixtureSwitch} from '../src/equipment-site-power.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {localIlluminationField} from '../src/equipment-sight-lighting.ts';
import {LocalIlluminationReceiver} from '../src/rendering/breach-local-illumination.ts';

if(process.argv[2]==='--compare'){
 const base=JSON.parse(readFileSync(process.argv[3],'utf8')),candidate=JSON.parse(readFileSync(process.argv[4],'utf8'));
 assert.deepEqual(candidate.witness,base.witness,'exact field bytes, every step');
 assert.equal(candidate.work.static,base.work.static,'static sampler parity');
 assert.ok(candidate.work.visible<base.work.visible,'fewer visible sampler calls');
 assert.ok(candidate.work.infrared<base.work.infrared,'fewer infrared sampler calls');
 assert.ok(candidate.work.uploads<=base.work.uploads,'no additional illumination uploads');
 console.log(JSON.stringify({matched:true,base:base.work,candidate:candidate.work,baseTiming:base.timing,candidateTiming:candidate.timing},null,2));
}else{
 function workload(){
  const site=l1BaselineSite('compound'),s=newSession(0,912,'floor-plan','small','hold',site);
  const receiver=new LocalIlluminationReceiver({});
  try{
   s.lightingMode='night';s.sitePower=environmentPower(site,{mode:'night',power:'supplied'});
   const [white,ir]=s.operators;
   for(const a of s.operators)a.weaponLightOn=false;
   for(const [a,utility] of [[white,'utility-light'],[ir,'utility-ir']]){
    a.equipment=initialEquipmentLoadout(a.weapon);a.equipment.slots.utility=utility;
    a.weaponConfiguration=undefined;a.health=4;
   }
   white.equipment.slots.primary='primary-none';white.secondarySwitch={active:'holstered',desired:'holstered',fraction:0};
   const startWhite={...white.p},startIR={...ir.p};
   const counts={static:0,visible:0,infrared:0,uploads:0};
   const witness=[],ids=Object.keys(s.sitePower.switches);
   const start=performance.now();
   for(let i=0;i<80;i++){
    s.seconds=i*.125;
    white.weaponLightOn=i>=8&&i<64;ir.weaponLightOn=i>=16&&i<72;
    white.p={x:startWhite.x+(i>=16&&i<40?(i-16)*1.5:0),y:startWhite.y};
    ir.p={x:startIR.x,y:startIR.y};ir.heading=i>=40&&i<56?(i-40)*.05:0;
    if(i===24||i===56)setSiteFixtureSwitch(s,ids[0],i===56);
    if(i===32&&s.doors[0]){s.doors[0].open=true;s.doors[0].openFraction=1;s.objectRevision++;}
    if(i===48&&s.doors[0]){s.doors[0].open=false;s.doors[0].openFraction=0;s.objectRevision++;}
    const field=localIlluminationField(s),originals={sampleStatic:field.sampleStatic,samplePortable:field.samplePortable,sampleInfrared:field.sampleInfrared};
    field.sampleStatic=p=>{counts.static++;return originals.sampleStatic(p);};
    field.samplePortable=(p,tint)=>{counts.visible++;return originals.samplePortable(p,tint);};
    field.sampleInfrared=p=>{counts.infrared++;return originals.sampleInfrared(p);};
    const version=receiver.texture.version;
    try{receiver.update(s);}finally{Object.assign(field,originals);}
    counts.uploads+=receiver.texture.version-version;
    const digest=createHash('sha256');
    for(const texture of [receiver.texture,receiver.regions,receiver.roomFallback])digest.update(texture.image.data);
    witness.push(digest.digest('hex'));
   }
   return {witness,work:counts,ms:performance.now()-start};
  }finally{receiver.dispose();activateSite(null);}
 }
 workload();
 const runs=Array.from({length:5},workload);
 for(const run of runs){assert.deepEqual(run.witness,runs[0].witness);assert.deepEqual(run.work,runs[0].work);}
 const times=runs.map(r=>r.ms).sort((a,b)=>a-b);
 console.log(JSON.stringify({witness:runs[0].witness,work:runs[0].work,timing:{medianMs:times[2],maxMs:times[4],steps:80,repeats:5}},null,2));
}
