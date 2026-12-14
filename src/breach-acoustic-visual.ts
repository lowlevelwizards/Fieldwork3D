/** Presentation-only profiles for existing physical acoustic events.
 * No new clocks, noise producers, RNG, AI decisions or hearing radii. */
import type {Pt} from './breach-core.ts';
export type AcousticVisualSource={friendly:boolean;heading?:number;movement?:'walk'|'run'|'crouch'};
export type VisualNoise={id?:number;p:Pt;radius:number;time:number;kind:string;visual?:AcousticVisualSource};
export type AcousticCue={p:Pt;radius:number;alpha:number;color:string;heading?:number;kind:string;friendly:boolean};
const profile=(e:VisualNoise):{reach:number;life:number;alpha:number;color:string;priority:number}|null=>{
 if(e.kind==='footstep'){
  if(e.visual?.movement==='crouch')return {reach:11,life:.40,alpha:.28,color:'#c8d2c8',priority:1};
  if(e.visual?.movement==='run')return {reach:28,life:.62,alpha:.55,color:'#e8d8ac',priority:1};
  return {reach:17,life:.48,alpha:.38,color:'#d6dfce',priority:1};
 }
 if(e.kind==='speech')return {reach:25,life:.62,alpha:.57,color:'#e3d7b5',priority:2};
 if(e.kind==='warning')return {reach:35,life:.78,alpha:.76,color:'#f1d69a',priority:3};
 if(e.kind==='gunshot')return {reach:48,life:.68,alpha:.72,color:'#e8b895',priority:4};
 if(['flashbang','explosion','frag'].includes(e.kind))return {reach:60,life:.90,alpha:.75,color:'#e7bc93',priority:5};
 if(['kick','glass'].includes(e.kind))return {reach:36,life:.68,alpha:.62,color:'#e7c69d',priority:3};
 if(['door','window','furniture'].includes(e.kind))return {reach:22,life:.55,alpha:.48,color:'#d4cfb7',priority:2};
 return null;
};
export const ACOUSTIC_CUE_LIMIT=6;
export function isDisclosedVisualNoise(input:unknown):input is VisualNoise{
 if(!input||typeof input!=='object')return false;
 const e=input as VisualNoise;
 return !!e.visual&&typeof e.visual.friendly==='boolean'&&
  (e.visual.heading===undefined||Number.isFinite(e.visual.heading))&&
  (e.visual.movement===undefined||['walk','run','crouch'].includes(e.visual.movement))&&
  (e.id===undefined||Number.isSafeInteger(e.id))&&
  Number.isFinite(e.time)&&Number.isFinite(e.radius)&&e.radius>0&&
  !!e.p&&Number.isFinite(e.p.x)&&Number.isFinite(e.p.y)&&
  typeof e.kind==='string'&&!!profile(e);
}
export function validAcousticHistory(input:unknown,now:number):boolean{
 return input===undefined||Array.isArray(input)&&input.length<=32&&
  input.every(e=>isDisclosedVisualNoise(e)&&e.time<=now&&now-e.time<=1);
}
export function activeAcousticHistory(events:readonly VisualNoise[],now:number):VisualNoise[]{
 if(!Array.isArray(events))return [];
 return events.filter(e=>isDisclosedVisualNoise(e)&&e.time<=now&&now-e.time<=1).slice(-32);
}
export function disclosedAcousticHistory(events:readonly VisualNoise[],now:number):VisualNoise[]{
 return activeAcousticHistory(events,now).map(e=>({...e,p:{...e.p},visual:{...e.visual!}}));
}
export function acousticCues(events:readonly VisualNoise[],now:number):AcousticCue[]{
 const candidates=events.flatMap(e=>{
  if(!isDisclosedVisualNoise(e))return [];
  const p=profile(e),age=now-e.time;
  if(!p||!Number.isFinite(age)||age<0||age>=p.life)return [];
  return [{e,p,age}];
 }).sort((a,b)=>b.p.priority-a.p.priority||b.e.time-a.e.time);
 const result:AcousticCue[]=[];
 for(const {e,p,age} of candidates){
  if(result.length>=ACOUSTIC_CUE_LIMIT)break;
  if(result.some(c=>c.kind===e.kind&&Math.hypot(c.p.x-e.p.x,c.p.y-e.p.y)<10))continue;
  const t=age/p.life;
  const reach=Math.min(e.radius,p.reach);
  result.push({p:e.p,radius:Math.min(reach,3+(reach-3)*Math.sqrt(t)),
   alpha:p.alpha*(1-t)*(1-t),color:p.color,kind:e.kind,friendly:e.visual!.friendly,
   ...((e.kind==='warning'||e.kind==='speech')&&Number.isFinite(e.visual!.heading)?{heading:e.visual!.heading}:{})});
 }
 return result;
}
