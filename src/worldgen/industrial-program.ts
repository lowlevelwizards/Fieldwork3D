import type {BuildingArchetype,SiteScale} from '../breach-site.ts';
import type {Blueprint} from './architectural-program.ts';
export const isIndustrialArchitecture=(kind:BuildingArchetype|undefined)=>kind==='garage'||kind==='warehouse'||kind==='utility';
const pairs=(s:string[])=>new Set(s.map(v=>v.split('|').sort().join('|')));
const contacts:Partial<Record<BuildingArchetype,Set<string>>>={
 garage:pairs(['bay|parts','bay|workshop','parts|workshop','reception|waiting','bay|aisle']),
 warehouse:pairs(['loading|packing','storage|packing','storage|aisle','loading|aisle','loading|service']),
 utility:pairs(['equipment|control','equipment|maintenance','equipment|hallway','maintenance|storage','maintenance|service'])
};
export function industrialContactPreference(kind:BuildingArchetype,a:string,b:string):number{
 return contacts[kind]?.has([a,b].sort().join('|'))?-30:0;
}
const minimum:Record<string,[number,number]>={bay:[190,166],workshop:[150,144],parts:[145,135],storage:[152,142],packing:[155,145],loading:[164,150],equipment:[176,155],control:[138,132],maintenance:[148,140],service:[130,122],waiting:[120,115],reception:[130,125],office:[125,120]};
export function refineIndustrialProgram(plan:Blueprint,scale:SiteScale):Blueprint{
 if(!isIndustrialArchitecture(plan.kind))return plan;
 const cells=plan.cells.map(r=>r.slice());
 const movable=new Set(plan.kind==='garage'?['parts','workshop']:plan.kind==='warehouse'?['packing','service']:['control','maintenance','service','storage']);
 const slots=cells.flatMap((row,y)=>row.flatMap((role,x)=>role&&movable.has(role)&&!(x===plan.front.col&&y===plan.front.row)?[{x,y}]:[]));
 const score=()=>cells.reduce((n,row,y)=>n+row.reduce((s,a,x)=>{
  if(!a)return s;for(const b of [cells[y][x+1],cells[y+1]?.[x]])if(b)s+=industrialContactPreference(plan.kind,a,b);return s;
 },0),0);
 let changed=false;
 for(let pass=0;pass<2;pass++){
  let best=score(),choice:[typeof slots[number],typeof slots[number]]|undefined;
  for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
   const a=slots[i],b=slots[j],ra=cells[a.y][a.x],rb=cells[b.y][b.x];if(ra===rb)continue;
   cells[a.y][a.x]=rb;cells[b.y][b.x]=ra;const n=score();cells[a.y][a.x]=ra;cells[b.y][b.x]=rb;
   if(n<best){best=n;choice=[a,b];}
  }
  if(!choice)break;const [a,b]=choice;[cells[a.y][a.x],cells[b.y][b.x]]=[cells[b.y][b.x],cells[a.y][a.x]];changed=true;
 }
 const grow=(n:number,roles:(string|null)[],axis:0|1)=>Math.max(n,Math.min(n+(scale==='small'?28:36),Math.max(n,...roles.map(r=>minimum[r??'']?.[axis]??0))));
 const widths=plan.widths.map((w,x)=>{const roles=cells.map(r=>r[x]);return roles.some(r=>r==='aisle'||r==='hallway')?w:grow(w,roles,0);});
 const depths=plan.depths.map((d,y)=>grow(d,cells[y],1));
 changed||=widths.some((w,i)=>w!==plan.widths[i])||depths.some((d,i)=>d!==plan.depths[i]);
 return changed?{...plan,cells,widths,depths,family:plan.family+' / industrial-fit'}:plan;
}
