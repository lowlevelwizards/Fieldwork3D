/** E5-B3: an unarmed, short-range civilian motor. Routines are
 * generated with physical swept clearance; the live world/door gate is
 * rechecked on EVERY move. Never teleports, authors player orders or shoots. */
import type {Pt} from './breach-core.ts';
import {civilianCondition,setCivilianState,type CivilianActor} from './breach-civilian-types.ts';
import {routineDwellSeconds} from './breach-ai-routine-dwell.ts';
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function stepCivilianMovement(c:CivilianActor,now:number,dt:number,
  clear:(from:Pt,to:Pt)=>boolean,occupied:(p:Pt,id:string)=>boolean,
  routeTo?:(from:Pt,to:Pt)=>Pt[],deferFacing=false):number|undefined{
 c.priorP={...c.p};
 if(c.health<=0||c.orderedDown&&!c.following&&!c.directedMovement||c.restrained&&c.state!=='escorted'||
    (civilianCondition(c)==='injured'&&c.state!=='escorted')||
    c.state==='frozen'||
    c.state==='compliant'||c.state==='wounded'||c.state==='attentive'||
    c.state==='startled'||(c.state==='hiding'&&!c.goal)){
   c.velocity=0;return;
 }
 // An explicit escort command supersedes idle routine dwell, but not a
 // physical obstruction retry. Preserve the command while the route waits.
 if((!c.directedMovement&&now<c.dwellUntil)||now<c.retryAt){c.velocity=0;return;}
 let goal:Pt|null=c.nav.length?c.nav[0]:c.goal;
 const routine=c.state==='routine';
 if(routine){
  if(c.routine.length<2){c.velocity=0;return;}
  const at=c.routineIndex%c.routine.length;
  goal=c.routine[at];
  if(dist(c.p,goal)<9){
   c.routineIndex++;
   c.dwellUntil=now+routineDwellSeconds(c.id,c.activity,at,c.routineIndex);
   c.velocity=0;return;
  }
 }
 if(!goal){c.velocity=0;return;}
 const remaining=dist(c.p,goal);
 // Advance no farther than one physical tick even near route nodes.
 const speed=c.state==='fleeing'?66:
   c.state==='escorted'?(civilianCondition(c)==='injured'?22:43):
   c.state==='hiding'?37:29;
 if(remaining<9&&remaining<=Math.max(0,dt)*speed){
  // A route node never teleports the actor across a last closed door.
  if(!clear(c.p,goal)||occupied(goal,c.id)){
   c.velocity=0;c.blockedTime+=dt;
   if(c.state==='escorted'&&c.blockedTime>1.25){c.retryAt=now+1.2;c.blockedTime=0;c.nav=[];c.goal=null;}
   return;
  }
  c.blockedTime=0;c.p={...goal};c.velocity=0;
  if(c.nav.length){
   c.nav.shift();
   if(c.nav.length)return;
  }
  c.goal=null;
  if(c.state==='fleeing'){
   setCivilianState(c,'hiding',now);c.dwellUntil=now+3;
  }else if(c.state==='hiding')c.dwellUntil=now+3;
  return;
 }
 const step=Math.min(Math.max(0,dt)*speed,remaining);
 if(step<.0001){c.velocity=0;return;}
 const candidate={x:c.p.x+(goal.x-c.p.x)*step/remaining,
   y:c.p.y+(goal.y-c.p.y)*step/remaining};
 if(!clear(c.p,candidate)||occupied(candidate,c.id)){
   c.velocity=0;c.blockedTime+=dt;
   if(c.blockedTime>1.25){
    c.retryAt=now+1.2;c.blockedTime=0;
    if(routine)c.routineIndex++;
    else if(c.state==='escorted'){
      // A following civilian must remain an escort during a temporary
      // blockage; the mission planner reauthors the next short route.
      c.goal=null;c.nav=[];
    }else{
      const final=c.goal;
      const detour=final&&routeTo?routeTo(c.p,final)
       .filter(p=>dist(p,c.p)>5):[];
      let prior=c.p;
      const physicallyValid=detour.length>0&&
        dist(detour[detour.length-1],final!)<=20&&
        detour.every(p=>{
          const ok=clear(prior,p)&&!occupied(p,c.id);
          prior=p;return ok;
        });
      if(physicallyValid)c.nav=detour.map(p=>({...p}));
      else {c.goal=null;c.nav=[];setCivilianState(c,'frozen',now);}
    }
   }
   return;
 }
 c.blockedTime=0;
 const heading=Math.atan2(goal.y-c.p.y,goal.x-c.p.x);
 // The integrated civilian phase can resolve escort attention and travel
 // once. Standalone callers retain the original movement behavior.
 if(!deferFacing)c.heading=heading;
 c.p=candidate;c.velocity=speed;
 return heading;
}
