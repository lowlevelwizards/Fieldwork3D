/** Environmental hand reach is separate from the full-body movement motor.
 * No wall/door exemptions; only a known item's own supporting surface may
 * be touched. The motor still owns every step and all body clearance.
 */
import {OPERATOR_RADIUS,doorBlocksRay,type Pt} from './breach-core.ts';
import {coverImpactFraction} from './breach-cover-height.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import type {Session,TeamActor} from './breach-game.ts';
import type {OptionalIntelItem} from './breach-optional-intel.ts';
import type {SitePowerControl} from './equipment-site-power-controls.ts';
import type {PhysicalContact} from './breach-physical-contact-anchor.ts';
export const ENVIRONMENT_HAND_REACH=25;
export const ENVIRONMENT_STEP_LIMIT=26;
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function environmentHandLane(s:Session,from:Pt,to:Pt,ownSupport?:number,height=2,shoulder=22):boolean{
 const world=sessionWorldGeometry(s),ray={a:from,b:to};
 if(world.staticWallBlocksRay(ray)||doorBlocksRay(s.doors,ray))return false;
 return !world.someCoverAlongRay(from,to,(o,i)=>i!==ownSupport&&!o.destroyed&&
  coverImpactFraction(from,to,shoulder,height,o)!==null);
}
export function evidenceReach(s:Session,from:Pt,item:OptionalIntelItem,range=31):boolean{
 const surface=item.surface;
 if(!surface)return distance(from,item.p)<=range&&environmentHandLane(s,from,item.p);
 const index=surface.supportIndex;
 const support=index===undefined?undefined:s.coverState[index];
 const ownSupport=support&&!support.destroyed&&!support.toppled&&
  support.fixture===surface.fixture?index:undefined;
 // Only the known supporting fixture may be reached over; never a second
 // unrelated solid, wall or closed door. Use the actual visual position.
 return distance(from,surface.p)<=Math.min(range,31)&&environmentHandLane(s,from,surface.p,ownSupport,surface.height);
}
export function powerHandPoint(s:Session,c:SitePowerControl):{p:Pt;height:number;normal:Pt|null}{
 const detail=s.site?.wallDetails?.find(d=>d.id===c.sourceDetailId);
 return detail?{p:{x:c.p.x,y:c.p.y},height:detail.height,
  normal:{x:Math.sin(detail.angle),y:Math.cos(detail.angle)}}:
  {p:c.p,height:17,normal:null};
}
export function powerContactReach(s:Session,from:Pt,c:SitePowerControl):boolean{
 const {p,normal,height}=powerHandPoint(s,c);
 if(normal&&(from.x-p.x)*normal.x+(from.y-p.y)*normal.y<1)return false;
 return distance(from,p)<=ENVIRONMENT_HAND_REACH&&environmentHandLane(s,from,p,undefined,height);
}
/** Deterministic short stance adjustment from the actual actor or authored
 * point. No automatic long route, no crossing blocked lanes or people. */
export function powerContactStandpoint(s:Session,a:TeamActor,from:Pt,c:SitePowerControl):Pt|null{
 if(powerContactReach(s,from,c))return {...from};
 const world=sessionWorldGeometry(s),{p,normal}=powerHandPoint(s,c);
 const bearing=normal?Math.atan2(normal.y,normal.x):Math.atan2(from.y-p.y,from.x-p.x);
 let best:Pt|null=null,bestDistance=Infinity;
 for(const radius of [17,20,23])for(const offset of [0,.4,-.4,.8,-.8,1.15,-1.15]){
  const theta=bearing+offset,goal={x:p.x+Math.cos(theta)*radius,y:p.y+Math.sin(theta)*radius};
  const step=distance(from,goal);
  if(step>ENVIRONMENT_STEP_LIMIT||step>=bestDistance||!powerContactReach(s,goal,c)||
    !sweptBodyClear(from,goal,s.doors,OPERATOR_RADIUS,world)||
    s.operators.some(o=>o!==a&&o.health>0&&distance(o.p,goal)<OPERATOR_RADIUS*2)||
    s.civilians.some(o=>o.health>0&&distance(o.p,goal)<OPERATOR_RADIUS*2))continue;
  best=goal;bestDistance=step;
 }
 return best;
}
export function environmentContact(a:TeamActor,id:string,p:Pt,height:number,now:number,
 releaseAt:number|null=null):PhysicalContact{
 const dx=a.p.x-p.x,dy=a.p.y-p.y,length=Math.hypot(dx,dy);
 const prior=a.physicalContact;
 return {intent:'environment',limb:'support-hand',
  anchor:{target:'surface',id,point:{x:p.x,y:height,z:p.y},
   normal:length>.001?{x:dx/length,y:0,z:dy/length}:{x:0,y:1,z:0}},
  startedAt:prior?.intent==='environment'&&prior.anchor.id===id&&prior.releasedAt===null?
   prior.startedAt:now,releasedAt:releaseAt};
}
export function evidenceHandAvailable(a:TeamActor,itemId?:string):boolean{
 const c=a.physicalContact;
 const own=c?.intent==='environment'&&c.anchor.id===itemId;
 return !(a.health<=0||a.surrendered||a.reload>0||a.treatmentActive||a.carryingId||a.traversal||a.targetId!=null&&a.aim>.15||a.pace==='run'||a.doorHandContact||a.transportContact||a.secondaryReload||c?.releasedAt===null&&!own&&c.intent!=='brace'&&c.intent!=='teammate');
}
export function evidencePickupContact(s:Session,a:TeamActor,item:OptionalIntelItem):boolean{
 if(!evidenceHandAvailable(a,item.id)||!evidenceReach(s,a.p,item))return false;
 const p=item.surface?.p??item.p;
 const prior=a.physicalContact;
 if(prior?.intent==='environment'&&prior.anchor.id===item.id&&prior.releasedAt===null)return true;
 a.physicalContact=environmentContact(a,item.id,p,item.surface?.height??2,s.seconds);
 return true;
}
