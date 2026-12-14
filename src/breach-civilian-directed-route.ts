/** Read-only route prefix for directed civilian movement. Unknown or blocked
 * ground stops the prefix; the order stays assigned and may be retried. */
import type {Pt} from './breach-core.ts';
export function safeCivilianRoutePrefix(origin:Pt,path:readonly Pt[],
 known:(p:Pt)=>boolean,clear:(from:Pt,to:Pt)=>boolean):Pt[]{
 const result:Pt[]=[];
 let from=origin;
 for(const to of path){
  const length=Math.hypot(to.x-from.x,to.y-from.y);
  if(!Number.isFinite(length))break;
  if(length<.1)continue;
  const steps=Math.max(1,Math.ceil(length/8));
  const start=from;
  for(let i=1;i<=steps;i++){
   const p={x:start.x+(to.x-start.x)*i/steps,y:start.y+(to.y-start.y)*i/steps};
   if(!known(p)||!clear(from,p))return result;
   // Retain physical progress even if a later segment becomes blocked.
   from=p;
   if(i===steps)result.push(p);
   else if(i===1||Math.hypot(p.x-result.at(-1)!.x,p.y-result.at(-1)!.y)>=16)result.push(p);
  }
 }
 return result;
}
