/** E5-D2: tactical *known* noncombatant muzzle-volume safety.
 * Callers must pass only presently observed, physically unobstructed people.
 * Do not use this result for acquisition, revealing contacts or shot damage:
 * physical rounds continue to hit ANY real civilian independently. */
import type {Pt} from './breach-core.ts';
import type {CivilianActor} from './breach-civilian-types.ts';
import {firstCivilianAlongRay} from './breach-civilian-ballistics.ts';

/** Returns the first known civilian physically intercepting the intended
 * segment before its destination, including actual vertical muzzle height. */
export function knownCivilianInFireLane(
 from:Pt,muzzleHeight:number,to:Pt,targetHeight:number,
 observed:readonly CivilianActor[],caution=false
):CivilianActor|null{
 const dx=to.x-from.x,dy=to.y-from.y;
 const range=Math.hypot(dx,dy);
 if(!Number.isFinite(range)||range<.01||
    !Number.isFinite(muzzleHeight)||!Number.isFinite(targetHeight))
    return null;
 const candidates=caution?observed.map(actor=>({...actor,radius:Math.min(14,actor.radius+4)})):observed;
 const hit=firstCivilianAlongRay(from,Math.atan2(dy,dx),range,candidates,{
   muzzleHeight,farHeight:targetHeight,farDistance:range
 });
 return hit&&hit.along<range-1?observed.find(actor=>actor.id===hit.actor.id)??null:null;
}

/** Retrospective only: actual resolved projectile segment, never a targeting input. */
export function civilianNearMiss(from:Pt,end:Pt,startHeight:number,endHeight:number,
 people:readonly CivilianActor[],hitId?:string,
 clear:(a:Pt,b:Pt)=>boolean=()=>true):boolean{
 const dx=end.x-from.x,dy=end.y-from.y,dd=dx*dx+dy*dy;
 if(dd<1e-6)return false;
 for(const person of people){
  if(person.health<=0||person.id===hitId)continue;
  const t=((person.p.x-from.x)*dx+(person.p.y-from.y)*dy)/dd;
  if(t<=0||t>=1)continue;
  const p={x:from.x+dx*t,y:from.y+dy*t};
  const h=startHeight+(endHeight-startHeight)*t;
  if(h<1||h>(person.state==='hiding'||person.state==='wounded'?22:38)+3)continue;
  if(Math.hypot(person.p.x-p.x,person.p.y-p.y)<=person.radius+9&&clear(p,person.p))return true;
 }
 return false;
}
