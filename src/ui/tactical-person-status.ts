import type {Session,TeamActor} from '../breach-game.ts';
import type {Pt} from '../breach-core.ts';
import type {CivilianActor} from '../breach-civilian-types.ts';
import {captureVitalStatus,FATAL_BLOOD_LOSS} from '../breach-capture-vitals.ts';
import {bleedingRate} from '../breach-medical-wounds.ts';
import {presentActor,presentCivilian} from '../rendering/breach-3d-disclosure-presenter.ts';
import {sessionWorldGeometry} from '../breach-world-context.ts';

export function visibleTacticalPerson(s:Session,id:string){
 const a=s.operators.find(a=>a.id===id&&(a.side==='red'||a.health<=0));
 if(a&&presentActor(s,a,false,null))return a;
 const c=s.civilians.find(c=>c.id===id);
 return c&&presentCivilian(s,c,false,null)?c:null;
}
export function medicalStatusMarker(a:TeamActor):{label:string;color:string;remaining?:number}|null{
 const status=captureVitalStatus(a);
 if(status!=='conscious'&&status!=='critical')return null;
 if(bleedingRate(a.medical)>0)return {label:status==='critical'?'CRITICAL':'BLEEDING',
  color:status==='critical'?'#db786c':a.side==='blue'?'#e98c7d':'#d7ab70',remaining:Math.max(0,Math.min(1,1-a.medical.bloodLoss/FATAL_BLOOD_LOSS))};
 return null;
}
function civilianMedicalStatusMarker(c:CivilianActor){
 const rate=c.medical?bleedingRate(c.medical):0;
 return c.deathAt==null&&rate>0&&c.medical?{label:c.health<=0?'CRITICAL':'BLEEDING',
  color:c.health<=0?'#db786c':'#d7ab70',remaining:Math.max(0,Math.min(1,1-c.medical.bloodLoss/FATAL_BLOOD_LOSS))}:null;
}
function casualtyDotPoint(v:Pt):Pt{return {x:v.x+12,y:v.y+9};}
function clinicalBadgePoint(v:Pt,chosen:boolean,friendly:boolean):Pt{
 return {x:v.x+(chosen||friendly?27:17),y:v.y-(chosen||friendly?34:23)};
}
function statusSelection(s:Session,focus:string|null,selectedId?:string){
 const observers=s.operators.filter(a=>a.side==='blue'&&a.health>0);
 const selected=observers.find(a=>a.id===selectedId);
 const queued=selected?.plan.find(n=>n.kind==='treat');
 const activeTreatments=new Map(observers.filter(a=>a.treatmentActive&&a.plan[0]?.kind==='treat').map(a=>[a.plan[0].patientId,a]));
 const targetId=focus??queued?.patientId??null;
 const chosen=(person:TeamActor|CivilianActor)=>
  activeTreatments.has(person.id)||(targetId===person.id&&
    (!('side' in person)||person.side==='red'||person.health<=0||queued?.patientId===person.id));
 return {observers,selected,targetId,activeTreatments,chosen};
}
/** Hit the exact painted status cue, not a second interaction marker.
 * The caller must already have verified presentation disclosure. */
export function casualtyStatusHitPoint(person:TeamActor|CivilianActor,chosen:boolean,bodyPoint:Pt):Pt|null{
 if(person.health>0)return null;
 const actor='side' in person, friendly=actor&&person.side==='blue';
 const marker=actor?medicalStatusMarker(person):civilianMedicalStatusMarker(person);
 if(marker)return clinicalBadgePoint(bodyPoint,chosen,friendly);
 // Selected bodies have a center ring; non-bleeding enemies have no
 // standalone status cue. Their ordinary body hit remains available.
 return !chosen&&(friendly||!actor)?casualtyDotPoint(bodyPoint):null;
}
export function casualtyStatusSelection(s:Session,focus:string|null,selectedId:string){
 return statusSelection(s,focus,selectedId).chosen;
}
/** Live, disclosed HUD only. No extra medical simulation or replay inference. */
export function drawTacticalPersonStatus(ctx:CanvasRenderingContext2D,s:Session,
 project:(p:Pt,h:number)=>Pt,plan2d:boolean,dpr:number,focus:string|null,selectedId?:string){
 const {observers,selected,targetId,activeTreatments,chosen:isChosen}=statusSelection(s,focus,selectedId);
 const world=sessionWorldGeometry(s);
 const proximity=(p:Pt)=>{let nearest=80;
  for(const a of observers){const d=Math.hypot(a.p.x-p.x,a.p.y-p.y);
   if(d<nearest&&world.isClear(a.p,p,s.doors))nearest=d;}
  return Math.max(0,Math.min(1,(80-nearest)/45));
 };
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 function selection(p:Pt,height:number){
  const v=project(p,height);ctx.beginPath();ctx.arc(v.x,v.y,15,0,Math.PI*2);
  ctx.strokeStyle='#f6f0df';ctx.lineWidth=1.5;ctx.stroke();
 }
 // Give a non-bleeding friendly or civilian a simple fallback cue,
 // never stacked underneath a clinical badge or the selected body ring.
 function casualtyDot(p:Pt,height:number){
  const v=casualtyDotPoint(project(p,height));
  ctx.beginPath();ctx.arc(v.x,v.y,4,0,Math.PI*2);
  ctx.fillStyle='#cd776d';ctx.fill();
  ctx.strokeStyle='#222627';ctx.lineWidth=1.5;ctx.stroke();
 }
 function treatment(p:Pt,height:number,id:string){
  const medic=activeTreatments.get(id)??(targetId===id?selected:undefined);
  if(!medic||medic.id===id&&!activeTreatments.has(id))return;
  const v=project(p,height),from=project(medic.p,plan2d?0:24);
  ctx.save();ctx.strokeStyle='#a6d0ba';ctx.globalAlpha=.75;ctx.lineWidth=1.2;
  if(medic.id!==id){ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(v.x,v.y);ctx.stroke();ctx.setLineDash([]);}
  // PhysicalActionRings is the sole treatment-progress presenter. Keep
  // the patient selection and medic-to-patient link, without a second bar.
  ctx.restore();
 }
 function badge(p:Pt,height:number,m:{label:string;color:string;remaining?:number},opacity:number,chosen:boolean,friendly=false){
  ctx.save();ctx.globalAlpha*=chosen||friendly?1:.36+opacity*.42;
  // Keep the clinical badge away from the person selection ring and the
  // medic's separate progress ring; picker uses this same screen point.
  const {x,y}=clinicalBadgePoint(project(p,height),chosen,friendly);
  if(!chosen&&!friendly){ctx.beginPath();ctx.arc(x,y,2.5+opacity*1.8,0,Math.PI*2);ctx.fillStyle=m.color;ctx.fill();ctx.restore();return;}
  ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fillStyle='#202627';ctx.fill();
  ctx.lineWidth=2.5;ctx.strokeStyle='#606367';ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,11,-Math.PI/2,-Math.PI/2+Math.PI*2*(m.remaining??1));ctx.strokeStyle=m.color;ctx.stroke();
  ctx.fillStyle=m.color;
  if(friendly&&m.label==='BLEEDING'){
   ctx.beginPath();ctx.moveTo(x,y-7);ctx.bezierCurveTo(x-2,y-2,x-6,y+1,x-6,y+4);ctx.bezierCurveTo(x-6,y+11,x+6,y+11,x+6,y+4);ctx.bezierCurveTo(x+6,y+1,x+2,y-2,x,y-7);ctx.closePath();ctx.fill();
  }else{ctx.fillRect(x-5,y-1.5,10,3);ctx.fillRect(x-1.5,y-5,3,10);}
  ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
  ctx.lineWidth=3;ctx.strokeStyle='#202627';ctx.strokeText(m.label,x,y-14);
  ctx.fillText(m.label,x,y-14);
  ctx.restore();
 }
 for(const a of s.operators){
  const marker=medicalStatusMarker(a),chosen=isChosen(a);
  const down=a.health<=0,friendly=a.side==='blue';
  if(!marker&&!chosen&&!(down&&friendly))continue;
  if(!presentActor(s,a,false,null))continue;
  const height=plan2d?0:down?4:24;
  if(chosen){
   if(!down||!marker)selection(a.p,height);
   treatment(a.p,height,a.id);
  }
  const opacity=marker&&!friendly?proximity(a.p):0;
  if(marker)badge(a.p,height,marker,opacity,chosen,friendly);
  else if(down&&friendly&&!chosen)casualtyDot(a.p,height);
 }
 for(const c of s.civilians){
  const chosen=isChosen(c);
  if(!presentCivilian(s,c,false,null))continue;
  const marker=civilianMedicalStatusMarker(c);
  const down=c.health<=0;
  if(!chosen&&!marker&&!down)continue;
  const height=plan2d?0:down?4:18;
  if(chosen){
   if(!down||!marker)selection(c.p,height);
   treatment(c.p,height,c.id);
  }
  if(marker)badge(c.p,height,marker,proximity(c.p),chosen);
  else if(down&&!chosen)casualtyDot(c.p,height);
 }
 ctx.restore();
}
