/** Fixed-site browser submission/resource witness. This is not GPU timing,
 * real-device performance, or an authoritative simulated operation. */
import {TacticalScene3D} from '../src/breach-3d.ts';
import {generateSite} from '../src/breach-site.ts';
import {newSession,team} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {freshQuickPower} from '../src/equipment-operation-environment.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
export function renderBaseline(){
 const cases=[['small','day',false],['medium','night',true],['large','night',true]];
 const results=[];
 let stage;
 try{
  for(let cycle=0;cycle<2;cycle++){
   for(const [scale,mode,portable] of cases){
    const site=generateSite(23,scale);
    activateSite(site);
    const session=newSession(0,23,'full-view',scale,'hold',site);
    session.lightingMode=mode;session.sitePower=freshQuickPower(site,mode);
    const roster=team(session);
    if(portable)for(const a of roster){
     a.equipment=setEquipmentChoice(a.equipment??initialEquipmentLoadout(a.weapon),'utility','utility-light');
     // C0: benchmark an actually held portable light, not a free rifle lamp.
     a.equipment.slots.primary='primary-none';a.secondarySwitch={active:'holstered',desired:'holstered',fraction:0};
     a.weaponLightOn=true;
    }
    if(!stage){stage=new TacticalScene3D({site});stage.setPerformanceProfilingEnabled(true);}
    else stage.applySite(site);
    stage.setMode('iso');stage.focusOn(roster[0].p);
    // Cold frame separately from warm fixed presentation samples.
    const coldStart=performance.now();stage.update(session,roster[0].id,0,null,true);
    const coldMs=performance.now()-coldStart,samples=[];
    for(let frame=0;frame<12;frame++){
     session.seconds=(frame+1)/60;
     if(portable)session.flashBursts=[{id:1,p:{...roster[0].p},age:session.seconds}];
     const t=performance.now();stage.update(session,roster[0].id,1/60,null,true);
     samples.push(performance.now()-t);
    }
    const stats=stage.performanceStats();
    samples.sort((a,b)=>a-b);
    if(stage.isContextLost())throw Error('Unexpected context loss in baseline');
    results.push({cycle,scale,mode,portable,rooms:site.rooms.length,actors:session.operators.length,
     coldMs,medianCpuSubmitMs:samples[6],maxCpuSubmitMs:samples.at(-1),
     calls:stats.calls,triangles:stats.triangles,geometries:stats.geometryCount,textures:stats.textureCount,
     programs:stats.shaderPrograms,dpr:stats.renderPixelRatio,siteMaterials:stats.siteMaterialCount,
     actorRigs:stats.actorRigCount,fogUploads:stats.fogTextureSubmittedUploads,scenePhases:{...stats.scenePhases}});
   }
  }
  return results;
 }finally{stage?.retireRenderer();activateSite(null);}
}
