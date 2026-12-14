/** Known, physically clear prefix. Never discard the final safe part of a
 * segment when its far end is obstructed; retain the order for later retry. */
import type {Pt} from './breach-core.ts';
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function safeCivilianRoutePrefix(origin:Pt,path:readonly Pt[],known:(p:Pt)=>boolean,clear:(from:Pt,to:Pt)=>boolean):Pt[]{
 const result:Pt[]=[];let from=origin;
 const retain=(p:Pt)=>{const prior=result.at(-1)??origin;if(gap(prior,p)>.1)result.push(p);};
 for(const to of path){
  const length=gap(from,to);if(!Number.isFinite(length))break;if(length<.1)continue;
  const start=from,steps=Math.max(1,Math.ceil(length/8));
  for(let i=1;i<=steps;i++){
   const p={x:start.x+(to.x-start.x)*i/steps,y:start.y+(to.y-start.y)*i/steps};
   if(!known(p)||!clear(from,p)){retain(from);return result;}
   from=p;
   if(i===steps||gap(result.at(-1)??origin,p)>=16)retain(p);
  }
 }
 return result;
}
