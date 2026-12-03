import type {Blueprint} from './architectural-program.ts';
import type {BuildingArchetype,SiteScale} from '../breach-site.ts';
export const isResidential=(kind:BuildingArchetype|undefined)=>kind==='house'||kind==='townhouse'||kind==='apartment';
type Cell={x:number;y:number;role:string;owner:string};
const neighbors=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const cellsOf=(plan:Blueprint):Cell[]=>plan.cells.flatMap((row,y)=>row.flatMap((role,x)=>role?[{x,y,role,owner:plan.unitIds?.[y]?.[x]??(plan.kind==='apartment'?'SHARED':'HOME')}]:[]));
const components=(cells:Cell[])=>{
 const unseen=new Set(cells),groups:Cell[][]=[];
 for(const first of cells){if(!unseen.delete(first))continue;
  const group=[first];for(let i=0;i<group.length;i++)for(const next of unseen)
   if(neighbors(group[i],next)){unseen.delete(next);group.push(next);}
  groups.push(group);
 }return groups;
};
export function refineResidentialProgram(plan:Blueprint,scale:SiteScale):Blueprint{
 if(!isResidential(plan.kind))return plan;
 const cells=plan.cells.map(row=>row.slice());
 const working={...plan,cells};
 const all=cellsOf(working),owners=[...new Set(all.map(c=>c.owner))].filter(o=>o!=='SHARED');
 const front=(c:Cell)=>c.x===plan.front.col&&c.y===plan.front.row;
 // Preserve every private living cell which faces a shared gallery. The
 // apartment compiler intentionally only allows entry through living space.
 const access=(c:Cell)=>front(c)||plan.kind==='apartment'&&all.some(n=>n.owner==='SHARED'&&neighbors(n,c));
 const area=(c:Cell)=>plan.widths[c.x]*plan.depths[c.y];
 let changed=false;
 for(const owner of owners){
  const owned=all.filter(c=>c.owner===owner);
  const current=(role:string)=>owned.filter(c=>cells[c.y][c.x]===role);
  const set=(c:Cell,role:string)=>{cells[c.y][c.x]=role;changed=true;};
  const kitchens=components(current('kitchen')).sort((a,b)=>b.reduce((n,c)=>n+area(c),0)-a.reduce((n,c)=>n+area(c),0));
  for(const cluster of kitchens.slice(1))for(const c of cluster){
   if(access(c))continue;
   const nearLiving=current('living').some(n=>neighbors(n,c));
   set(c,nearLiving?'dining':'pantry');
  }
  // Larger households deserve a dining activity, not a second disconnected
  // sofa room. Change one peripheral living bay only when the main living
  // area survives and it directly adjoins the domestic kitchen.
  if(scale!=='small'&&!current('dining').length&&current('living').length>=3){
   const candidates=current('living').filter(c=>!access(c)&&current('kitchen').some(n=>neighbors(c,n)));
   for(const c of candidates.sort((a,b)=>area(a)-area(b)||a.y-b.y||a.x-b.x)){
    const rest=current('living').filter(n=>n!==c);
    if(components(rest).length>components(current('living')).length)continue;
    set(c,'dining');break;
   }
  }
  // A disconnected extra living bay is a study only if it is not a public
  // entry, and there is still a complete living area elsewhere in the home.
  if(scale==='large'&&!current('study').length){
   const groups=components(current('living')).sort((a,b)=>b.length-a.length);
   const extra=groups.slice(1).find(g=>g.length===1&&!access(g[0]));
   if(extra)set(extra[0],'study');
  }
 }
 // Respect structural hall bays; grow only existing residential rooms
 // within a bounded amount. Full wet rooms need three fixture approaches.
 const minima:Record<string,[number,number]>={bedroom:[138,140],bathroom:[132,138],kitchen:[138,132],studio:[150,145],dining:[125,120]};
 const widths=plan.widths.map((w,x)=>{
  if(cells.some(row=>row[x]==='hallway'||row[x]==='aisle'))return w;
  return Math.max(w,Math.min(w+24,...[Infinity]),Math.min(w+28,Math.max(w,...cells.map(row=>minima[row[x]??'']?.[0]??0))));
 });
 // Do not expand an unrelated bay simply because it has a residential role.
 for(let x=0;x<widths.length;x++)if(!cells.some(row=>minima[row[x]??'']))widths[x]=plan.widths[x];
 const depths=plan.depths.map((d,y)=>Math.max(d,Math.min(d+28,Math.max(d,...cells[y].map(role=>minima[role??'']?.[1]??0)))));
 if(widths.some((v,i)=>v!==plan.widths[i])||depths.some((v,i)=>v!==plan.depths[i]))changed=true;
 return changed?{...working,widths,depths,family:plan.family+' / household-fit'}:plan;
}
