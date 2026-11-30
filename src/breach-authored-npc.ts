/** HA11: visual-only NPC expression sampled from existing state, evidence
 * and actual foot phase. Never selects a threat, destination or action. */
import type {CivilianPhysicality} from './breach-encounter-physicality.ts';
import type {HostilePhysicality} from './breach-hostile-physicality.ts';
import type {FootTarget} from './breach-footsteps.ts';
export type NpcExpressionEvidence=
 |Readonly<{kind:'civilian';physical:CivilianPhysicality;seed:number;age:number}>
 |Readonly<{kind:'hostile';physical:HostilePhysicality}>;
type Wrist=Readonly<{x:number;y:number;z:number}>;
export type NpcExpression=Readonly<{
 headYaw:number;headPitch:number;chestLean:number;breath:number;
 wrists:readonly [Wrist,Wrist];guardWeight:number;
}>;
const zero=Object.freeze({x:0,y:0,z:0});
const neutral:NpcExpression=Object.freeze({headYaw:0,headPitch:0,chestLean:0,breath:0,
 wrists:[zero,zero] as const,guardWeight:1});
const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const ease=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const wave=(n:number)=>Math.sin(Math.PI*unit(n))**2;
export function npcExpression(e:NpcExpressionEvidence,seconds:number,
 feet:readonly [FootTarget,FootTarget],speed:number,protectedAction=false):NpcExpression{
 if(protectedAction||!Number.isFinite(seconds)||!Number.isFinite(speed))return neutral;
 if(e.kind==='hostile'){
  // Existing personal acoustic evidence supplies the ONLY gaze direction.
  // Head-only means no armed stock, muzzle, or arm authority changes.
  return {...neutral,headYaw:e.physical.headYaw,
   headPitch:e.physical.headPitch*(e.physical.guarding?1.12:1)};
 }
 const p=e.physical;
 if(p.pose==='down'||p.pose==='carried'||p.pose==='dragged')return neutral;
 const age=Math.max(0,Number.isFinite(e.age)?e.age:0);
 const phase=(e.seed>>>0)%997/997*Math.PI*2;
 const cycle=Math.sin(seconds*1.55+phase);
 const secure=p.pose==='compliant'||p.pose==='restrained';
 if(secure)return {...neutral,headYaw:p.headYaw};
 const gait=p.pose==='walk'||p.pose==='run'||p.pose==='injured-walk';
 const routine=p.pose==='idle'||p.pose==='work'||p.pose==='seated';
 const guarded=p.hands==='head'||p.hands==='up';
 let lean=0,breath=0,headPitch=0;
 const wrists:[Wrist,Wrist]=[zero,zero];
 if(routine){
  breath=.09*Math.sin(seconds*1.2+phase);
  headPitch=p.pose==='work'?.06+.022*cycle:p.pose==='seated'?.04:.01*cycle;
  lean=p.pose==='work'?-.035:p.pose==='seated'?-.025:0;
  if(p.pose==='work')for(const i of [0,1] as const)
   wrists[i]={x:2.4+cycle*(i===0?.8:-.8),y:1.1,z:0};
  if(p.pose==='seated')for(const i of [0,1] as const)wrists[i]={x:2,y:1,z:0};
 }
 if(gait){
  const moving=ease(speed/25);
  lean=-(p.pose==='run'?.10:.035)*moving;
  if(!guarded)for(const i of [0,1] as const){
   const f=feet[1-i as 0|1];
   const swing=f.phase==='swinging'?wave(f.progress??0):0;
   const support=feet[i].phase==='swinging'?wave(feet[i].progress??0):0;
   wrists[i]={x:(swing-support)*(p.pose==='injured-walk'?1.1:2.8)*moving,
    y:.55*swing* moving,z:0};
  }
 }
 if(p.pose==='injured'||p.pose==='injured-walk'){
  headPitch+=.05;lean-=.025;
  if(!guarded)wrists[0]={x:2.3,y:1.3,z:.5};
 }
 if(guarded){
  headPitch+=.035+.055*p.flinch+.035*p.shelter;
  lean-=.035*p.shelter;
 }
 const guardWeight=guarded?Math.max(p.flinch,ease(age/.24)):1;
 return {headYaw:p.headYaw,headPitch,chestLean:lean,breath,wrists,guardWeight};
}
