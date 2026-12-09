/** Shared game contact action, used by automatic separation and authored Push. */
import {OPERATOR_RADIUS} from './breach-core.ts';
import {angleDifference,targetAngle,length} from './breach-plan.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import type {Session,TeamActor} from './breach-game.ts';
export const SUSPECT_PUSH_RANGE=OPERATOR_RADIUS*2+6;
const d=length;
const clone=(p:TeamActor['p'])=>({...p});
export function closeContactAvailable(s:Session,a:TeamActor,explicit=false):boolean{
 if(!activeCombatant(a)||s.seconds-a.lastBashAt<2.2)return false;
 return (!explicit&&!s.manualCloseout)||((a.doorStunUntil??0)<=s.seconds&&a.reload<=0&&!a.traversal&&!a.treatmentActive&&!a.carryingId);
}
export function applyCloseContact(s:Session,a:TeamActor,b:TeamActor,notify:(s:Session,message:string)=>void,explicit=false):boolean{
 if(!closeContactAvailable(s,a,explicit)||b===a||b.side===a.side||!activeCombatant(b)||s.seconds-b.lastBashAt<.9)return false;
 const gap=d(a.p,b.p);
 if(gap>=SUSPECT_PUSH_RANGE||gap<.01)return false;
 if(!sweptBodyClear(a.p,b.p,s.doors,1.5,sessionWorldGeometry(s)))return false;
 const toward=targetAngle(a.p,b.p);
 if(gap>10&&Math.abs(angleDifference(a.heading,toward))>1.45)return false;
 const ux=(b.p.x-a.p.x)/gap,uy=(b.p.y-a.p.y)/gap;
 for(const shift of [20,14,8,4]){
   const pushed={x:b.p.x+ux*shift,y:b.p.y+uy*shift};
   if(!sweptBodyClear(b.p,pushed,s.doors,OPERATOR_RADIUS,sessionWorldGeometry(s)))continue;
   if(s.operators.some(o=>o!==a&&o!==b&&o.health>0&&
     d(o.p,pushed)<OPERATOR_RADIUS*2)||
     s.civilians.some(c=>c.health>0&&d(c.p,pushed)<OPERATOR_RADIUS*2))continue;
   b.priorP=clone(b.p);b.p=pushed;break;
 }
 a.lastBashAt=s.seconds;a.lastBashRole='push';
 b.lastBashAt=s.seconds;b.lastBashRole='receive';
 b.fireCd=Math.max(b.fireCd,.62);b.aim=Math.max(0,b.aim-.65);
 // Reuse the existing physical-contact interruption so AI cannot
 // immediately erase the displacement by walking back into contact.
 b.doorStunUntil=Math.max(b.doorStunUntil??0,s.seconds+.48);
 b.stability=Math.max(0,b.stability-.3);
 b.suppression=Math.min(1,b.suppression+.6);
 // Physical interruption informs existing morale, never health.
 if((explicit||s.manualCloseout)&&b.side==='red')b.morale=Math.max(0,b.morale-.12);
 b.velocity=0;b.nav=[];
 a.velocity=0;a.recoil=Math.min(.9,a.recoil+.12);
 notify(s,a.name+' PUSHED '+b.name);
 return true;
}
