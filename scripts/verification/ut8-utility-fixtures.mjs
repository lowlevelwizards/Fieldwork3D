/** Controlled fictional gameplay capability witnesses, not tactical advice,
 * comparative equipment effectiveness, or a second simulation authority. */
import {newSession,team,planShieldControl,planMedicalTreatment,planEntryTool} from '../../src/breach-game.ts';
import {activateSite} from '../../src/breach-core.ts';
import {initialRoster,applyRosterIdentity} from '../../src/breach-roster.ts';
import {setShieldIssue,setEquipmentChoice} from '../../src/equipment-loadouts.ts';
import {registerWound} from '../../src/breach-medical-wounds.ts';
import {fieldQuantity} from '../../src/equipment-field-inventory.ts';
import {rememberDoorObservation} from '../../src/breach-intel.ts';
const pt=(x,y)=>({x,y});
const site=(door=false)=>({seed:8102,name:'UT8 capability fixture',layout:'corridor',
 rooms:[{id:'r',x:80,y:100,w:460,h:250,kind:'room',purpose:'floor',tone:1}],
 roomCount:1,walls:[],cover:[],windows:[],enemies:[],
 doors:door?[{id:'audit-door',a:pt(340,180),b:pt(340,220),open:false,openedAt:0,locked:false}]:[],
 spawn:[pt(300,200),pt(300,235),pt(300,270),pt(300,305)],
 entrance:pt(290,200),objective:pt(100,200),extract:pt(530,200),
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
function fixture(makeRunner,configure,run,{door=false,prepare=()=>{}}={}){
 const s=newSession(0,8102,'full-view','small','hold',site(door),{enableCivilians:false});
 try{
  const roster=initialRoster();
  applyRosterIdentity(s,{...roster,members:roster.members.map((op,i)=>i?op:configure(op))});
  for(const op of team(s))op.firePolicy='hold';
  const a=team(s)[0];
  if(door)rememberDoorObservation(s.intel,s.doors[0],s.seconds);
  prepare(s,a);
  const r=makeRunner(s);
  return run(s,a,r);
 }finally{activateSite(null);}
}
function command(r,a,label,fn,limit=600){
 r.pause();
 const accepted=r.attempt(label,a.id,fn);
 if(accepted)r.run(limit,()=>a.plan.length===0);
 r.pause();
 return accepted;
}
const result=(kind,r,observed,opportunities)=>({stratum:'controlled-utility',kind,seed:8102,
 report:r.finish(),observed,opportunities,
 limitations:['Controlled authoring and execution witness; no player benefit, live UI interaction count, or comparative efficacy established.']});
export function shieldProbe(makeRunner,model){
 return fixture(makeRunner,op=>({...op,loadout:setShieldIssue(op.loadout,model)}),(s,a,r)=>{
  const initial=a.shieldState?.issue.condition??null;
  const transitions=[];
  for(const name of ['retrieve','lower','set-down','retrieve','raise']){
   const before=a.shieldState?.mode??null,start=s.seconds;
   const accepted=command(r,a,'shield-'+name,()=>planShieldControl(s,a.id,name));
   transitions.push({name,before,accepted,after:a.shieldState?.mode??null,
    elapsed:s.seconds-start,condition:a.shieldState?.issue.condition??null,
    ground:!!a.shieldState?.ground,remainingOrders:a.plan.length});
  }
  return result('shield-'+model,r,{initial,remaining:a.shieldState?.issue.condition??null,transitions},
   {eligible:4,ineligible:1,definition:'Four authored lifecycle transitions; initial retrieve intentionally invalid.'});
 });
}
export function medicalProbe(makeRunner){
 return fixture(makeRunner,op=>({...op,medicalSupplies:{'tourniquet':1,'field-dressing':0,'trauma-dressing':0}}),(s,a,r)=>{
  const initial=a.medicalSupplies.tourniquet,health=a.health;
  const accepted=command(r,a,'medical-treatment',()=>planMedicalTreatment(s,a.id,a.id));
  const remaining=a.medicalSupplies.tourniquet,stabilized=a.medical.wounds.every(w=>w.stabilized);
  const duplicate=command(r,a,'medical-repeat',()=>planMedicalTreatment(s,a.id,a.id));
  return result('medical-treatment',r,{initial,remaining,accepted,stabilized,duplicate,healthBefore:health,healthAfter:a.health},
   {eligible:1,ineligible:1,definition:'One authored game wound and one repeat after treatment.'});
 },{prepare:(_s,a)=>registerWound(a.medical,8102,'leg',2,0)});
}
export function inspectionProbe(makeRunner){
 return fixture(makeRunner,op=>({...op,loadout:setEquipmentChoice(op.loadout,'utility','utility-camera')}),(s,a,r)=>{
  const door=s.doors[0];
  const accepted=command(r,a,'inspect',()=>planEntryTool(s,a.id,door.id,'inspect'));
  const report=s.intel.information?.reports?.find(x=>x.doorId===door.id&&x.authorId===a.id)??null;
  return result('inspection-camera',r,{accepted,report,doorChanged:door.open!==false},
   {eligible:1,ineligible:0,definition:'One known authored fixture door; only existing bounded clue output.'});
 },{door:true});
}
export function wedgeProbe(makeRunner){
 return fixture(makeRunner,op=>({...op,loadout:{...setEquipmentChoice(op.loadout,'utility','utility-wedge'),fieldInventory:{version:1,stacks:[{itemId:'wedge',quantity:1,location:'belt'}]}}}),(s,a,r)=>{
  const door=s.doors[0],quantity=()=>fieldQuantity(a.equipment.fieldInventory,'wedge');
  const initial=quantity(),placed=command(r,a,'wedge',()=>planEntryTool(s,a.id,door.id,'wedge'));
  const afterPlacement=quantity(),wedged=!!door.wedged;
  const recovered=command(r,a,'unwedge',()=>planEntryTool(s,a.id,door.id,'unwedge'));
  return result('wedge',r,{initial,placed,afterPlacement,wedged,recovered,remaining:quantity(),stillWedged:!!door.wedged},
   {eligible:2,ineligible:0,definition:'One placement and one recovery on the same authored fixture object.'});
 },{door:true});
}
export const utilityFixtures=makeRunner=>[shieldProbe(makeRunner,'compact'),shieldProbe(makeRunner,'heavy'),medicalProbe(makeRunner),inspectionProbe(makeRunner),wedgeProbe(makeRunner)];

/** Paired capability contribution on identical fictional fixtures, same
 * simulated horizon. No inference of live player or real-world efficacy. */
export function pairedMedicalProbe(makeRunner){
 const rows=[false,true].map(treat=>fixture(makeRunner,op=>({...op,medicalSupplies:{'tourniquet':1,'field-dressing':0,'trauma-dressing':0}}),(s,a,r)=>{
  const before={bloodLoss:a.medical.bloodLoss,health:a.health};
  const accepted=treat?r.attempt('medical-treatment',a.id,()=>planMedicalTreatment(s,a.id,a.id)):null;
  r.run(600);r.pause();
  return {treat,accepted,before,after:{bloodLoss:a.medical.bloodLoss,health:a.health,stabilized:a.medical.wounds.every(w=>w.stabilized),remaining:a.medicalSupplies.tourniquet},report:r.finish()};
 },{prepare:(_s,a)=>registerWound(a.medical,8102,'leg',2,0)}));
 return {kind:'medical-treatment',horizonTicks:600,rows,limitations:['Identical authored injury and issued kit; treatment vs no order. Measures fictional condition change only, not combat, survival or player judgment.']};
}
export function pairedInspectionProbe(makeRunner){
 const rows=[false,true].map(inspect=>fixture(makeRunner,op=>({...op,loadout:setEquipmentChoice(op.loadout,'utility','utility-camera')}),(s,a,r)=>{
  const door=s.doors[0],reports=()=>s.intel.information?.reports?.filter(x=>x.doorId===door.id&&x.authorId===a.id)??[];
  const before=reports().length,accepted=inspect?r.attempt('inspect',a.id,()=>planEntryTool(s,a.id,door.id,'inspect')):null;
  r.run(240);r.pause();
  return {inspect,accepted,before,after:reports().length,doorOpen:door.open,report:r.finish()};
 },{door:true}));
 return {kind:'inspection-camera',horizonTicks:240,rows,limitations:['Identical known fixture and equipment; inspection vs no order. Counts bounded reports, not their usefulness, information accuracy or time saved.']};
}
export const pairedUtilityFixtures=makeRunner=>[pairedMedicalProbe(makeRunner),pairedInspectionProbe(makeRunner)];
