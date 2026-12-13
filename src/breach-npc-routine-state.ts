/** An ambient routine may retire only the route it owns. The physical motor
 * keeps control of active passage/traversal; authored reactive routes survive. */
import type {TeamActor} from './breach-game.ts';
export function retireNpcAmbientRoute(a:TeamActor,now:number):void{
 const index=a.routineTravelIndex;
 if(index!==undefined){
  const target=a.encounterRoutine?.[index],last=a.nav.at(-1);
  if(target&&last&&Math.hypot(target.x-last.x,target.y-last.y)<=13&&
     !a.traversal&&!a.traversalPending&&!a.doorTraversal&&!a.squeeze&&!a.fireRetreatTarget){
   a.nav=[];a.velocity=0;
  }
  a.routineTravelIndex=undefined;a.routineTravelStartedAt=undefined;
  a.routinePauseUntil=now;
 }
 a.routineFailures=0;
}
