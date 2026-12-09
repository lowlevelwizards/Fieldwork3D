/** Group scope never changes the identity or route of an individual operator.
 * Author only through existing rollback/undo-aware plan commands. */
import type {Session} from './breach-game.ts';
import {DEPLOYMENT_SLOTS} from './breach-deployment-slots.ts';
import {team,canEdit} from './breach-session-selectors.ts';
import {atomicTeamEdit} from './breach-plan-authoring.ts';
import {planWait,planReload,planSync} from './breach-plan-utility-commands.ts';
export type TacticalGroup='alpha'|'bravo'|'all';
export type GroupOrder='wait'|'reload'|'sync';
export function groupMembers(s:Session,group:TacticalGroup){
 return team(s).filter(a=>{
  const slot=DEPLOYMENT_SLOTS.indexOf(a.id as typeof DEPLOYMENT_SLOTS[number]);
  return a.health>0&&slot>=0&&(group==='all'||(group==='alpha'?slot<4:slot>=4));
 });
}
export function planGroupOrder(s:Session,group:TacticalGroup,order:GroupOrder):boolean{
 if(!canEdit(s))return false;
 const members=groupMembers(s,group);
 if(!members.length)return false;
 if(order==='sync')return members.length>1&&planSync(s,members.map(a=>a.id));
 return atomicTeamEdit(s,members,()=>members.every(a=>order==='wait'?planWait(s,a.id,1):planReload(s,a.id)));
}
