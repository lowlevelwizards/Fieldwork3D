/** UT8 controlled fictional lighting capability witnesses, not browser or human playtests. */
import {newSession,team,toggleNvg,toggleWeaponLight,planSitePowerControl} from '../../src/breach-game.ts';
import {activateSite} from '../../src/breach-core.ts';
import {initialRoster,applyRosterIdentity} from '../../src/breach-roster.ts';
import {setNightVision,setEquipmentChoice} from '../../src/equipment-loadouts.ts';
import {initialWardrobe} from '../../src/operator-wardrobe-data.ts';
import {HELMET_FIELD_DEFAULTS} from '../../src/operator-helmet-field-policy.ts';
import {nvgOperational,nvgControlState} from '../../src/equipment-night-vision.ts';
import {operatorLightEmitting} from '../../src/equipment-weapon-light-operations.ts';
import {activeWeaponLightSources} from '../../src/equipment-portable-light-sources.ts';
import {actorLightingLevels,observerLightVisibilityGain} from '../../src/equipment-sight-lighting.ts';
import {initialWeaponConfiguration,setWeaponAttachment} from '../../src/equipment-weapon-assemblies.ts';
import {sitePowerControls,currentControlState} from '../../src/equipment-site-power-controls.ts';
import {l1BaselineSite} from '../audit-l1-lighting-baseline.mjs';
import {snapshot} from '../../src/breach-replay.ts';
const look=()=>({...initialWardrobe(),styles:{headwear:'ach'},helmetField:{...HELMET_FIELD_DEFAULTS,shroud:true}});
const sourceCount=(s,id)=>activeWeaponLightSources(s.operators,s.doors,{cover:s.coverState,walls:s.site.walls}).filter(x=>x.id==='weapon:'+id).length;
const scenario=(kind,run)=>{
 const s=newSession(0,undefined,'full-view','small','hold',l1BaselineSite());
 try{
  applyRosterIdentity(s,initialRoster());
  return {stratum:'controlled-lighting',kind,observed:run(s),limitations:['Controlled production command and state contract; no browser view, perception time-to-contact, or player benefit measured.']};
 }finally{activateSite(null);}
};
export function nvgProbe(model){
 return scenario('nvg-'+model,s=>{
  const a=team(s)[0],other=team(s)[1];
  a.equipment=setNightVision(setEquipmentChoice(a.equipment,'head','head-helmet'),model);
  a.wardrobe=look();a.nvgDeployed=false;
  other.equipment=setNightVision(other.equipment,null);
  const before=actorLightingLevels(s),rev=s.illuminationRevision??0;
  const beforeState=nvgControlState(a,s.phase);
  const absentRejected=!toggleNvg(s,other.id);
  const enabled=toggleNvg(s,a.id),active=nvgOperational(a);
  const onRevision=s.illuminationRevision,after=actorLightingLevels(s);
  const replayOn=snapshot(s).actors.find(x=>x.id===a.id)?.nvgDeployed===true;
  const disabled=toggleNvg(s,a.id),off=nvgOperational(a);
  return {model,beforeState,absentRejected,enabled,active,disabled,off,rev,onRevision,finalRevision:s.illuminationRevision,
   replayOn,fieldUnchanged:JSON.stringify([...before])===JSON.stringify([...after]),
   gainSamples:[0,.2,.67,1].map(level=>({level,unaided:observerLightVisibilityGain(level,false),issued:observerLightVisibilityGain(level,model)}))};
 });
}
export function lightProbe(mode){
 return scenario('light-'+mode,s=>{
  const a=team(s)[0],other=team(s)[1];
  a.equipment=setEquipmentChoice(a.equipment,'utility',mode==='portable'?'utility-light':'utility-none');
  a.weaponConfiguration=mode==='mounted'?setWeaponAttachment(initialWeaponConfiguration('carbine'),'light','light-compact'):initialWeaponConfiguration('carbine');
  if(mode==='portable'){a.equipment=setEquipmentChoice(a.equipment,'primary','primary-none');a.secondarySwitch={active:'holstered',desired:'holstered',fraction:0};}
  a.weaponLightOn=false;
  other.equipment=setEquipmentChoice(other.equipment,'utility','utility-none');
  other.weaponConfiguration=initialWeaponConfiguration('carbine');other.weaponLightOn=false;
  const before=actorLightingLevels(s),initial=sourceCount(s,a.id),rev=s.illuminationRevision??0;
  const absentRejected=!toggleWeaponLight(s,other.id);
  const enabled=toggleWeaponLight(s,a.id),emitting=operatorLightEmitting(a),on=sourceCount(s,a.id);
  const after=actorLightingLevels(s),replayOn=snapshot(s).actors.find(x=>x.id===a.id)?.weaponLightOn===true;
  const disabled=toggleWeaponLight(s,a.id),off=sourceCount(s,a.id);
  return {mode,initial,absentRejected,enabled,emitting,on,disabled,off,replayOn,rev,finalRevision:s.illuminationRevision,cacheInvalidated:before!==after};
 });
}
export function powerProbe(makeRunner,kind){
 return scenario('power-'+kind,s=>{
  const a=team(s)[0],control=sitePowerControls(s.site).find(c=>c.kind===kind);
  if(!control)throw Error('missing fixture control '+kind);
  a.p={x:control.p.x+8,y:control.p.y};a.priorP={...a.p};a.heading=Math.PI;a.weaponYaw=Math.PI;
  for(const op of team(s))op.firePolicy='hold';
  const r=makeRunner(s),read=()=>currentControlState(control,s.sitePower.circuits,s.sitePower.switches);
  const initial=read(),revision=s.sitePower.revision;
  const accepted=r.attempt('power-toggle',a.id,()=>planSitePowerControl(s,a.id,control.id,!initial));
  const beforeGo=read(),beforeGoRevision=s.sitePower.revision;
  r.run(180,()=>a.plan.length===0);r.pause();
  const changed=read(),changedRevision=s.sitePower.revision;
  const repeat=r.attempt('power-repeat',a.id,()=>planSitePowerControl(s,a.id,control.id,!initial));
  const restored=r.attempt('power-restore',a.id,()=>planSitePowerControl(s,a.id,control.id,initial));
  if(restored)r.run(180,()=>a.plan.length===0);
  r.pause();
  return {initial,revision,accepted,beforeGo,beforeGoRevision,changed,changedRevision,repeat,restored,final:read(),finalRevision:s.sitePower.revision,report:r.finish()};
 });
}
export const lightingFixtures=makeRunner=>[nvgProbe('monocular'),nvgProbe('dual-tube'),lightProbe('mounted'),lightProbe('portable'),powerProbe(makeRunner,'breaker'),powerProbe(makeRunner,'switch')];
