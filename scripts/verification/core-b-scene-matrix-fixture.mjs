/** CORE B0: extend the existing LEP real-scene fixture to supported roster
 * sizes, fixed architecture/lighting, and actual 60 Hz simulation/film.
 * This is a deterministic instrumented scene witness, not an interactive
 * gameplay RAF benchmark. E6.17 and core-b-runtime-browser own those. */
import {renderBaseline} from '../lep-render-baseline-fixture.mjs';
import {TacticalScene3D} from '../../src/breach-3d.ts';
import {generateSite} from '../../src/breach-site.ts';
import {activateSite} from '../../src/breach-core.ts';
import {newSession,team,stepSession,toggling,configureDeploymentStrength} from '../../src/breach-game.ts';
import {MAX_DEPLOYMENT_SIZE} from '../../src/breach-deployment-slots.ts';
import {setSessionLightingMode} from '../../src/equipment-site-power.ts';
import {initialEquipmentLoadout,setEquipmentChoice,setNightVision} from '../../src/equipment-loadouts.ts';
import {initialWardrobe,setWardrobeStyle} from '../../src/operator-wardrobe-data.ts';
import {HELMET_FIELD_DEFAULTS} from '../../src/operator-helmet-field-policy.ts';
import {nvgOperational} from '../../src/equipment-night-vision.ts';
import {operatorLightEmitting} from '../../src/equipment-weapon-light-operations.ts';
import {MissionRecorder,applyReplayFrame} from '../../src/breach-replay.ts';
export const cases=[
 {id:'early-one',seed:23,scale:'small',archetype:'house',friendly:1,lighting:'day'},
 {id:'early-two',seed:23,scale:'small',archetype:'house',friendly:2,lighting:'day'},
 {id:'residential-four',seed:23,scale:'medium',archetype:'house',friendly:4,lighting:'day'},
 {id:'commercial-eight',seed:97,scale:'large',archetype:'retail',friendly:8,lighting:'day'},
 {id:'warehouse-eight',seed:97,scale:'large',archetype:'warehouse',friendly:8,lighting:'day'},
 {id:'dense-npc',seed:97,scale:'large',archetype:'retail',friendly:4,lighting:'day',dense:true},
 {id:'night-optics',seed:23,scale:'medium',archetype:'house',friendly:4,lighting:'night',optics:true}
];
const quantile=(a,q)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor((s.length-1)*q)]??null;};
const summary=a=>({p50:quantile(a,.5),p95:quantile(a,.95),p99:quantile(a,.99),max:quantile(a,1)});
const measure=fn=>{const before=performance.now();fn();return performance.now()-before;};
function makeCase(c){
 const context={mission:'hold',...(c.dense?{presence:'heavy',civilianPolicy:'on',enableCivilians:true}:{})};
 // Use the same ordered fallback seed list in both trees, and compare the
 // chosen seed and complete actual roster. Never teleport extra friendlies.
 for(const seed of new Set([c.seed,23,97,17,42,19018816])){
  const site=generateSite(seed,c.scale,undefined,context,{archetype:c.archetype});
  activateSite(site);
  const session=newSession(0,seed,c.dense?'full-view':'floor-plan',c.scale,'hold',site,context);
  if(!configureDeploymentStrength(session,c.friendly))continue;
  setSessionLightingMode(session,c.lighting);
  return {seed,site,session};
 }
 throw Error('No legal staging for CORE B case '+c.id);
}
function sceneSample(stage){
 const s=stage.performanceStats(),m=s.mainPassSubmission,h=s.shadowSubmission;
 if(!m?.reliable||!h?.drawCountsReliable||m.drawCalls<=0)throw Error('Missing actual CORE B main-pass attribution');
 return {calls:s.calls,mainDraws:m.drawCalls,opaque:m.opaqueDraws,transparent:m.transparentDraws,
  uniqueMaterials:m.uniqueMaterials,shadowDraws:h.shadowDrawCalls,triangles:s.triangles,
  geometries:s.geometryCount,textures:s.textureCount,programs:s.shaderPrograms,
  siteMaterials:s.siteMaterialCount,actorRigs:s.actorRigCount,civilianRigs:s.civilianRigCount,
  fogUploads:s.fogTextureSubmittedUploads,shadowRefreshes:s.shadowRefreshes,
  phases:{...s.scenePhases},actors:{...s.actorPhaseCosts},owners:m.ownerDraws,transparentRoles:m.transparentRoles};
}
export function renderCoreMatrix(){
 const rows=[],stage=new TacticalScene3D({site:null});
 try{
  stage.setPerformanceProfilingEnabled(true);
  for(const c of cases){
   if(c.friendly>MAX_DEPLOYMENT_SIZE)continue;
   const {seed,site,session}=makeCase(c),roster=team(session);
   if(roster.length!==c.friendly)throw Error('Roster mismatch '+c.id);
   if(c.optics){
    for(const a of roster){
     a.equipment=setEquipmentChoice(a.equipment??initialEquipmentLoadout(a.weapon),'utility','utility-light');
     // C0: benchmark an actually held portable light, not a free rifle lamp.
     a.equipment.slots.primary='primary-none';a.secondarySwitch={active:'holstered',desired:'holstered',fraction:0};
     a.weaponLightOn=true;
     if(!operatorLightEmitting(a))throw Error('Unfitted portable light');
    }
    const lead=roster[0];
    lead.equipment=setNightVision(setEquipmentChoice(lead.equipment,'head','head-helmet'),'monocular');
    lead.wardrobe={...setWardrobeStyle(lead.wardrobe??initialWardrobe(),'headwear','ach'),
     helmetField:{...HELMET_FIELD_DEFAULTS,shroud:true}};
    lead.nvgDeployed=true;if(!nvgOperational(lead))throw Error('Unfitted NVG fixture');
   }
   if(c.dense&&session.civilians.length===0)throw Error('Dense NPC fixture lacks civilians');
   const buildMs=measure(()=>stage.applySite(site));
   stage.setMode('iso');stage.focusOn(roster[0].p);
   const coldMs=measure(()=>stage.update(session,roster[0].id,0,null,!!c.dense));
   const recorder=new MissionRecorder();toggling(session);recorder.capture(session,true);
   const sim=[],recording=[],submit=[],samples=[];
   for(let tick=0;tick<12;tick++){
    sim.push(measure(()=>stepSession(session,1/60)));
    recording.push(measure(()=>recorder.capture(session)));
    submit.push(measure(()=>stage.update(session,roster[0].id,1/60,null,!!c.dense,
     null,null,recorder.presentation(session.seconds,session.operators.map(a=>a.id),false))));
    samples.push(sceneSample(stage));
   }
   if(stage.isContextLost())throw Error('Context lost '+c.id);
   const frame=recorder.sample(session.seconds);
   if(!frame)throw Error('Missing real recorded frame '+c.id);
   applyReplayFrame(session,frame);
   const replayMs=measure(()=>stage.update(session,roster[0].id,0,null,!!c.dense,frame.presentation??null));
   const replay=sceneSample(stage);
   rows.push({id:c.id,seed,scale:c.scale,archetype:c.archetype,lighting:c.lighting,
    friendly:roster.length,hostiles:session.operators.filter(a=>a.side==='red').length,
    civilians:session.civilians.length,rooms:site.rooms.length,buildMs,coldMs,
    sim:summary(sim),recording:summary(recording),sceneCpu:summary(submit),
    samples,replayMs,replay});
  }
 }finally{stage.retireRenderer();activateSite(null);}
 // Reuse the existing six real site-swap resource witnesses rather than
 // introduce another independent resource soak implementation.
 return {schema:1,maxDeployment:MAX_DEPLOYMENT_SIZE,unsupported:[...(MAX_DEPLOYMENT_SIZE<16?['16-friendly production deployment']:[])],
  rows,siteSwaps:renderBaseline(),note:'Actual generated scene, 12 fixed ticks/film samples per case; CPU/driver submission only; dense case deliberately full-view. Native Safari and GPU timing not measured.'};
}


/** B8: 30 real site loads in one renderer, alternating three authored
 * workloads. No DOM-only mock, no context recreation between sites.
 * Baseline and candidate run the identical script. This does not replace
 * the interactive workspace/Studio/Arsenal/native-device soak.
 */
export function renderCoreResourceSoak(){
 const workloads=[cases[2],cases[3],cases[4]],rows=[];
 const initialCanvases=document.querySelectorAll('canvas').length;
 const stage=new TacticalScene3D({site:null});
 try{
  stage.setPerformanceProfilingEnabled(true);
  for(let cycle=0;cycle<10;cycle++)for(const c of workloads){
   const {seed,site,session}=makeCase(c),lead=team(session)[0];
   const buildMs=measure(()=>stage.applySite(site));
   stage.setMode('iso');stage.focusOn(lead.p);
   const firstMs=measure(()=>stage.update(session,lead.id,0,null,true));
   const recorder=new MissionRecorder();
   toggling(session);recorder.capture(session,true);
   stepSession(session,1/60);recorder.capture(session);
   stage.update(session,lead.id,1/60,null,true);
   const sample=sceneSample(stage);
   const frame=recorder.sample(session.seconds);
   if(!frame)throw Error('Missing soak replay sample');
   applyReplayFrame(session,frame);
   stage.update(session,lead.id,0,null,true,frame.presentation??null);
   if(stage.isContextLost())throw Error('Context lost at soak '+cycle+'/'+c.id);
   rows.push({cycle,id:c.id,seed,buildMs,firstMs,
    geometries:sample.geometries,textures:sample.textures,programs:sample.programs,
    siteMaterials:sample.siteMaterials,actorRigs:sample.actorRigs,civilianRigs:sample.civilianRigs,
    mainDraws:sample.mainDraws,shadowDraws:sample.shadowDraws,triangles:sample.triangles,
    canvases:document.querySelectorAll('canvas').length});
  }
 }finally{stage.retireRenderer();activateSite(null);}
 const finalCanvases=document.querySelectorAll('canvas').length;
 if(finalCanvases!==initialCanvases)throw Error('Tactical canvas leaked on retirement');
 return {schema:1,rows,initialCanvases,finalCanvases,
  note:'30 generated site loads, live fixed tick and sampled replay, same WebGL context. CPU wall only; workspace transitions and native Safari separate.'};
}
