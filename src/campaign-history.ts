/** Retrospective campaign history; never leaks hidden mission events into live intel. */
import type {CampaignState,CareerEvent} from './campaign-state.ts';
import {campaignServiceLinks} from './campaign-personnel.ts';
import type {BattleEvent} from './breach-combat.ts';
const NOTE_KINDS=new Set<BattleEvent['kind']>(['wound','down','objective','intel','surrender','door']);
export function careerEventsForOperation(c:CampaignState,operationId:string,
 events:readonly BattleEvent[],slotToCareer:Record<string,string>={}):CareerEvent[]{
 const friendly=new Set(c.operators.map(o=>o.id));
 const counts=new Map<string,number>();
 const found:CareerEvent[]=[];
 for(const event of events){
  const id=event.actor?slotToCareer[event.actor]??event.actor:undefined;
  const medical=event.meta?.action==='medical-treatment';
  if(!id||!friendly.has(id)||(!NOTE_KINDS.has(event.kind)&&!medical))continue;
  const key=id+':'+event.kind,prior=counts.get(key)??0;
  if(prior>=2)continue;
  counts.set(key,prior+1);
  found.push({id:operationId+'-event-'+event.id,day:c.day,
   operatorId:id,operationId,kind:medical?'medical-treatment':event.kind,detail:event.text.slice(0,140)});
 }
 return found.slice(0,18);
}
export function sharedService(c:CampaignState,id:string):{id:string;count:number;rescues?:number}[]{
 return campaignServiceLinks(c).filter(l=>(l.a===id||l.b===id)&&(l.count>=2||l.rescues>0))
  .map(l=>({id:l.a===id?l.b:l.a,count:l.count,...(l.rescues?{rescues:l.rescues}:{})}))
  .sort((a,b)=>(b.rescues??0)-(a.rescues??0)||b.count-a.count||a.id.localeCompare(b.id));
}
