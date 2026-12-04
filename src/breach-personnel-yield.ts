/** Cosmetic, bounded yielding. The operator's passage never depends on
 * a successful yield; the civilian retains custody and authored follow goal.
 * Every candidate must fit the same swept world geometry as ordinary movement. */
import type {Pt} from './breach-core.ts';
type MovingPerson={id:string;p:Pt;priorP:Pt};
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function civilianYieldStep(at:Pt,people:readonly MovingPerson[],dt:number,
 clear:(from:Pt,to:Pt)=>boolean,occupied:(from:Pt,to:Pt)=>boolean):Pt|null{
 const step=Math.min(.65,Math.max(0,dt)*28);
 if(step<.001)return null;
 let source:MovingPerson|null=null,nearest=24;
 for(const person of people){
  const travel=distance(person.p,person.priorP),gap=distance(at,person.p);
  if(travel<.025||gap>=nearest||gap>distance(at,person.priorP)+.001)continue;
  source=person;nearest=gap;
 }
 if(!source)return null;
 const theta=Math.atan2(source.p.y-source.priorP.y,source.p.x-source.priorP.x);
 const lateral=-(at.x-source.p.x)*Math.sin(theta)+(at.y-source.p.y)*Math.cos(theta);
 const side=lateral<0?-1:1;
 let best:Pt|null=null,bestGain=.015;
 for(const turn of [side*Math.PI/2,-side*Math.PI/2,side*Math.PI*.75,-side*Math.PI*.75,Math.PI]){
  const yaw=theta+turn;
  const candidate={x:at.x+Math.cos(yaw)*step,y:at.y+Math.sin(yaw)*step};
  const gain=distance(candidate,source.p)-nearest;
  if(gain<=bestGain||!clear(at,candidate)||occupied(at,candidate))continue;
  best=candidate;bestGain=gain;
 }
 return best;
}
