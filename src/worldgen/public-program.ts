import type {BuildingArchetype,SiteScale} from '../breach-site.ts';
import type {Blueprint} from './architectural-program.ts';
export const isPublicArchitecture=(kind:BuildingArchetype|undefined)=>['motel','retail','office','restaurant','clinic'].includes(kind??'');
const pairs=(items:string[])=>new Set(items.map(s=>s.split('|').sort().join('|')));
const relationships:Partial<Record<BuildingArchetype,Set<string>>>={
 retail:pairs(['sales|checkout','sales|stockroom','stockroom|service']),
 office:pairs(['lobby|reception','reception|waiting','hallway|office','hallway|meeting','cubicles|break','storage|break']),
 restaurant:pairs(['dining|reception','dining|restroom','kitchen|pantry','kitchen|service','dining|kitchen']),
 clinic:pairs(['reception|waiting','hallway|exam','hallway|treatment','staff|supply','supply|treatment']),
 motel:pairs(['hallway|guest','hallway|reception','lobby|reception','laundry|maintenance'])
};
export function publicContactPreference(kind:BuildingArchetype,a:string,b:string):number{
 return relationships[kind]?.has([a,b].sort().join('|'))?-28:0;
}
const minima:Record<string,[number,number]>={checkout:[130,125],reception:[135,130],waiting:[125,120],
 office:[132,125],meeting:[145,135],cubicles:[150,135],break:[128,125],
 dining:[140,130],kitchen:[155,145],restroom:[108,112],exam:[142,140],treatment:[150,142],
 laundry:[135,128],guest:[150,225]};
export function refinePublicProgram(plan:Blueprint,scale:SiteScale):Blueprint{
 if(!isPublicArchitecture(plan.kind))return plan;
 const cells=plan.cells.map(r=>r.slice());
 // Public and back-of-house functions can be moved only among existing
 // compatible support bays. Keep private patient rooms, guest cells,
 // kitchen continuity, sales capacity, voids, corridors and front fixed.
 const service=new Set(['storage','stockroom','service','supply','staff','maintenance','laundry','pantry','break']);
 const contacts=()=>{let score=0;for(let y=0;y<cells.length;y++)for(let x=0;x<cells[y].length;x++){
  const a=cells[y][x];if(!a)continue;
  for(const [xx,yy] of [[x+1,y],[x,y+1]]){const b=cells[yy]?.[xx];if(b)score+=publicContactPreference(plan.kind,a,b);}
 }return score;};
 const slots=cells.flatMap((r,y)=>r.flatMap((role,x)=>role&&service.has(role)&&!(x===plan.front.col&&y===plan.front.row)?[{x,y}]:[]));
 let changed=false;
 for(let pass=0;pass<2;pass++){
  const before=contacts();let best=before,choice:[typeof slots[number],typeof slots[number]]|undefined;
  for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
   const a=slots[i],b=slots[j],ra=cells[a.y][a.x],rb=cells[b.y][b.x];
   if(ra===rb)continue;
   cells[a.y][a.x]=rb;cells[b.y][b.x]=ra;const s=contacts();
   cells[a.y][a.x]=ra;cells[b.y][b.x]=rb;
   if(s<best){best=s;choice=[a,b];}
  }
  if(!choice)break;
  const [a,b]=choice;[cells[a.y][a.x],cells[b.y][b.x]]=[cells[b.y][b.x],cells[a.y][a.x]];changed=true;
 }
 const widths=plan.widths.map((w,x)=>{
  const roles=cells.map(row=>row[x]??'');
  if(roles.includes('hallway')||roles.includes('aisle'))return w;
  if(plan.kind==='motel'&&roles.includes('guest'))return Math.max(w,150);
  return Math.max(w,Math.min(w+(scale==='small'?20:28),Math.max(w,...roles.map(r=>minima[r]?.[0]??0))));
 });
 const depths=plan.depths.map((d,y)=>{
  const roles=cells[y].map(r=>r??'');
  if(plan.kind==='motel'&&roles.includes('guest'))return Math.max(d,225);
  return Math.max(d,Math.min(d+(scale==='small'?20:28),Math.max(d,...roles.map(r=>minima[r]?.[1]??0))));
 });
 changed||=widths.some((w,i)=>w!==plan.widths[i])||depths.some((d,i)=>d!==plan.depths[i]);
 return changed?{...plan,cells,widths,depths,family:plan.family+' / public-fit'}:plan;
}
