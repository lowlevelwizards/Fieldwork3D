/** An ambient routine may retire only the route it owns. The physical motor
 * keeps control of active passage/traversal; authored reactive routes survive. */
import type {Session,TeamActor} from './breach-game.ts';
import type {EncounterPlan} from './worldgen/encounter-types.ts';
import {individualRoutineDwell} from './breach-ai-routine-dwell.ts';
export function retireNpcAmbientRoute(a:TeamActor,now:number):void{
 endQuietConversation(a,false);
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

function endQuietConversation(a:TeamActor,releaseWatch:boolean):boolean{
 if(a.encounterActivity!=='talking')return false;
 a.encounterActivity='idle';a.conversationPeerId=undefined;
 // Only the stationary quiet owner may release its authored gaze.
 if(releaseWatch)a.watch=null;
 return true;
}
function canContinueConversation(a:TeamActor,now:number):boolean{
 return a.health>0&&!a.surrendered&&a.alert==='idle'&&!a.contact&&!a.contacted&&
   !a.nav.length&&!a.traversal&&!a.traversalPending&&!a.doorTraversal&&!a.squeeze&&
   (a.flashUntil??-1)<=now&&(a.doorStunUntil??-1)<=now&&
   !a.enemyDoorReaction&&!a.treatmentActive&&!a.carryingId&&a.velocity<=2&&(a.encounterReadiness==='relaxed'||a.encounterReadiness==='unaware'||a.encounterReadiness==='attentive')&&
   a.encounterActivity==='talking'&&!!a.conversationPeerId;
}
/** Resolve authored spec IDs to the actual shared actors exactly once.
 * The existing routine pause clock is the finite conversation duration. */
export function initializeNpcConversations(actors:readonly TeamActor[],plan:EncounterPlan){
 if(plan.ambientLife!==1)return;
 const hostile=actors.filter(a=>a.side==='red');
 const bySpec=new Map(plan.actors.map((spec,i)=>[spec.id,{spec,actor:hostile[i]}]));
 for(const [id,{spec,actor}] of bySpec){
  if(spec.activity!=='talking'||!actor)continue;
  const other=spec.conversationPeerId?bySpec.get(spec.conversationPeerId):undefined;
  if(!other?.actor||other.spec.activity!=='talking'||other.spec.conversationPeerId!==id){
   endQuietConversation(actor,true);continue;
  }
  actor.conversationPeerId=other.actor.id;
  actor.watch={...other.actor.p};
  const shared=[id,other.spec.id].sort().join('/');
  actor.routinePauseUntil=2+individualRoutineDwell(plan.seed,shared,'talking',0,0,.5);
 }
}
/** No new schedule or motor. A valid authored pair remains stationary
 * until normal dwell ends or either participant moves/changes activity.
 * The watched points were geometry-validated when the pair was authored. */
export function maintainNpcConversation(s:Session,a:TeamActor):'none'|'active'|'ended'{
 if(a.encounterActivity!=='talking')return 'none';
 const peer=s.operators.find(b=>b.id===a.conversationPeerId);
 const near=(p:{x:number;y:number},q:{x:number;y:number})=>Math.hypot(p.x-q.x,p.y-q.y);
 if(!canContinueConversation(a,s.seconds)||!peer||!canContinueConversation(peer,s.seconds)||
    peer.conversationPeerId!==a.id||s.seconds>=(a.routinePauseUntil??0)||
    !a.watch||!peer.watch||near(a.watch,peer.p)>4||near(peer.watch,a.p)>4){
  endQuietConversation(a,a.alert==='idle');return 'ended';
 }
 return 'active';
}
