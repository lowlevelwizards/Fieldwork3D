/** A social event changes resolve only after the observer actually sees it.
 * This is not a contact report, surrender command or new simulation clock. */
import type {TeamActor} from './breach-game.ts';
import {angleDifference,targetAngle,length} from './breach-plan.ts';
export function submittedPeersByGroup(actors:readonly TeamActor[]){
 const groups=new Map<string,TeamActor[]>();
 for(const a of actors)if(a.side==='red'&&a.health>0&&a.surrendered&&a.encounterGroupId){
  const peers=groups.get(a.encounterGroupId);
  if(peers)peers.push(a);else groups.set(a.encounterGroupId,[a]);
 }
 return groups;
}
export function witnessPeerSubmission(observer:TeamActor,peer:TeamActor,now:number,visible:()=>boolean):boolean{
 if(observer===peer||observer.side!=='red'||observer.health<=0||observer.surrendered||
    !observer.encounterGroupId||observer.encounterGroupId!==peer.encounterGroupId||
    peer.side!=='red'||peer.health<=0||!peer.surrendered)return false;
 const at=peer.lastSurrenderAt??-1,key='submission/'+peer.id;
 if(!Number.isFinite(at)||at<0||at>now||at<=(observer.witnessedCasualtyTimes?.[key]??-Infinity))return false;
 const range=length(observer.p,peer.p);
 if(range>=160||Math.abs(angleDifference(observer.heading,targetAngle(observer.p,peer.p)))>=1.25||!visible())return false;
 const composure=observer.npcIdentity?.composure??.5,loyalty=observer.npcIdentity?.loyalty??.5;
 const shock=(.05+.05*(1-composure)+.025*loyalty)*(1-.35*range/160);
 observer.morale=Math.max(0,Math.min(1,observer.morale-shock));
 (observer.witnessedCasualtyTimes??={})[key]=at;
 observer.lastMoraleEventAt=Math.max(observer.lastMoraleEventAt,at);
 return true;
}
